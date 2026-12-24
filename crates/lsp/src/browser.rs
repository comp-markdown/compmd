//! Opening a page in the browser ([the language server], decisions 12 and 13): the system's, with its own command and
//! no dependency (`open` on macOS, `xdg-open` elsewhere on Unix, `start` on Windows), or the one the setting
//! `compmd.preview.browser` names. In an SSH session the system's browser is on the wrong machine, so the page is left
//! to the reader to open.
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

/// Who opens a page.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub(crate) enum PageOpener {
    /// A browser was started at it.
    Browser,
    /// The reader, given its address: in an SSH session, their browser is on their own machine.
    Reader,
}

/// Who opens a page when the settings name `browser`, or none, in an environment where `is_set` says whether a variable
/// has a value.
fn page_opener(browser: Option<&str>, is_set: impl Fn(&str) -> bool) -> PageOpener {
    if browser.is_none() && ["SSH_CONNECTION", "SSH_TTY"].into_iter().any(is_set) {
        PageOpener::Reader
    } else {
        PageOpener::Browser
    }
}

/// Opens `url` in `browser`, or in the system's browser, unless this is an SSH session: who opens it.
///
/// # Errors
///
/// When the browser can't be started.
pub(crate) fn open_page(url: &str, browser: Option<&str>) -> io::Result<PageOpener> {
    let opener = page_opener(browser, |name| {
        env::var_os(name).is_some_and(|value| !value.is_empty())
    });
    if opener == PageOpener::Browser {
        open_in_browser(url, browser)?;
    }
    Ok(opener)
}

/// Opens `url` in `browser`, or the system's browser; the browser goes on on its own.
///
/// # Errors
///
/// When the command's program isn't there, or the command can't be started.
fn open_in_browser(url: &str, browser: Option<&str>) -> io::Result<()> {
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
        let opener = open_page("http://127.0.0.1/", Some("true")).expect("started");
        assert_eq!(opener, PageOpener::Browser);
    }

    #[test]
    fn in_an_ssh_session_the_reader_opens_the_page_unless_the_settings_name_a_browser() {
        for variable in ["SSH_CONNECTION", "SSH_TTY"] {
            let over_ssh = |name: &str| name == variable;
            assert_eq!(page_opener(None, over_ssh), PageOpener::Reader);
            assert_eq!(page_opener(Some("firefox"), over_ssh), PageOpener::Browser);
        }
        assert_eq!(page_opener(None, |_| false), PageOpener::Browser);
    }
}
