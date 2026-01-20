use tauri::{AppHandle, State, Emitter};
use std::sync::Mutex;
use std::sync::atomic::{AtomicBool, Ordering};
use std::path::{Path, PathBuf};
use std::sync::Arc;
use crate::tools::detect::{detect_tools as detect_tools_fn, DetectedTools};
use crate::compress::zip::{zip_compress, zip_append};
use crate::compress::cli::run_cli_compress;
use crate::explorer::{list_archive, ArchiveEntry};

fn find_common_parent(paths: &[String]) -> Option<PathBuf> {
    if paths.is_empty() { return None; }
    let first = Path::new(&paths[0]);
    let mut common = first.parent().map(|p| p.to_path_buf())?;

    for path_str in paths.iter().skip(1) {
        let path = Path::new(path_str);
        while !path.starts_with(&common) {
            if !common.pop() {
                return None;
            }
        }
    }
    Some(common)
}

pub struct AppState {
    pub cancel_flag: Arc<AtomicBool>,
    pub running: Mutex<bool>,
}

impl Default for AppState {
    fn default() -> Self {
        Self {
            cancel_flag: Arc::new(AtomicBool::new(false)),
            running: Mutex::new(false),
        }
    }
}

#[tauri::command]
pub fn detect_tools() -> DetectedTools {
    detect_tools_fn()
}

#[tauri::command]
pub fn reveal_file(path: String) {
    #[cfg(target_os = "windows")]
    {
        std::process::Command::new("explorer")
            .args(["/select,", &path])
            .spawn()
            .ok();
    }
    #[cfg(target_os = "macos")]
    {
        std::process::Command::new("open")
            .args(["-R", &path])
            .spawn()
            .ok();
    }
}

#[tauri::command]
pub fn cancel_compression(state: State<AppState>) {
    state.cancel_flag.store(true, Ordering::Relaxed);
}

#[tauri::command]
pub async fn list_archive_content(path: String) -> Result<Vec<ArchiveEntry>, String> {
    // We wrap this in spawn_blocking because listing might take time (large archives)
    tokio::task::spawn_blocking(move || {
        list_archive(&path)
    }).await.map_err(|e| e.to_string())?
}

#[derive(serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ExtractPayload {
    archive_path: String,
    files: Vec<String>, // Empty means all
    destination: String,
}

#[tauri::command]
pub async fn extract_entries(payload: ExtractPayload) -> Result<(), String> {
    tokio::task::spawn_blocking(move || {
        crate::explorer::extract_files(&payload.archive_path, payload.files, &payload.destination)
    }).await.map_err(|e| e.to_string())?
}


#[derive(serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CompressPayload {
    inputs: Vec<String>,
    output_dir: String,
    archive_name: String,
    format: String,
    compression_level: i32,
}

#[derive(serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CompressResult {
    output_path: String,
}

