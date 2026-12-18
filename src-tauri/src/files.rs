//! Lo que la ventana no puede hacer sola: guardar archivos y abrir enlaces.

use base64::{engine::general_purpose::STANDARD, Engine};
use std::path::{Path, PathBuf};
use tauri::{AppHandle, Manager};
use tauri_plugin_opener::OpenerExt;

/// Deja solo el nombre del archivo, sin carpetas ni caracteres prohibidos.
fn safe_name(name: &str) -> String {
    let clean: String = name
        .chars()
        .map(|c| if c.is_control() || r#"<>:"/\|?*"#.contains(c) { '_' } else { c })
        .collect();
    let clean = clean.trim().trim_start_matches('.').trim_end_matches('.');
    if clean.is_empty() { "archivo".into() } else { clean.into() }
}

/// Primer nombre libre: "Acta.pdf", "Acta (1).pdf"... Nunca pisa uno existente.
fn free_path(dir: &Path, name: &str) -> PathBuf {
    let base = Path::new(name);
    let stem = base.file_stem().unwrap_or_default().to_string_lossy();
    let ext = base
        .extension()
        .map(|e| format!(".{}", e.to_string_lossy()))
        .unwrap_or_default();
    (0..)
        .map(|n| match n {
            0 => dir.join(name),
            n => dir.join(format!("{stem} ({n}){ext}")),
        })
        .find(|p| !p.exists())
        .expect("siempre hay un nombre libre")
}

/// Guarda un archivo exportado (acta, reporte) en Descargas y lo abre.
#[tauri::command]
pub async fn save_download(app: AppHandle, name: String, data: String) -> Result<String, String> {
    let bytes = STANDARD.decode(data).map_err(|e| e.to_string())?;
    let dir = app.path().download_dir().map_err(|e| e.to_string())?;
    std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;

    let name = safe_name(&name);
    let path = free_path(&dir, &name);
    std::fs::write(&path, bytes).map_err(|e| e.to_string())?;

    let path = path.to_string_lossy().to_string();
    // Solo documentos que la propia app genera; nada que se pueda ejecutar.
    let opens = [".pdf", ".html", ".xlsx", ".csv", ".png"];
    if opens.iter().any(|ext| name.to_lowercase().ends_with(ext)) {
        if let Err(e) = app.opener().open_path(&path, None::<&str>) {
            log::warn!("Guardado pero no se pudo abrir {path}: {e}");
        }
    }
    Ok(path)
}

/// Abre un enlace en el navegador o el correo del usuario.
#[tauri::command]
pub fn open_external(app: AppHandle, url: String) -> Result<(), String> {
    if !["https://", "http://", "mailto:", "tel:"].iter().any(|s| url.starts_with(s)) {
        return Err("Enlace no permitido".into());
    }
    app.opener().open_url(url, None::<&str>).map_err(|e| e.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn names_stay_inside_the_folder() {
        assert_eq!(safe_name("../../.ssh/config"), "_.._.ssh_config");
        assert_eq!(safe_name("Acta_19/12.pdf"), "Acta_19_12.pdf");
        assert_eq!(safe_name("..."), "archivo");
    }
}
