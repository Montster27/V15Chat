use std::fs;
use std::path::Path;
use tauri::command;
use serde_json::{Map, Value, json};
use sha2::{Sha256, Digest};
use tempfile::TempDir;

// DEPRECATED: use bundle writer
#[command]
async fn write_game_data(data: Map<String, Value>, target_path: String) -> Result<String, String> {
    // Expand the tilde path
    let home_dir = dirs::home_dir()
        .ok_or("Could not determine home directory")?;
    
    let expanded_path = if target_path.starts_with("~/") {
        home_dir.join(&target_path[2..])
    } else {
        Path::new(&target_path).to_path_buf()
    };

    println!("Attempting to create directory: {}", expanded_path.display());

    // Create the directory structure if it doesn't exist
    fs::create_dir_all(&expanded_path)
        .map_err(|e| format!("Failed to create directory {}: {}", expanded_path.display(), e))?;

    println!("Directory created successfully: {}", expanded_path.display());

    // Write individual JSON files
    let files_to_write = vec![
        ("arcs.json", data.get("arcs")),
        ("storylets.json", data.get("storylets")),
        ("clues.json", data.get("clues")),
        ("minigames.json", data.get("minigames")),
        ("manifest.json", data.get("manifest"))
    ];

    let mut files_written = Vec::new();
    
    for (filename, file_data) in files_to_write {
        if let Some(content) = file_data {
            let file_path = expanded_path.join(filename);
            println!("Writing file: {}", file_path.display());
            
            let json_string = serde_json::to_string_pretty(content)
                .map_err(|e| format!("Failed to serialize {}: {}", filename, e))?;
            
            fs::write(&file_path, json_string)
                .map_err(|e| format!("Failed to write {}: {}", filename, e))?;
            
            files_written.push(filename);
            println!("Successfully wrote: {}", filename);
        } else {
            println!("Skipping {} (no data)", filename);
        }
    }
    
    println!("Files written: {:?}", files_written);

    Ok(format!("Successfully exported {} files to {}: {}", 
        files_written.len(), 
        expanded_path.display(),
        files_written.join(", ")
    ))
}

#[command]
async fn create_temp_dir() -> Result<String, String> {
    match TempDir::new() {
        Ok(temp_dir) => {
            let path = temp_dir.path().to_string_lossy().to_string();
            // Don't drop the temp_dir here, let the OS clean it up
            std::mem::forget(temp_dir);
            Ok(path)
        }
        Err(e) => Err(format!("Failed to create temporary directory: {}", e))
    }
}

#[command]
async fn cleanup_temp_dir(path: String) -> Result<(), String> {
    let temp_path = Path::new(&path);
    if temp_path.exists() {
        fs::remove_dir_all(temp_path)
            .map_err(|e| format!("Failed to cleanup temp directory: {}", e))?;
    }
    Ok(())
}

#[command]
fn extract_zip(zip_path: String, dest_path: String) -> Result<(), String> {
    let zip_file = fs::File::open(&zip_path)
        .map_err(|e| format!("Failed to open ZIP file {}: {}", zip_path, e))?;
    
    let mut archive = zip::ZipArchive::new(zip_file)
        .map_err(|e| format!("Failed to read ZIP archive: {}", e))?;
    
    let target_path = Path::new(&dest_path);
    
    for i in 0..archive.len() {
        let mut file = archive.by_index(i)
            .map_err(|e| format!("Failed to read file from ZIP: {}", e))?;
        
        let outpath = match file.enclosed_name() {
            Some(path) => target_path.join(path),
            None => continue,
        };
        
        if file.name().ends_with('/') {
            // Directory
            fs::create_dir_all(&outpath)
                .map_err(|e| format!("Failed to create directory {}: {}", outpath.display(), e))?;
        } else {
            // File
            if let Some(p) = outpath.parent() {
                if !p.exists() {
                    fs::create_dir_all(p)
                        .map_err(|e| format!("Failed to create directory {}: {}", p.display(), e))?;
                }
            }
            
            let mut outfile = fs::File::create(&outpath)
                .map_err(|e| format!("Failed to create file {}: {}", outpath.display(), e))?;
            
            std::io::copy(&mut file, &mut outfile)
                .map_err(|e| format!("Failed to extract file {}: {}", outpath.display(), e))?;
        }
    }
    
    Ok(())
}

#[command]
fn calculate_file_hash(file_path: String) -> Result<String, String> {
    let mut file = fs::File::open(&file_path)
        .map_err(|e| format!("Failed to open file {}: {}", file_path, e))?;
    
    let mut hasher = Sha256::new();
    std::io::copy(&mut file, &mut hasher)
        .map_err(|e| format!("Failed to read file for hashing: {}", e))?;
    
    let result = hasher.finalize();
    Ok(format!("{:x}", result))
}

#[command]
fn atomic_move_dir(source_path: String, target_path: String) -> Result<(), String> {
    let source_path_obj = Path::new(&source_path);
    let target_path_obj = Path::new(&target_path);
    
    if !source_path_obj.exists() {
        return Err(format!("Source directory {} does not exist", source_path));
    }
    
    if target_path_obj.exists() {
        return Err(format!("Target directory {} already exists", target_path));
    }
    
    // Create parent directory if it doesn't exist
    if let Some(parent) = target_path_obj.parent() {
        fs::create_dir_all(parent)
            .map_err(|e| format!("Failed to create parent directory: {}", e))?;
    }
    
    // Move the directory
    fs::rename(source_path_obj, target_path_obj)
        .map_err(|e| format!("Failed to move directory from {} to {}: {}", source_path, target_path, e))?;
    
    Ok(())
}