#[tauri::command]
pub async fn compress(
    app: AppHandle,
    state: State<'_, AppState>,
    payload: CompressPayload,
) -> Result<CompressResult, String> {
    
    // Lock running state
    {
        let mut running = state.running.lock().unwrap();
        if *running {
            return Err("A compression job is already running".to_string());
        }
        *running = true;
    }

    // Reset cancel flag
    state.cancel_flag.store(false, Ordering::Relaxed);

    // Ensure output dir exists
    let output_dir = Path::new(&payload.output_dir);
    if !output_dir.exists() {
        if let Err(e) = std::fs::create_dir_all(output_dir) {
             let mut running = state.running.lock().unwrap();
             *running = false;
             return Err(e.to_string());
        }
    }

    // Resolve output filename (overwrite protection)
    let ext = match payload.format.as_str() {
        "zip" => "zip",
        "7z" => "7z",
        "rar" => "rar",
        _ => "zip",
    };

    let mut base_name = payload.archive_name.clone();
    if base_name.ends_with(&format!(".{}", ext)) {
        base_name = base_name.trim_end_matches(&format!(".{}", ext)).to_string();
    }

    let mut output_path = output_dir.join(format!("{}.{}", base_name, ext));
    let mut counter = 1;
    while output_path.exists() {
        output_path = output_dir.join(format!("{} ({}).{}", base_name, counter, ext));
        counter += 1;
    }

    let output_path_str = output_path.to_string_lossy().to_string();

    app.emit("ziplift://status", "Starting compression...").ok();
    app.emit("ziplift://log", format!("Output: {}", output_path_str)).ok();

    let res = match payload.format.as_str() {
        "zip" => {
            // Run in blocking task
            let inputs = payload.inputs.clone();
            let op = output_path.clone();
            let level = payload.compression_level;
            let flag = state.cancel_flag.clone();
            let app_handle = app.clone();
            
            tokio::task::spawn_blocking(move || {
                zip_compress(&app_handle, inputs, op, level, flag)
            }).await.map_err(|e| e.to_string())?
        },
        "7z" => {
            let tools = detect_tools_fn();
            if let Some(exe) = tools.seven_zip_path {
                let inputs = payload.inputs.clone();
                let common_parent = find_common_parent(&inputs);
                let (final_inputs, work_dir) = if let Some(parent) = common_parent {
                     let rel_inputs: Vec<String> = inputs.iter()
                        .map(|p| Path::new(p).strip_prefix(&parent).unwrap_or(Path::new(p)).to_string_lossy().to_string())
                        .collect();
                     (rel_inputs, Some(parent))
                } else {
                     (inputs, None)
                };

                let op = output_path_str.clone();
                let level = payload.compression_level;
                let flag = state.cancel_flag.clone();
                let app_handle = app.clone();
                
                tokio::task::spawn_blocking(move || {
                    let mut args = vec!["a".to_string(), "-t7z".to_string(), format!("-mx={}", level)];
                    args.push(op);
                    args.extend(final_inputs);
                    run_cli_compress(&app_handle, &exe, args, work_dir, flag)
                }).await.map_err(|e| e.to_string())?
            } else {
                Err("7z not found".to_string())
            }
        },
        "rar" => {
            let tools = detect_tools_fn();
            if let Some(exe) = tools.rar_path {
                let inputs = payload.inputs.clone();
                let common_parent = find_common_parent(&inputs);
                let (final_inputs, work_dir) = if let Some(parent) = common_parent {
                     let rel_inputs: Vec<String> = inputs.iter()
                        .map(|p| Path::new(p).strip_prefix(&parent).unwrap_or(Path::new(p)).to_string_lossy().to_string())
                        .collect();
                     (rel_inputs, Some(parent))
                } else {
                     (inputs, None)
                };

                let op = output_path_str.clone();
                // RAR only supports -m0 to -m5
                let level = std::cmp::min(payload.compression_level, 5);
                let flag = state.cancel_flag.clone();
                let app_handle = app.clone();

                tokio::task::spawn_blocking(move || {
                    let mut args = vec!["a".to_string(), format!("-m{}", level)];
                    args.push(op);
                    args.extend(final_inputs);
                    run_cli_compress(&app_handle, &exe, args, work_dir, flag)
                }).await.map_err(|e| e.to_string())?
            } else {
                 Err("RAR not found".to_string())
            }
        },
        _ => Err("Unsupported format".to_string()),
    };

    // Unlock
    {
        let mut running = state.running.lock().unwrap();
        *running = false;
    }

    match res {
        Ok(_) => {
            app.emit("ziplift://done", &output_path_str).ok();
            app.emit("ziplift://status", "Completed successfully").ok();
            Ok(CompressResult { output_path: output_path_str })
        },
        Err(e) => {
            app.emit("ziplift://error", &e).ok();
            app.emit("ziplift://status", "Error/Cancelled").ok();
            // Don't delete output path if appending
            Err(e)
        }
    }
}


#[derive(serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AddToArchivePayload {
    archive_path: String,
    inputs: Vec<String>,
    new_path: Option<String>,
}

