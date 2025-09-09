use std::fs;
use tauri::{command, Manager};
use serde_json::Value;

#[command]
async fn save_game_state(state: Value, app_handle: tauri::AppHandle) -> Result<String, String> {
    let app_data_dir = app_handle
        .path()
        .app_data_dir()
        .map_err(|e| format!("Failed to get app data directory: {}", e))?;
    
    // Create saves directory
    let saves_dir = app_data_dir.join("saves");
    fs::create_dir_all(&saves_dir)
        .map_err(|e| format!("Failed to create saves directory: {}", e))?;
    
    // Write game state
    let save_file = saves_dir.join("game_state.json");
    let json_string = serde_json::to_string_pretty(&state)
        .map_err(|e| format!("Failed to serialize game state: {}", e))?;
    
    fs::write(&save_file, json_string)
        .map_err(|e| format!("Failed to write game state: {}", e))?;
    
    Ok("Game state saved successfully".to_string())
}

#[command]
async fn load_game_state(app_handle: tauri::AppHandle) -> Result<Value, String> {
    let app_data_dir = app_handle
        .path()
        .app_data_dir()
        .map_err(|e| format!("Failed to get app data directory: {}", e))?;
    
    let save_file = app_data_dir.join("saves").join("game_state.json");
    
    if !save_file.exists() {
        return Err("No saved game state found".to_string());
    }
    
    let json_string = fs::read_to_string(&save_file)
        .map_err(|e| format!("Failed to read game state: {}", e))?;
    
    let state: Value = serde_json::from_str(&json_string)
        .map_err(|e| format!("Failed to parse game state: {}", e))?;
    
    Ok(state)
}

#[command]
async fn save_settings(settings: Value, app_handle: tauri::AppHandle) -> Result<String, String> {
    let app_data_dir = app_handle
        .path()
        .app_data_dir()
        .map_err(|e| format!("Failed to get app data directory: {}", e))?;
    
    // Create config directory
    let config_dir = app_data_dir.join("config");
    fs::create_dir_all(&config_dir)
        .map_err(|e| format!("Failed to create config directory: {}", e))?;
    
    // Write settings
    let settings_file = config_dir.join("settings.json");
    let json_string = serde_json::to_string_pretty(&settings)
        .map_err(|e| format!("Failed to serialize settings: {}", e))?;
    
    fs::write(&settings_file, json_string)
        .map_err(|e| format!("Failed to write settings: {}", e))?;
    
    Ok("Settings saved successfully".to_string())
}

#[command]
async fn load_settings(app_handle: tauri::AppHandle) -> Result<Value, String> {
    let app_data_dir = app_handle
        .path()
        .app_data_dir()
        .map_err(|e| format!("Failed to get app data directory: {}", e))?;
    
    let settings_file = app_data_dir.join("config").join("settings.json");
    
    if !settings_file.exists() {
        return Err("No settings found".to_string());
    }
    
    let json_string = fs::read_to_string(&settings_file)
        .map_err(|e| format!("Failed to read settings: {}", e))?;
    
    let settings: Value = serde_json::from_str(&json_string)
        .map_err(|e| format!("Failed to parse settings: {}", e))?;
    
    Ok(settings)
}

#[command]
async fn get_app_data_dir(app_handle: tauri::AppHandle) -> Result<String, String> {
    let app_data_dir = app_handle
        .path()
        .app_data_dir()
        .map_err(|e| format!("Failed to get app data directory: {}", e))?;
    
    Ok(app_data_dir.to_string_lossy().to_string())
}

#[command]
async fn load_game_content(resource_path: String, app_handle: tauri::AppHandle) -> Result<Value, String> {
    // Try multiple possible paths for iOS compatibility
    let possible_paths = vec![
        resource_path.clone(),
        format!("assets/{}", resource_path),
        format!("assets/assets/{}", resource_path.strip_prefix("assets/").unwrap_or(&resource_path)),
    ];
    
    for attempt_path in &possible_paths {
        match app_handle.path().resolve(attempt_path, tauri::path::BaseDirectory::Resource) {
            Ok(resolved_path) if resolved_path.exists() => {
                match fs::read_to_string(&resolved_path) {
                    Ok(json_string) => {
                        match serde_json::from_str::<Value>(&json_string) {
                            Ok(content) => return Ok(content),
                            Err(_) => continue, // Try next path
                        }
                    }
                    Err(_) => continue, // Try next path
                }
            }
            _ => continue, // Try next path
        }
    }
    
    // If all paths failed, return detailed error
    Err(format!("Failed to load content from any path. Tried: {:?}", possible_paths))
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_fs::init())
        .invoke_handler(tauri::generate_handler![
            save_game_state,
            load_game_state,
            save_settings,
            load_settings,
            get_app_data_dir,
            load_game_content
        ])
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