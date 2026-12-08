//! Opening a page in the browser ([the language server], decisions 12 and 13): the system's, with its own command and
//! no dependency (`open` on macOS, `xdg-open` elsewhere on Unix, `start` on Windows), or the one the setting
//! `compmd.preview.browser` names.
//!
//! [the language server]: https://github.com/comp-markdown/compmd/blob/main/docs/language-server.md

use std::env;
use std::io;
use std::path::{Path, PathBuf};
use std::process::Command;

/// The program and arguments that open `url` in `browser` (a program's name or path), or, when it is `None`, in the
/// browser of the system `os` (as `std::env::consts::OS` names it).
fn browser_command_on(url: &str, browser: Option<&str>, os: &str) -> Command {
    let (program, before): (&str, &[&str]) = match (browser, os) {
        (Some(browser), _) => (browser, &[]),
        (None, "macos") => ("open", &[]),
        // `start`'s first quoted argument is the window's title, so an empty one comes before the address.
        (None, "windows") => ("cmd", &["/c", "start", ""]),
        (None, _) => ("xdg-open", &[]),
    };
    let mut command = Command::new(program);
    command.args(before).arg(url);
    command
}

/// Opens `url` in `browser`, or the system's browser; the browser goes on on its own.
///
/// # Errors
///
/// When the command's program isn't there, or the command can't be started.
pub(crate) fn open_in_browser(url: &str, browser: Option<&str>) -> io::Result<()> {
    let mut command = browser_command_on(url, browser, env::consts::OS);
    let program = command.get_program().to_string_lossy().into_owned();
    // Not left to `spawn`: where a process's start is emulated, a program that isn't there may start as if it were.
    if !is_program(&program, env::var_os("PATH").as_deref()) {
        return Err(io::Error::new(
            io::ErrorKind::NotFound,
            format!("there is no program `{program}`: no such file, and no such name on PATH"),
        ));
    }
    command.spawn().map(drop)
}

/// Whether `program` is a program that can be started: a path to a file, or a name found in one of the folders of
/// `path` (the `PATH` variable), with one of the extensions Windows starts.
fn is_program(program: &str, path: Option<&std::ffi::OsStr>) -> bool {
    let written = Path::new(program);
    if written
        .parent()
        .is_some_and(|parent| !parent.as_os_str().is_empty())
    {
        return written.is_file();
    }
    path.is_some_and(|path| {
        env::split_paths(path)
            .any(|folder| candidates(&folder.join(program)).any(|file| file.is_file()))
    })
}

/// The files a name `file` in a folder may be: the name itself.
#[cfg(not(windows))]
fn candidates(file: &Path) -> impl Iterator<Item = PathBuf> {
    std::iter::once(file.to_path_buf())
}

/// The files a name `file` in a folder may be: the name itself, or with one of the extensions `PATHEXT` lists.
#[cfg(windows)]
fn candidates(file: &Path) -> impl Iterator<Item = PathBuf> {
    let extensions = env::var("PATHEXT").unwrap_or_else(|_| ".COM;.EXE;.BAT;.CMD".to_string());
    let with_extensions: Vec<PathBuf> = extensions
        .split(';')
        .filter(|extension| !extension.is_empty())
        .map(|extension| {
            let mut name = file.as_os_str().to_os_string();
            name.push(extension);
            PathBuf::from(name)
        })
        .collect();
    std::iter::once(file.to_path_buf()).chain(with_extensions)
}

#[cfg(test)]
mod tests {
    use std::ffi::OsStr;

    use super::*;

    /// The program and the arguments of `command`.
    fn parts(command: &Command) -> Vec<&OsStr> {
        [command.get_program()]
            .into_iter()
            .chain(command.get_args())
            .collect()
    }

    #[test]
    fn the_setting_names_the_browser_or_the_systems_opens_the_page() {
        let url = "http://127.0.0.1:4000/token/";
        assert_eq!(
            parts(&browser_command_on(url, Some("firefox"), "linux")),
            ["firefox", url]
        );
        assert_eq!(
            parts(&browser_command_on(url, None, "macos")),
            ["open", url]
        );
        assert_eq!(
            parts(&browser_command_on(url, None, "windows")),
            ["cmd", "/c", "start", "", url]
        );
        assert_eq!(
            parts(&browser_command_on(url, None, "linux")),
            ["xdg-open", url]
        );
        assert_eq!(
            parts(&browser_command_on(url, None, "freebsd")),
            ["xdg-open", url]
        );
        assert!(open_in_browser(url, Some("/no/such/browser")).is_err());
    }

    #[test]
    fn a_program_is_a_file_at_its_path_or_a_name_on_path() {
        let folder = std::env::temp_dir().join("compmd-lsp-browser-test");
        std::fs::create_dir_all(&folder).expect("a folder");
        let browser = folder.join("a-browser");
        std::fs::write(&browser, "").expect("a file");
        let path = std::env::join_paths([Path::new("/no/such/folder"), &folder]).expect("a PATH");
        assert!(
            is_program(&browser.to_string_lossy(), None),
            "a path to a file"
        );
        assert!(
            !is_program("/no/such/browser", Some(&path)),
            "a path to nothing"
        );
        assert!(
            is_program("a-browser", Some(&path)),
            "a name in one of PATH's folders"
        );
        assert!(
            !is_program("no-such-browser", Some(&path)),
            "a name in none of them"
        );
        assert!(!is_program("a-browser", None), "no PATH");
        let error =
            open_in_browser("http://127.0.0.1/", Some("/no/such/browser")).expect_err("no program");
        assert_eq!(error.kind(), io::ErrorKind::NotFound);
        assert!(error.to_string().contains("`/no/such/browser`"), "{error}");
    }

    #[cfg(unix)]
    #[test]
    fn a_browser_that_is_there_is_started() {
        open_in_browser("http://127.0.0.1/", Some("true")).expect("started");
    }
}
