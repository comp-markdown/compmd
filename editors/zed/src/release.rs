//! What CompMD's release gives for a platform: the name of `compmd-lsp`'s binary among the release's assets, and its
//! sum in the release's `SHA256SUMS` (`docs/releases.md`: `compmd-lsp-<version>-<target>`, `.exe` on Windows).

/// The repository whose releases hold `compmd-lsp`'s binaries.
pub const REPOSITORY: &str = "comp-markdown/compmd";

/// The release's file of sums, a line `<sha256>  <asset>` for each binary.
pub const SUMS: &str = "SHA256SUMS";

/// A platform's operating system, as the release names its binaries.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum System {
    Mac,
    Linux,
    Windows,
}

/// A platform's processor.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Processor {
    Arm64,
    X64,
    X86,
}

/// The Rust target the release builds for `system` on `processor`; none for a platform it has no binary for.
pub fn target(system: System, processor: Processor) -> Option<&'static str> {
    match (system, processor) {
        (System::Mac, Processor::Arm64) => Some("aarch64-apple-darwin"),
        (System::Mac, Processor::X64) => Some("x86_64-apple-darwin"),
        (System::Linux, Processor::Arm64) => Some("aarch64-unknown-linux-musl"),
        (System::Linux, Processor::X64) => Some("x86_64-unknown-linux-musl"),
        (System::Windows, Processor::Arm64) => Some("aarch64-pc-windows-msvc"),
        (System::Windows, Processor::X64) => Some("x86_64-pc-windows-msvc"),
        (_, Processor::X86) => None,
    }
}

/// The binary's asset name in the release of `version` (`0.15.0`, without the tag's `v`) for `target`.
///
/// ```
/// # use zed_compmd::release::{asset_name, System};
/// assert_eq!(asset_name("0.15.0", "x86_64-pc-windows-msvc", System::Windows), "compmd-lsp-0.15.0-x86_64-pc-windows-msvc.exe");
/// ```
pub fn asset_name(version: &str, target: &str, system: System) -> String {
    let extension = if system == System::Windows {
        ".exe"
    } else {
        ""
    };
    format!("compmd-lsp-{version}-{target}{extension}")
}

/// `asset`'s sum in `sums`, a `SHA256SUMS` file's text, in lower case; none when it isn't listed.
pub fn sum_of(sums: &str, asset: &str) -> Option<String> {
    sums.lines().find_map(|line| {
        let (sum, name) = line.split_once(char::is_whitespace)?;
        // `sha256sum` marks a binary file's name with `*`.
        (name.trim_start().trim_start_matches('*') == asset).then(|| sum.to_ascii_lowercase())
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn names_each_platforms_binary_as_the_release_does() {
        assert_eq!(
            target(System::Mac, Processor::Arm64),
            Some("aarch64-apple-darwin")
        );
        assert_eq!(
            target(System::Linux, Processor::X64),
            Some("x86_64-unknown-linux-musl")
        );
        assert_eq!(target(System::Windows, Processor::X86), None);
        assert_eq!(
            asset_name("0.15.0", "aarch64-apple-darwin", System::Mac),
            "compmd-lsp-0.15.0-aarch64-apple-darwin"
        );
    }

    #[test]
    fn finds_an_assets_sum_in_the_releases_sums() {
        let sums = "ABC123  compmd-lsp-0.15.0-aarch64-apple-darwin\ndef456 *compmd-lsp-0.15.0-x86_64-pc-windows-msvc.exe\n";
        assert_eq!(
            sum_of(sums, "compmd-lsp-0.15.0-aarch64-apple-darwin").as_deref(),
            Some("abc123")
        );
        assert_eq!(
            sum_of(sums, "compmd-lsp-0.15.0-x86_64-pc-windows-msvc.exe").as_deref(),
            Some("def456")
        );
        assert_eq!(sum_of(sums, "compmd-lsp-0.15.0-x86_64-apple-darwin"), None);
    }
}
