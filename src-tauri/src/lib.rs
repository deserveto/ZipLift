mod tools {
    pub mod detect;
}
mod compress {
    pub mod zip;
    pub mod cli;
}
mod commands;
mod explorer;

use commands::{detect_tools, compress, cancel_compression, reveal_file, list_archive_content, AppState};

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .manage(AppState::default())
        .invoke_handler(tauri::generate_handler![
            detect_tools, 
            compress, 
            cancel_compression, 
            reveal_file,
            list_archive_content,
            commands::extract_entries,
            commands::add_to_archive
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}