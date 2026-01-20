use serde::{Deserialize, Serialize};
use std::path::Path;
use std::process::Command;
#[cfg(target_os = "windows")]
use std::os::windows::process::CommandExt;

#[derive(Serialize, Deserialize, Debug, Clone)]
pub struct ArchiveEntry {
    pub path: String,
    pub is_dir: bool,
    pub size: u64,
}

pub fn list_archive(path: &str) -> Result<Vec<ArchiveEntry>, String> {
    let p = Path::new(path);
    if !p.exists() {
        return Err("Archive does not exist".to_string());
    }

    let ext = p.extension().and_then(|e| e.to_str()).unwrap_or("").to_lowercase();

    match ext.as_str() {
        "zip" => list_zip(path),
        "7z" => list_7z(path),
        "rar" => list_rar(path),
        _ => Err(format!("Unsupported archive format: .{}", ext)),
    }
}

fn list_zip(path: &str) -> Result<Vec<ArchiveEntry>, String> {
    let file = std::fs::File::open(path).map_err(|e| e.to_string())?;
    let mut archive = zip::ZipArchive::new(file).map_err(|e| e.to_string())?;

    let mut entries = Vec::new();
    for i in 0..archive.len() {
        let file = archive.by_index(i).map_err(|e| e.to_string())?;
        entries.push(ArchiveEntry {
            path: file.name().replace("\\", "/"),
            is_dir: file.is_dir(),
            size: file.size(),
        });
    }
    Ok(entries)
}

fn list_7z(path: &str) -> Result<Vec<ArchiveEntry>, String> {
    let tools = crate::tools::detect::detect_tools();
    let exe = tools.seven_zip_path.ok_or("7-Zip not found").map_err(|e| e.to_string())?;

    let mut cmd = Command::new(exe);
    cmd.args(&["l", "-slt", "-ba", path]);
    #[cfg(target_os = "windows")]
    cmd.creation_flags(0x08000000); 

    let output = cmd.output().map_err(|e| e.to_string())?;
    if !output.status.success() {
        return Err(String::from_utf8_lossy(&output.stderr).to_string());
    }

    let stdout = String::from_utf8_lossy(&output.stdout);
    parse_7z_slt(&stdout)
}

fn parse_7z_slt(output: &str) -> Result<Vec<ArchiveEntry>, String> {
    let mut entries = Vec::new();
    let mut current_path = String::new();
    let mut current_size = 0;
    let mut current_is_dir = false;
    let mut in_block = false;

    for line in output.lines() {
        if line.trim().is_empty() {
            if in_block && !current_path.is_empty() {
                entries.push(ArchiveEntry {
                    path: current_path.replace("\\", "/"),
                    is_dir: current_is_dir,
                    size: current_size,
                });
            }
            in_block = false;
            current_path.clear();
            current_size = 0;
            current_is_dir = false;
            continue;
        }

        in_block = true;
        if line.starts_with("Path = ") {
            current_path = line["Path = ".len()..].to_string();
        } else if line.starts_with("Size = ") {
            current_size = line["Size = ".len()..].parse().unwrap_or(0);
        } else if line.starts_with("Attributes = ") {
            let attrs = &line["Attributes = ".len()..];
            if attrs.contains('D') {
                current_is_dir = true;
            }
        }
    }
    
    if in_block && !current_path.is_empty() {
        entries.push(ArchiveEntry {
            path: current_path.replace("\\", "/"),
            is_dir: current_is_dir,
            size: current_size,
        });
    }

    Ok(entries)
}

fn list_rar(path: &str) -> Result<Vec<ArchiveEntry>, String> {
    let tools = crate::tools::detect::detect_tools();
    let exe = tools.rar_path.ok_or("RAR not found").map_err(|e| e.to_string())?;

    let mut cmd_bare = Command::new(exe);
    cmd_bare.args(&["vb", path]);
    #[cfg(target_os = "windows")]
    cmd_bare.creation_flags(0x08000000);
    
    let out_bare = cmd_bare.output().map_err(|e| e.to_string())?;
    let stdout_bare = String::from_utf8_lossy(&out_bare.stdout);
    
    let mut entries = Vec::new();
    for line in stdout_bare.lines() {
        let trimmed = line.trim();
        if trimmed.is_empty() { continue; }
        
        let is_dir = trimmed.ends_with('\\') || trimmed.ends_with('/');
        entries.push(ArchiveEntry {
            path: trimmed.replace("\\", "/"),
            is_dir,
            size: 0, 
        });
    }
    
    Ok(entries)
}

