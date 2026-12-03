//! `compmd-lsp` from CompMD's latest release, for the platform: downloaded once per version into the extension's own
//! folder, its SHA-256 checked against the release's `SHA256SUMS` before it is made executable.

use std::fs;

use sha2::{Digest, Sha256};
use zed_extension_api::{
    self as zed, Architecture, DownloadedFileType, GithubReleaseOptions, LanguageServerId,
    LanguageServerInstallationStatus, Os,
};

use crate::release::{Processor, REPOSITORY, SUMS, System, asset_name, sum_of, target};

/// The release's names for Zed's platform.
fn platform() -> (System, Processor) {
    let (os, architecture) = zed::current_platform();
    let system = match os {
        Os::Mac => System::Mac,
        Os::Linux => System::Linux,
        Os::Windows => System::Windows,
    };
    let processor = match architecture {
        Architecture::Aarch64 => Processor::Arm64,
        Architecture::X8664 => Processor::X64,
        Architecture::X86 => Processor::X86,
    };
    (system, processor)
}

/// The URL of `name` among `release`'s assets.
fn url_of(release: &zed::GithubRelease, name: &str) -> zed::Result<String> {
    release
        .assets
        .iter()
        .find(|asset| asset.name == name)
        .map(|asset| asset.download_url.clone())
        .ok_or_else(|| format!("CompMD's release {} has no {name}", release.version))
}

/// The hex SHA-256 of the file at `path`.
fn sha256_of(path: &str) -> zed::Result<String> {
    let bytes = fs::read(path).map_err(|error| format!("reading {path}: {error}"))?;
    Ok(Sha256::digest(&bytes)
        .iter()
        .map(|byte| format!("{byte:02x}"))
        .collect())
}

/// The path of `compmd-lsp` from the latest release, downloading and checking it when this version isn't here yet.
pub fn latest_binary(server: &LanguageServerId) -> zed::Result<String> {
    zed::set_language_server_installation_status(
        server,
        &LanguageServerInstallationStatus::CheckingForUpdate,
    );
    let release = zed::latest_github_release(
        REPOSITORY,
        GithubReleaseOptions {
            require_assets: true,
            pre_release: false,
        },
    )?;
    let version = release.version.trim_start_matches('v');
    let (system, processor) = platform();
    let target = target(system, processor).ok_or(
        "CompMD's release has no compmd-lsp for this platform: install it with npm or cargo",
    )?;
    let name = asset_name(version, target, system);
    let folder = format!("compmd-lsp-{version}");
    let binary = format!("{folder}/{name}");
    if fs::metadata(&binary).is_ok_and(|file| file.is_file()) {
        return Ok(binary);
    }

    zed::set_language_server_installation_status(
        server,
        &LanguageServerInstallationStatus::Downloading,
    );
    fs::create_dir_all(&folder).map_err(|error| format!("creating {folder}: {error}"))?;
    let sums = format!("{folder}/{SUMS}");
    zed::download_file(
        &url_of(&release, SUMS)?,
        &sums,
        DownloadedFileType::Uncompressed,
    )?;
    let wanted = sum_of(
        &fs::read_to_string(&sums).map_err(|error| format!("reading {sums}: {error}"))?,
        &name,
    )
    .ok_or_else(|| format!("CompMD's release {version} lists no sum for {name}"))?;
    let download = format!("{binary}.download");
    zed::download_file(
        &url_of(&release, &name)?,
        &download,
        DownloadedFileType::Uncompressed,
    )?;
    let found = sha256_of(&download)?;
    if found != wanted {
        let _ = fs::remove_file(&download);
        return Err(format!(
            "{name}'s SHA-256 is {found}, not the release's {wanted}: it wasn't kept"
        ));
    }
    fs::rename(&download, &binary).map_err(|error| format!("keeping {binary}: {error}"))?;
    zed::make_file_executable(&binary)?;
    remove_other_versions(&folder);
    Ok(binary)
}

/// Removes the binaries of earlier versions, which a new one replaces.
fn remove_other_versions(kept: &str) {
    let Ok(entries) = fs::read_dir(".") else {
        return;
    };
    for entry in entries.flatten() {
        let name = entry.file_name();
        let name = name.to_string_lossy();
        if name.starts_with("compmd-lsp-") && name != kept {
            let _ = fs::remove_dir_all(entry.path());
        }
    }
}
