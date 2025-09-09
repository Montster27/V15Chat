// Learn more about Tauri commands at https://tauri.app/develop/calling-rust/
#[tauri::command]
fn greet(name: &str) -> String {
    format!("Hello, {}! You've been greeted from Rust!", name)
}

#[tauri::command]
fn calculate_file_hash(file_path: String) -> Result<String, String> {
  use sha2::{Digest, Sha256};
  let bytes = std::fs::read(&file_path).map_err(|e| e.to_string())?;
  let mut hasher = Sha256::new();
  hasher.update(bytes);
  Ok(format!("{:x}", hasher.finalize()))
}

#[tauri::command]
fn atomic_move_dir(source_path: String, target_path: String) -> Result<(), String> {
  if let Err(_e) = std::fs::rename(&source_path, &target_path) {
    let opts = fs_extra::dir::CopyOptions::new();
    fs_extra::dir::copy(&source_path, &target_path, &opts).map_err(|e| e.to_string())?;
    std::fs::remove_dir_all(&source_path).map_err(|e| e.to_string())?;
  }
  Ok(())
}

#[tauri::command]
fn install_default_bundle() -> Result<(), String> {
  // optional: copy a packaged default bundle into AppData/content and set 'active'
  Ok(())
}


#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_sql::Builder::default().build())
        .plugin(tauri_plugin_log::Builder::default().build())
        .plugin(tauri_plugin_store::Builder::default().build())
        .invoke_handler(tauri::generate_handler![greet, calculate_file_hash, atomic_move_dir, install_default_bundle])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