#[command]
fn install_default_bundle() -> Result<(), String> {
    // Get app data directory
    let app_data_dir = dirs::data_dir()
        .ok_or("Could not determine app data directory")?
        .join("com.mmvplayer.app"); // Use your actual app identifier
    
    let content_dir = app_data_dir.join("content");
    
    // Create content directory if it doesn't exist
    fs::create_dir_all(&content_dir)
        .map_err(|e| format!("Failed to create content directory: {}", e))?;
    
    // Generate bundle folder name with current timestamp
    let timestamp = chrono::Utc::now().to_rfc3339().replace(":", "-");
    let bundle_folder = format!("default-story_{}", timestamp);
    let bundle_path = content_dir.join(&bundle_folder);
    
    // Create bundle directory
    fs::create_dir_all(&bundle_path)
        .map_err(|e| format!("Failed to create bundle directory: {}", e))?;
    
    // Create default manifest
    let manifest = json!({
        "id": "default-story",
        "name": "Default Story Bundle",
        "version": "1.0.0",
        "engineVersion": "1.0.0",
        "createdAt": chrono::Utc::now().to_rfc3339(),
        "description": "A basic story bundle for getting started",
        "author": "MMV Player",
        "files": ["arcs.json", "storylets.json", "clues.json", "minigames.json"]
    });
    
    // Write manifest.json
    let manifest_path = bundle_path.join("manifest.json");
    fs::write(&manifest_path, serde_json::to_string_pretty(&manifest).unwrap())
        .map_err(|e| format!("Failed to write manifest: {}", e))?;
    
    // Create default content files
    let default_arc = json!([{
        "id": "intro-arc",
        "name": "Introduction",
        "description": "Welcome to your interactive fiction",
        "version": 1,
        "entryStoryletId": "welcome",
        "exitStoryletIds": [],
        "createdAt": chrono::Utc::now().to_rfc3339(),
        "updatedAt": chrono::Utc::now().to_rfc3339()
    }]);
    
    let default_storylet = json!([{
        "id": "welcome",
        "arcId": "intro-arc",
        "title": "Welcome",
        "text": "Welcome to the MMV Player! This is your first storylet. You can import new story bundles or create your own content.",
        "start": true,
        "end": false,
        "x": 100,
        "y": 100,
        "choices": [{
            "id": "choice-1",
            "text": "Continue exploring",
            "kind": "End",
            "toId": null
        }],
        "clueIds": [],
        "conditions": null,
        "effects": null,
        "miniGameRef": null
    }]);
    
    let default_clues = json!([]);
    let default_minigames = json!([]);
    
    // Write content files
    fs::write(bundle_path.join("arcs.json"), serde_json::to_string_pretty(&default_arc).unwrap())
        .map_err(|e| format!("Failed to write arcs.json: {}", e))?;
    
    fs::write(bundle_path.join("storylets.json"), serde_json::to_string_pretty(&default_storylet).unwrap())
        .map_err(|e| format!("Failed to write storylets.json: {}", e))?;
    
    fs::write(bundle_path.join("clues.json"), serde_json::to_string_pretty(&default_clues).unwrap())
        .map_err(|e| format!("Failed to write clues.json: {}", e))?;
    
    fs::write(bundle_path.join("minigames.json"), serde_json::to_string_pretty(&default_minigames).unwrap())
        .map_err(|e| format!("Failed to write minigames.json: {}", e))?;
    
    // Write active file
    let active_path = content_dir.join("active");
    fs::write(&active_path, &bundle_folder)
        .map_err(|e| format!("Failed to write active file: {}", e))?;
    
    println!("Default bundle '{}' installed successfully at {}", bundle_folder, bundle_path.display());
    Ok(())
}

#[command]
fn set_active(bundle_dir_name: String) -> Result<(), String> {
    // Get app data directory
    let app_data_dir = dirs::data_dir()
        .ok_or("Could not determine app data directory")?
        .join("com.mmvplayer.app"); // Use your actual app identifier
    
    let content_dir = app_data_dir.join("content");
    
    // Ensure content directory exists
    fs::create_dir_all(&content_dir)
        .map_err(|e| format!("Failed to create content directory: {}", e))?;
    
    // Write active file with bundle directory name
    let active_path = content_dir.join("active");
    fs::write(&active_path, &bundle_dir_name)
        .map_err(|e| format!("Failed to write active file: {}", e))?;
    
    println!("Active bundle set to: {}", bundle_dir_name);
    Ok(())
}

#[command]
async fn bundle_switched(bundle_name: String) -> Result<(), String> {
    println!("Bundle switched to: {}", bundle_name);
    // Here you could emit an event to notify the frontend
    Ok(())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_log::Builder::default().build())
        .plugin(tauri_plugin_sql::Builder::default().build())
        .plugin(tauri_plugin_store::Builder::default().build())
        .invoke_handler(tauri::generate_handler![
            write_game_data,
            create_temp_dir,
            cleanup_temp_dir,
            extract_zip,
            calculate_file_hash,
            atomic_move_dir,
            install_default_bundle,
            set_active,
            bundle_switched
        ])
        .setup(|_app| {
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
