use lsp_types::ClientInfo;

use super::Client;
use crate::encoding::Encoding;

#[test]
fn vs_code_and_its_forks_rename_from_a_code_action() {
    let named = |name: &str| ClientInfo {
        name: name.to_owned(),
        version: None,
    };
    assert!(
        Client::new(
            Encoding::Utf16,
            Some(&named("Visual Studio Code - Insiders"))
        )
        .renames
    );
    assert!(!Client::new(Encoding::Utf16, Some(&named("Neovim"))).renames);
    assert!(!Client::new(Encoding::Utf16, None).renames);
}
