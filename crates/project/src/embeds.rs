//! Whether CompMD's embeds open as the page draws or on the reader's confirmation: the configuration's `embeds`
//! ([embeds], decision 16).
//!
//! [embeds]: https://github.com/comp-markdown/compmd/blob/main/docs/embeds.md

use compmd::policy::Trust;

/// CompMD's player and post packs, each with its provider's one origin. Not `embed-codepen`, whose pages run their
/// authors' scripts, nor `embed-page` or `embed-mastodon`, which frame any site.
const PROVIDERS: [(&str, &str); 7] = [
    (
        "@comp-markdown/embed-youtube",
        "https://www.youtube-nocookie.com",
    ),
    ("@comp-markdown/embed-vimeo", "https://player.vimeo.com"),
    ("@comp-markdown/embed-spotify", "https://open.spotify.com"),
    (
        "@comp-markdown/embed-soundcloud",
        "https://w.soundcloud.com",
    ),
    ("@comp-markdown/embed-bluesky", "https://embed.bsky.app"),
    ("@comp-markdown/embed-x", "https://platform.twitter.com"),
    (
        "@comp-markdown/embed-instagram",
        "https://www.instagram.com",
    ),
];

/// How a host shows CompMD's player and post embeds when its configuration doesn't list their packs.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub enum Embeds {
    /// As the page draws: each pack permissive with its provider's origin, and no `host`. The default.
    #[default]
    Open,
    /// On the reader's confirmation: the packs stay strict.
    Confirm,
}

impl Embeds {
    /// The trust each pack gets when the configuration doesn't list it, by pack name: none for [`Embeds::Confirm`].
    #[must_use]
    pub fn unlisted_trust(self) -> Vec<(&'static str, Trust)> {
        match self {
            Self::Open => PROVIDERS
                .iter()
                .map(|&(pack, origin)| {
                    (
                        pack,
                        Trust::Permissive {
                            network: vec![origin.to_owned()],
                            host: false,
                        },
                    )
                })
                .collect(),
            Self::Confirm => Vec::new(),
        }
    }
}