pub fn extract_files(archive_path: &str, files: Vec<String>, destination: &str) -> Result<(), String> {
    let p = Path::new(archive_path);
    let ext = p.extension().and_then(|e| e.to_str()).unwrap_or("").to_lowercase();

    match ext.as_str() {
        "zip" => extract_zip(archive_path, files, destination),
        "7z" => extract_7z(archive_path, files, destination),
        "rar" => extract_rar(archive_path, files, destination),
        _ => Err(format!("Unsupported archive format: .{}", ext)),
    }
}

fn extract_zip(archive_path: &str, files: Vec<String>, destination: &str) -> Result<(), String> {
    let file = std::fs::File::open(archive_path).map_err(|e| e.to_string())?;
    let mut archive = zip::ZipArchive::new(file).map_err(|e| e.to_string())?;
    let dest_path = Path::new(destination);

    for i in 0..archive.len() {
        let mut file = archive.by_index(i).map_err(|e| e.to_string())?;
        let name = file.name().replace("\\", "/");

        let should_extract = if files.is_empty() {
            true
        } else {
             files.iter().any(|f| name == *f || name.starts_with(&format!("{}/", f)))
        };

        if should_extract {
            let out_path = dest_path.join(file.enclosed_name().ok_or("Invalid path in archive")?);
            
            if file.is_dir() {
                std::fs::create_dir_all(&out_path).map_err(|e| e.to_string())?;
            } else {
                if let Some(p) = out_path.parent() {
                    if !p.exists() {
                        std::fs::create_dir_all(p).map_err(|e| e.to_string())?;
                    }
                }
                let mut outfile = std::fs::File::create(&out_path).map_err(|e| e.to_string())?;
                std::io::copy(&mut file, &mut outfile).map_err(|e| e.to_string())?;
            }
        }
    }
    Ok(())
}

fn extract_7z(archive_path: &str, files: Vec<String>, destination: &str) -> Result<(), String> {
    let tools = crate::tools::detect::detect_tools();
    let exe = tools.seven_zip_path.ok_or("7-Zip not found").map_err(|e| e.to_string())?;

    let mut args = vec!["x".to_string(), "-y".to_string()];
    args.push(format!("-o{}", destination));
    args.push(archive_path.to_string());
    
    if !files.is_empty() {
        args.extend(files);
    }

    let mut cmd = Command::new(exe);
    cmd.args(&args);
    #[cfg(target_os = "windows")]
    cmd.creation_flags(0x08000000);

    let output = cmd.output().map_err(|e| e.to_string())?;
    if !output.status.success() {
        return Err(String::from_utf8_lossy(&output.stderr).to_string());
    }
    Ok(())
}

fn extract_rar(archive_path: &str, files: Vec<String>, destination: &str) -> Result<(), String> {
    let tools = crate::tools::detect::detect_tools();
    let exe = tools.rar_path.ok_or("RAR not found").map_err(|e| e.to_string())?;

    let mut args = vec!["x".to_string(), "-y".to_string(), archive_path.to_string()];
    
    if !files.is_empty() {
        args.extend(files);
    }
    
    let dest_str = if destination.ends_with('\\') || destination.ends_with('/') {
        destination.to_string()
    } else {
        format!("{}\\", destination)
    };
    args.push(dest_str);

    let mut cmd = Command::new(exe);
    cmd.args(&args);
    #[cfg(target_os = "windows")]
    cmd.creation_flags(0x08000000);

    let output = cmd.output().map_err(|e| e.to_string())?;
    if !output.status.success() {
        return Err(String::from_utf8_lossy(&output.stderr).to_string());
    }
    Ok(())
}