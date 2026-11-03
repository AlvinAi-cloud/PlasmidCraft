use serde::{Deserialize, Serialize};
use std::time::Duration;

const REPOSITORY: &str = "AlvinAi-cloud/PlasmidCraft";

#[derive(Deserialize)]
struct Release {
    tag_name: String,
    draft: bool,
    prerelease: bool,
    assets: Vec<Asset>,
}

#[derive(Deserialize)]
struct Asset {
    name: String,
}

#[derive(Serialize)]
pub struct Update {
    version: String,
    prerelease: bool,
}

fn version_numbers(version: &str) -> Option<[u32; 3]> {
    let parts: Vec<_> = version.split('.').collect();
    let [major, minor, patch] = parts.as_slice() else {
        return None;
    };
    let numbers = [
        major.parse().ok()?,
        minor.parse().ok()?,
        patch.parse().ok()?,
    ];
    let [a, b, c] = numbers;
    (format!("{a}.{b}.{c}") == version).then_some(numbers)
}

fn installer(version: &str) -> Option<String> {
    let suffix = match (std::env::consts::OS, std::env::consts::ARCH) {
        ("macos", "aarch64") => "macOS-arm64.dmg",
        ("macos", "x86_64") => "macOS-x64.dmg",
        ("windows", "x86_64") => "Windows-x64-setup.exe",
        ("linux", "x86_64") => "Linux-amd64.deb",
        _ => return None,
    };
    Some(format!("PlasmidCraft-{version}-{suffix}"))
}

#[tauri::command]
pub async fn check_for_update() -> Result<Option<Update>, String> {
    let current = version_numbers(env!("CARGO_PKG_VERSION")).expect("numeric version");
    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(12))
        .user_agent("PlasmidCraft update check")
        .build()
        .map_err(|e| e.to_string())?;
    let releases: Vec<Release> = client
        .get(format!(
            "https://api.github.com/repos/{REPOSITORY}/releases?per_page=30"
        ))
        .send()
        .await
        .and_then(reqwest::Response::error_for_status)
        .map_err(|_| "Could not reach GitHub. Check your internet connection and try again.")?
        .json()
        .await
        .map_err(|_| "GitHub returned an unreadable release list.")?;
    Ok(releases
        .into_iter()
        .filter(|release| !release.draft)
        .filter_map(|release| {
            let version = release.tag_name.strip_prefix('v')?;
            let numbers = version_numbers(version)?;
            let filename = installer(version)?;
            (numbers > current && release.assets.iter().any(|asset| asset.name == filename)).then(
                || {
                    (
                        numbers,
                        Update {
                            version: version.to_owned(),
                            prerelease: release.prerelease,
                        },
                    )
                },
            )
        })
        .max_by_key(|(numbers, _)| *numbers)
        .map(|(_, update)| update))
}

#[tauri::command]
pub fn open_update_download(version: String) -> Result<(), String> {
    version_numbers(&version).ok_or("Invalid update version.")?;
    let filename = installer(&version).ok_or("No installer for this platform.")?;
    crate::ai::open_url(&format!(
        "https://github.com/{REPOSITORY}/releases/download/v{version}/{filename}"
    ))
    .map_err(|_| "Could not open the GitHub installer download.".into())
}
