use std::fs::File;
use std::path::{Path, PathBuf};
use walkdir::WalkDir;
use zip::write::SimpleFileOptions;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;
use tauri::{Emitter, AppHandle};
use std::io::{Read, Write, Seek};

pub fn zip_compress(
    app: &AppHandle,
    inputs: Vec<String>,
    output_path: PathBuf,
    _level: i32,
    cancel_flag: Arc<AtomicBool>,
) -> Result<(), String> {
    let file = File::create(&output_path).map_err(|e| e.to_string())?;
    let mut zip = zip::ZipWriter::new(file);
    
    let options = SimpleFileOptions::default()
        .compression_method(zip::CompressionMethod::Deflated)
        .unix_permissions(0o755);

    add_files_to_zip(app, &mut zip, inputs, options, cancel_flag)?;

    zip.finish().map_err(|e| e.to_string())?;
    Ok(())
}

pub fn zip_append(
    app: &AppHandle,
    inputs: Vec<String>,
    archive_path: PathBuf,
    cancel_flag: Arc<AtomicBool>,
) -> Result<(), String> {
    let file = std::fs::File::options().read(true).write(true).open(&archive_path).map_err(|e| e.to_string())?;
    let mut zip = zip::ZipWriter::new_append(file).map_err(|e| e.to_string())?;

    let options = SimpleFileOptions::default()
        .compression_method(zip::CompressionMethod::Deflated)
        .unix_permissions(0o755);

    add_files_to_zip(app, &mut zip, inputs, options, cancel_flag)?;

    zip.finish().map_err(|e| e.to_string())?;
    Ok(())
}

fn add_files_to_zip<W: Write + Seek>(
    app: &AppHandle,
    zip: &mut zip::ZipWriter<W>,
    inputs: Vec<String>,
    options: SimpleFileOptions,
    cancel_flag: Arc<AtomicBool>,
) -> Result<(), String> {
    for input in inputs {
        if cancel_flag.load(Ordering::Relaxed) {
             return Err("Cancelled".to_string());
        }

        let input_path = Path::new(&input);
        if !input_path.exists() {
            app.emit("ziplift://log", format!("Skipping missing file: {}", input)).ok();
            continue;
        }

        if input_path.is_dir() {
            let parent = input_path.parent().unwrap_or(Path::new("."));
            let walk = WalkDir::new(input_path);
            
            for entry in walk.into_iter().filter_map(|e| e.ok()) {
                if cancel_flag.load(Ordering::Relaxed) {
                    return Err("Cancelled".to_string());
                }

                let path = entry.path();
                let name = path.strip_prefix(parent).unwrap().to_string_lossy().into_owned().replace("\\", "/");

                if path.is_file() {
                    app.emit("ziplift://log", format!("Adding: {}", name)).ok();
                    zip.start_file(&name, options).map_err(|e| e.to_string())?;

                    let mut f = File::open(path).map_err(|e| e.to_string())?;
                    let mut buffer = [0u8; 8192];
                    loop {
                        if cancel_flag.load(Ordering::Relaxed) {
                            return Err("Cancelled".to_string());
                        }
                        let bytes_read = f.read(&mut buffer).map_err(|e| e.to_string())?;
                        if bytes_read == 0 { break; }
                        zip.write_all(&buffer[..bytes_read]).map_err(|e| e.to_string())?;
                    }
                } else if !name.is_empty() {
                    zip.add_directory(&name, options).map_err(|e| e.to_string())?;
                }
            }
        } else {
             let name = input_path.file_name().unwrap().to_string_lossy().to_string();
             app.emit("ziplift://log", format!("Adding: {}", name)).ok();
             zip.start_file(&name, options).map_err(|e| e.to_string())?;
             let mut f = File::open(input_path).map_err(|e| e.to_string())?;
             
             let mut buffer = [0u8; 8192];
             loop {
                 if cancel_flag.load(Ordering::Relaxed) {
                     return Err("Cancelled".to_string());
                 }
                 let bytes_read = f.read(&mut buffer).map_err(|e| e.to_string())?;
                 if bytes_read == 0 { break; }
                 zip.write_all(&buffer[..bytes_read]).map_err(|e| e.to_string())?;
             }
        }
    }
    Ok(())
}
