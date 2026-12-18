mod files;
mod sidecar;

use sidecar::SidecarProcess;
use tauri::{Manager, RunEvent, WebviewUrl, WebviewWindowBuilder};

pub fn run() {
    let app = tauri::Builder::default()
        // Dos copias abiertas escribirían en la misma base: la segunda solo
        // trae al frente la ventana de la primera.
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.unminimize();
                let _ = window.set_focus();
            }
        }))
        .plugin(
            tauri_plugin_log::Builder::default()
                .level(log::LevelFilter::Info)
                .max_file_size(2_000_000)
                .build(),
        )
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![
            files::save_download,
            files::open_external
        ])
        .setup(|app| {
            let handle = app.handle();
            let port = sidecar::free_port()?;

            // El servidor local se levanta con la app: todo lo que haga el
            // usuario, incluso sin internet, se guarda y se calcula ahí. Si
            // falla, la ventana abre igual y explica qué pasó.
            app.manage(SidecarProcess::default());
            if let Err(e) = sidecar::start(handle, port) {
                log::error!("No se pudo iniciar el servidor local: {e}");
            }

            let window = WebviewWindowBuilder::new(app, "main", WebviewUrl::default())
                .title("Aquí Nace")
                .inner_size(1320.0, 860.0)
                .min_inner_size(960.0, 640.0)
                .center()
                // Se ejecuta antes que la página, que necesita saber el puerto.
                .initialization_script(format!(
                    "window.__AN_LOCAL_PORT__ = {port};{}",
                    if cfg!(target_os = "macos") {
                        "(function mark() {
                            const root = document.documentElement;
                            if (!root) return void setTimeout(mark);
                            const add = () => root.classList.contains('desktop-mac') || root.classList.add('desktop-mac');
                            add();
                            new MutationObserver(add).observe(root, { attributes: true, attributeFilter: ['class'] });
                        })();"
                    } else {
                        ""
                    }
                ));
            #[cfg(target_os = "macos")]
            let window = window
                .title_bar_style(tauri::TitleBarStyle::Overlay)
                .traffic_light_position(tauri::LogicalPosition::new(26.0, 28.0))
                .hidden_title(true);
            window.build()?;
            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("no se pudo abrir la app");

    app.run(|handle, event| {
        if let RunEvent::Exit = event {
            sidecar::stop(handle);
        }
    });
}
