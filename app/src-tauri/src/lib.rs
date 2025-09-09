use std::fs;
use std::path::Path;
use tauri::command;
use serde_json::{Map, Value};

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

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_fs::init())
        .invoke_handler(tauri::generate_handler![write_game_data])
        .setup(|app| {
            if cfg!(debug_assertions) {
                app.handle().plugin(
                    tauri_plugin_log::Builder::default()
                        .level(log::LevelFilter::Info)
                        .build(),
                )?;
            }
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
