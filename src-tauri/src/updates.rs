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

// The 0.x release series uses decimal-style names: 0.4, 0.41, 0.42, 0.5.
// Keep that published order when comparing releases; 1.x follows normal order.
fn release_order(mut version: [u32; 3]) -> [u32; 3] {
    if version[0] == 0 && version[1] < 10 {
        version[1] *= 10;
    }
    version
}

#[tauri::command]
pub async fn check_for_update(include_prerelease: Option<bool>) -> Result<Option<Update>, String> {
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
    Ok(find_update(releases, include_prerelease.unwrap_or(false)))
}

fn find_update(releases: Vec<Release>, preview: bool) -> Option<Update> {
    let current =
        release_order(version_numbers(env!("CARGO_PKG_VERSION")).expect("numeric version"));
    releases
        .into_iter()
        .filter(|release| !release.draft && (preview || !release.prerelease))
        .filter_map(|release| {
            let version = release.tag_name.strip_prefix('v')?;
            let numbers = release_order(version_numbers(version)?);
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
        .map(|(_, update)| update)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn previews_require_opt_in_and_drafts_are_never_offered() {
        if installer("3.0.0").is_none() {
            return;
        }
        let releases = || {
            [
                ("3.0.0", false, false),
                ("4.0.0", true, false),
                ("5.0.0", false, true),
            ]
            .iter()
            .map(|&(v, prerelease, draft)| Release {
                tag_name: format!("v{v}"),
                prerelease,
                draft,
                assets: vec![Asset {
                    name: installer(v).unwrap(),
                }],
            })
            .collect()
        };
        assert_eq!(find_update(releases(), false).unwrap().version, "3.0.0");
        assert_eq!(find_update(releases(), true).unwrap().version, "4.0.0");
    }

    #[test]
    fn published_zero_series_and_future_releases_keep_chronological_order() {
        let versions = [
            "0.3.0", "0.31.0", "0.4.0", "0.41.0", "0.42.0", "0.5.0", "0.5.1", "0.51.0", "0.6.0",
            "0.6.1", "0.6.2", "1.0.0",
        ];
        for pair in versions.windows(2) {
            assert!(
                release_order(version_numbers(pair[0]).unwrap())
                    < release_order(version_numbers(pair[1]).unwrap()),
                "{} precedes {}",
                pair[0],
                pair[1]
            );
        }
        for invalid in ["0.05.0", "v0.5.0", "0.5", "0.5.0/extra"] {
            assert!(version_numbers(invalid).is_none());
        }
    }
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
