//! CompMD for Zed: the language server for CompMD's documents and Markdown files, `compmd-lsp` from the writer's
//! `PATH`, or else from CompMD's latest release, checked (`docs/editor-support.md`, decision 9), with the writer's
//! settings, `lsp.compmd-lsp.settings`. The grammars and their queries are the extension's `extension.toml` and
//! `languages/`.

pub mod release;

#[cfg(target_arch = "wasm32")]
mod install;

#[cfg(target_arch = "wasm32")]
mod extension {
    use zed_extension_api::serde_json::{Value, json};
    use zed_extension_api::settings::LspSettings;
    use zed_extension_api::{self as zed, LanguageServerId, Worktree};

    use crate::install::latest_binary;

    /// The writer's settings for the server, `lsp.compmd-lsp.settings`, the keys of its `compmd` section.
    fn writer_settings(server: &LanguageServerId, worktree: &Worktree) -> Option<Value> {
        LspSettings::for_worktree(server.as_ref(), worktree)
            .ok()
            .and_then(|settings| settings.settings)
    }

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

        /// The settings at `initialize`, as the server takes them there.
        fn language_server_initialization_options(
            &mut self,
            server: &LanguageServerId,
            worktree: &Worktree,
        ) -> zed::Result<Option<Value>> {
            Ok(writer_settings(server, worktree))
        }

        /// The settings Zed answers `workspace/configuration` with, then again when they change: the server asks for
        /// the section `compmd`.
        fn language_server_workspace_configuration(
            &mut self,
            server: &LanguageServerId,
            worktree: &Worktree,
        ) -> zed::Result<Option<Value>> {
            Ok(writer_settings(server, worktree).map(|settings| json!({ "compmd": settings })))
        }
    }

    zed::register_extension!(CompmdExtension);
}