#[tauri::command]
pub async fn add_to_archive(
    app: AppHandle,
    state: State<'_, AppState>,
    payload: AddToArchivePayload,
) -> Result<(), String> {
    
    // Lock running state
    {
        let mut running = state.running.lock().unwrap();
        if *running {
            return Err("A job is already running".to_string());
        }
        *running = true;
    }

    // Reset cancel flag
    state.cancel_flag.store(false, Ordering::Relaxed);

    let archive_path = Path::new(&payload.archive_path);
    if !archive_path.exists() {
         let mut running = state.running.lock().unwrap();
         *running = false;
         return Err("Archive does not exist".to_string());
    }

    // Determine target path
    let target_path_buf = if let Some(np) = &payload.new_path {
        let p = Path::new(np);
        if p != archive_path {
            // Copy original to new path
             app.emit("ziplift://status", "Creating copy...").ok();
             if let Err(e) = std::fs::copy(archive_path, p) {
                 let mut running = state.running.lock().unwrap();
                 *running = false;
                 return Err(format!("Failed to copy archive: {}", e));
             }
        }
        p.to_path_buf()
    } else {
        archive_path.to_path_buf()
    };
    
    let target_path_str = target_path_buf.to_string_lossy().to_string();
    let ext = target_path_buf.extension().and_then(|e| e.to_str()).unwrap_or("").to_lowercase();

    app.emit("ziplift://status", "Adding files...").ok();

    let res = match ext.as_str() {
        "zip" => {
            let inputs = payload.inputs.clone();
            let ap = target_path_buf.clone();
            let flag = state.cancel_flag.clone();
            let app_handle = app.clone();
            
            tokio::task::spawn_blocking(move || {
                zip_append(&app_handle, inputs, ap, flag)
            }).await.map_err(|e| e.to_string())?
        },
        "7z" => {
            let tools = detect_tools_fn();
            if let Some(exe) = tools.seven_zip_path {
                let inputs = payload.inputs.clone();
                let common_parent = find_common_parent(&inputs);
                let (final_inputs, work_dir) = if let Some(parent) = common_parent {
                     let rel_inputs: Vec<String> = inputs.iter()
                        .map(|p| Path::new(p).strip_prefix(&parent).unwrap_or(Path::new(p)).to_string_lossy().to_string())
                        .collect();
                     (rel_inputs, Some(parent))
                } else {
                     (inputs, None)
                };

                let ap = target_path_str.clone();
                let flag = state.cancel_flag.clone();
                let app_handle = app.clone();
                
                tokio::task::spawn_blocking(move || {
                    let mut args = vec!["a".to_string(), "-t7z".to_string()];
                    args.push(ap);
                    args.extend(final_inputs);
                    run_cli_compress(&app_handle, &exe, args, work_dir, flag)
                }).await.map_err(|e| e.to_string())?
            } else {
                Err("7z not found".to_string())
            }
        },
        "rar" => {
            let tools = detect_tools_fn();
            if let Some(exe) = tools.rar_path {
                let inputs = payload.inputs.clone();
                let common_parent = find_common_parent(&inputs);
                let (final_inputs, work_dir) = if let Some(parent) = common_parent {
                     let rel_inputs: Vec<String> = inputs.iter()
                        .map(|p| Path::new(p).strip_prefix(&parent).unwrap_or(Path::new(p)).to_string_lossy().to_string())
                        .collect();
                     (rel_inputs, Some(parent))
                } else {
                     (inputs, None)
                };

                let ap = target_path_str.clone();
                let flag = state.cancel_flag.clone();
                let app_handle = app.clone();

                tokio::task::spawn_blocking(move || {
                    let mut args = vec!["a".to_string()];
                    args.push(ap);
                    args.extend(final_inputs);
                    run_cli_compress(&app_handle, &exe, args, work_dir, flag)
                }).await.map_err(|e| e.to_string())?
            } else {
                 Err("RAR not found".to_string())
            }
        },
        _ => Err(format!("Unsupported archive format: .{}", ext)),
    };

    // Unlock
    {
        let mut running = state.running.lock().unwrap();
        *running = false;
    }

    match res {
        Ok(_) => {
            app.emit("ziplift://done", &target_path_str).ok();
            app.emit("ziplift://status", "Files added successfully").ok();
            Ok(())
        },
        Err(e) => {
            app.emit("ziplift://error", &e).ok();
            app.emit("ziplift://status", "Error/Cancelled").ok();
            Err(e)
        }
    }
}