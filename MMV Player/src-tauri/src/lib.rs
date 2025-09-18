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
fn extract_zip(zip_path: String, extract_to: String) -> Result<(), String> {
  use std::fs::File;
  use std::io::BufReader;
  use zip::ZipArchive;

  let file = File::open(&zip_path).map_err(|e| format!("Failed to open ZIP file: {}", e))?;
  let reader = BufReader::new(file);
  let mut archive = ZipArchive::new(reader).map_err(|e| format!("Failed to read ZIP archive: {}", e))?;

  // Create extraction directory if it doesn't exist
  std::fs::create_dir_all(&extract_to).map_err(|e| format!("Failed to create extraction directory: {}", e))?;

  for i in 0..archive.len() {
    let mut file = archive.by_index(i).map_err(|e| format!("Failed to read file from archive: {}", e))?;
    let outpath = match file.enclosed_name() {
      Some(path) => std::path::Path::new(&extract_to).join(path),
      None => continue, // Skip files with invalid names
    };

    if file.name().ends_with('/') {
      // Directory
      std::fs::create_dir_all(&outpath).map_err(|e| format!("Failed to create directory: {}", e))?;
    } else {
      // File
      if let Some(parent) = outpath.parent() {
        std::fs::create_dir_all(parent).map_err(|e| format!("Failed to create parent directory: {}", e))?;
      }
      let mut outfile = File::create(&outpath).map_err(|e| format!("Failed to create output file: {}", e))?;
      std::io::copy(&mut file, &mut outfile).map_err(|e| format!("Failed to extract file: {}", e))?;
    }
  }

  Ok(())
}

#[tauri::command]
fn install_default_bundle() -> Result<(), String> {
  // optional: copy a packaged default bundle into AppData/content and set 'active'
  Ok(())
}

#[tauri::command]
fn set_active_bundle(app: tauri::AppHandle, bundle_dir_name: String) -> Result<(), String> {
  use std::fs;
use tauri::path::BaseDirectory;
use tauri::Manager;

  // Resolve the app data directory
  let content_dir = app
    .path()
    .resolve("content", BaseDirectory::AppData)
    .map_err(|e| e.to_string())?;

  // Ensure the directory exists
  std::fs::create_dir_all(&content_dir).map_err(|e| e.to_string())?;

  let active_file_path = content_dir.join("active");

  fs::write(&active_file_path, &bundle_dir_name)
    .map_err(|e| format!("Failed to set active bundle: {}", e))?;

  println!("Set active bundle to: {}", bundle_dir_name);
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
        .invoke_handler(tauri::generate_handler![greet, calculate_file_hash, atomic_move_dir, extract_zip, install_default_bundle, set_active_bundle])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
