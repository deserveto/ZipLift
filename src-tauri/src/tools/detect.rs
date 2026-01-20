use which::which;

#[derive(serde::Serialize, Debug, Clone)]
pub struct DetectedTools {
    #[serde(rename = "sevenZipAvailable")]
    pub seven_zip_available: bool,
    #[serde(rename = "rarAvailable")]
    pub rar_available: bool,
    #[serde(rename = "sevenZipPath")]
    pub seven_zip_path: Option<String>,
    #[serde(rename = "rarPath")]
    pub rar_path: Option<String>,
}

pub fn detect_tools() -> DetectedTools {
    let mut seven_zip_path = None;
    let mut rar_path = None;

    // Detect 7z
    // Check common binary names
    let seven_zip_bins = if cfg!(windows) {
        vec!["7z", "7za"]
    } else {
        vec!["7z", "7zz"]
    };

    for bin in seven_zip_bins {
        if let Ok(path) = which(bin) {
            seven_zip_path = Some(path.to_string_lossy().to_string());
            break;
        }
    }

    if seven_zip_path.is_none() {
        #[cfg(target_os = "windows")]
        {
             let paths = vec![
                r"C:\Program Files\7-Zip\7z.exe",
                r"C:\Program Files (x86)\7-Zip\7z.exe",
            ];
            for p in paths {
                if std::path::Path::new(p).exists() {
                    seven_zip_path = Some(p.to_string());
                    break;
                }
            }
        }
        #[cfg(target_os = "macos")]
        {
             let paths = vec![
                "/opt/homebrew/bin/7zz",
                "/usr/local/bin/7zz",
                "/opt/homebrew/bin/7z",
                "/usr/local/bin/7z",
            ];
            for p in paths {
                if std::path::Path::new(p).exists() {
                    seven_zip_path = Some(p.to_string());
                    break;
                }
            }
        }
    }

    // Detect Rar
    if let Ok(path) = which("rar") {
        rar_path = Some(path.to_string_lossy().to_string());
    } else {
         #[cfg(target_os = "windows")]
        {
             let paths = vec![
                r"C:\Program Files\WinRAR\rar.exe",
                r"C:\Program Files (x86)\WinRAR\rar.exe",
            ];
            for p in paths {
                if std::path::Path::new(p).exists() {
                    rar_path = Some(p.to_string());
                    break;
                }
            }
        }
        #[cfg(target_os = "macos")]
        {
             let paths = vec![
                "/opt/homebrew/bin/rar",
                "/usr/local/bin/rar",
            ];
            for p in paths {
                if std::path::Path::new(p).exists() {
                    rar_path = Some(p.to_string());
                    break;
                }
            }
        }
    }

    DetectedTools {
        seven_zip_available: seven_zip_path.is_some(),
        rar_available: rar_path.is_some(),
        seven_zip_path,
        rar_path,
    }
}
