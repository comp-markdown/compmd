//! CompMD for Zed: the language server for CompMD's documents, `compmd-lsp` from the writer's `PATH`, or else from
//! CompMD's latest release, checked (`docs/editor-support.md`, decision 9). The grammars and their queries are the
//! extension's `extension.toml` and `languages/`.

pub mod release;

#[cfg(target_arch = "wasm32")]
mod install;

#[cfg(target_arch = "wasm32")]
mod extension {
    use zed_extension_api::{self as zed, LanguageServerId, Worktree};

    use crate::install::latest_binary;

    /// The extension: the release's binary it found, once, for the session.
    struct CompmdExtension {
        downloaded: Option<String>,
    }

    impl zed::Extension for CompmdExtension {
        fn new() -> Self {
            Self { downloaded: None }
        }

        fn language_server_command(
            &mut self,
            server: &LanguageServerId,
            worktree: &Worktree,
        ) -> zed::Result<zed::Command> {
            let command = match worktree.which("compmd-lsp") {
                Some(path) => path,
                None => match &self.downloaded {
                    Some(path) => path.clone(),
                    None => {
                        let path = latest_binary(server)?;
                        self.downloaded = Some(path.clone());
                        path
                    }
                },
            };
            Ok(zed::Command {
                command,
                args: vec!["--stdio".into()],
                env: worktree.shell_env(),
            })
        }
    }

    zed::register_extension!(CompmdExtension);
}
