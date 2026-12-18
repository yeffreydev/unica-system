//! Servidor local que hace funcionar la app sin internet.
//!
//! El instalador trae adentro el mismo backend NestJS que corre en la nube,
//! pero apuntando a una base SQLite del usuario. Este módulo lo levanta al
//! abrir la app, le dice dónde guardar la base, lo vuelve a levantar si se cae
//! y lo baja al cerrar.

use std::net::TcpListener;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Mutex;
use std::time::{Duration, Instant};
use tauri::path::BaseDirectory;
use tauri::{AppHandle, Manager};
use tauri_plugin_shell::process::{CommandChild, CommandEvent};
use tauri_plugin_shell::ShellExt;

const CLOUD_API_URL: &str = match option_env!("CLOUD_API_URL") {
    Some(url) => url,
    None => "https://server.aquinace.com",
};

/// Si se cae antes de esto, reintentar no va a arreglar nada.
const MIN_UPTIME: Duration = Duration::from_secs(10);

#[derive(Default)]
pub struct SidecarProcess {
    child: Mutex<Option<CommandChild>>,
    closing: AtomicBool,
}

/// Un puerto libre cualquiera: uno fijo podría estar ocupado por otro programa.
pub fn free_port() -> std::io::Result<u16> {
    Ok(TcpListener::bind(("127.0.0.1", 0))?.local_addr()?.port())
}

/// Ruta entendible por Node y Prisma: en Windows, Tauri antepone `\\?\`.
fn plain(path: &Path) -> String {
    path.to_string_lossy().trim_start_matches(r"\\?\").to_string()
}

fn resource(app: &AppHandle, path: &str) -> Result<PathBuf, String> {
    let full = app
        .path()
        .resolve(format!("payload/{path}"), BaseDirectory::Resource)
        .map_err(|e| e.to_string())?;
    if full.exists() {
        Ok(full)
    } else {
        Err(format!("Falta {path} en la instalación"))
    }
}

/// Carpeta de la base, solo accesible para el usuario.
fn data_dir(app: &AppHandle) -> Result<PathBuf, String> {
    let dir = app.path().app_data_dir().map_err(|e| e.to_string())?;
    std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        let _ = std::fs::set_permissions(&dir, std::fs::Permissions::from_mode(0o700));
    }
    Ok(dir)
}

pub fn start(app: &AppHandle, port: u16) -> Result<(), String> {
    let dir = data_dir(app)?;
    let db = dir.join("unica.db");
    let template = resource(app, "prisma/unica.empty.db")?;
    if !db.exists() {
        // Con otro nombre y después se renombra: una copia cortada a la mitad
        // no puede quedar pasando por la base de verdad.
        let partial = dir.join("unica.db.nueva");
        std::fs::copy(&template, &partial).map_err(|e| e.to_string())?;
        std::fs::rename(&partial, &db).map_err(|e| e.to_string())?;
    }

    let (mut events, child) = app
        .shell()
        .sidecar("unica-sidecar")
        .map_err(|e| e.to_string())?
        .args([plain(&resource(app, "dist/src/main.js")?)])
        .current_dir(&dir)
        .env("NODE_ENV", "production")
        .env("APP_MODE", "local")
        .env("PORT", port.to_string())
        .env("LOCAL_DATABASE_URL", format!("file:{}", plain(&db)))
        .env("LOCAL_TEMPLATE_DB", plain(&template))
        .env(
            "LOCAL_PRISMA_CLIENT_PATH",
            plain(&resource(app, "prisma/generated/sqlite")?),
        )
        .env("CLOUD_API_URL", CLOUD_API_URL)
        .env("EXIT_WITH_PARENT", "1")
        .spawn()
        .map_err(|e| e.to_string())?;

    let started = Instant::now();
    *app.state::<SidecarProcess>().child.lock().unwrap() = Some(child);

    let app = app.clone();
    tauri::async_runtime::spawn(async move {
        while let Some(event) = events.recv().await {
            match event {
                // Lo que falla queda en el log de la app; el resto es ruido y
                // puede llevar datos de los socios.
                CommandEvent::Stderr(line) => {
                    log::warn!("[servidor] {}", String::from_utf8_lossy(&line).trim_end())
                }
                CommandEvent::Terminated(status) => {
                    if app.state::<SidecarProcess>().closing.load(Ordering::SeqCst) {
                        return;
                    }
                    log::error!("[servidor] se detuvo con {:?}", status.code);
                    if started.elapsed() > MIN_UPTIME {
                        if let Err(e) = start(&app, port) {
                            log::error!("No se pudo reiniciar el servidor local: {e}");
                        }
                    }
                }
                _ => {}
            }
        }
    });
    Ok(())
}

pub fn stop(app: &AppHandle) {
    let state = app.state::<SidecarProcess>();
    state.closing.store(true, Ordering::SeqCst);
    let child = state.child.lock().unwrap().take();
    if let Some(child) = child {
        let _ = child.kill();
    }
}
