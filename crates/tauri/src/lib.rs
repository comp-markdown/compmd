//! `tauri-plugin-compmd`: the Tauri adapter of [CompMD](https://compmd.dev/)'s hosting (docs/tauri-plugin.md,
//! docs/hosting.md).
//!
//! What every host does is shared: the configuration, the bundle `@compmd/vite` builds from the page's own
//! `@compmd/sandbox`, the pack store and the serving contract (`compmd-host`). The plugin does the four things only
//! Tauri can: it embeds the bundle in the app, serves it on the scheme the bundle was built for, gives the page the
//! origin, and gives the store a folder.
//!
//! The bundle is written by `@compmd/vite` (`compmd({ out: "src-tauri/compmd", source: "compmd://localhost/" })`);
//! the app's `build.rs` embeds it, with the `build` feature:
//!
//! ```no_run
//! # #[cfg(feature = "build")]
//! tauri_plugin_compmd::build::bundle("compmd");
//! ```
//!
//! and its `main` passes it to the plugin:
//!
//! ```ignore
//! tauri::Builder::default().plugin(tauri_plugin_compmd::init(tauri_plugin_compmd::include_bundle!()))
//! ```
//!
//! The page then takes everything from its own bundle and the origin from the plugin, and passes nothing:
//!
//! ```js
//! import { sandbox } from "virtual:compmd";
//! const view = createSandbox({ ...sandbox, page: "host" }).open(container, { components });
//! ```
//!
//! # Stable surface
//!
//! What the crate keeps from one minor version to the next ([compatibility]): [`init`], [`init_with_player`],
//! [`include_bundle!`], [`embedded`], [`CompmdExt`] and [`Compmd`]; with the `build` feature, the [`build`] module and [`BuildError`]; and
//! [`compmd_host`], re-exported. Anything this documentation doesn't show is internal.
//!
//! [compatibility]: https://github.com/comp-markdown/compmd/blob/main/docs/compatibility.md

#[cfg(feature = "build")]
pub mod build;
#[cfg(feature = "build")]
mod build_error;
mod compmd;
mod origin;
mod player_server;
mod scheme;

use std::path::PathBuf;
use std::sync::Arc;

pub use compmd::Compmd;
/// The shared layers of hosting: the bundle, the store and the serving contract.
pub use compmd_host;
use compmd_host::{Bundle, FolderStore, NoStore, Store};
use tauri::plugin::{Builder, TauriPlugin};
use tauri::{Manager, Runtime};

#[cfg(feature = "build")]
pub use build_error::BuildError;

/// The bundle `build::bundle` embedded in the app, or `None` when the build found none (with a warning then): the
/// plugin then serves nothing, and the page reports that its frames didn't load.
///
/// ```ignore
/// tauri::Builder::default().plugin(tauri_plugin_compmd::init(tauri_plugin_compmd::include_bundle!()))
/// ```
#[macro_export]
macro_rules! include_bundle {
    () => {
        $crate::embedded(include!(concat!(env!("OUT_DIR"), "/compmd_bundle.rs")))
    };
}

/// The bundle of the files `build::bundle` embedded, for [`include_bundle!`]; none when there are none.
///
/// # Panics
///
/// When the embedded files aren't a bundle that can be served (its manifest missing, of another format, or naming a
/// path that isn't one), saying why: a mistake in the app's build, as [`init`]'s others are (audit B13).
#[doc(hidden)]
#[must_use]
pub fn embedded(files: Option<&'static [(&'static str, &'static [u8])]>) -> Option<Bundle> {
    files.map(|files| {
        Bundle::embedded(files)
            .unwrap_or_else(|error| panic!("the embedded bundle can't be served: {error}"))
    })
}

/// The plugin, serving `bundle` on the scheme its manifest names (`compmd`), with the origin given to the app's pages
/// and the pack store in the app's data folder.
///
/// # Panics
///
/// When the bundle's scheme isn't a scheme's name, or it was built without one (`source`): mistakes in the app's
/// build, which `build::bundle` refuses already.
///
/// # Example
///
/// ```
/// # use compmd_host::Bundle;
/// let bundle = Bundle::from_files([(
///     "manifest.json",
///     br#"{"format": 1, "frames": {"hash": "1df336e75685de8c"}, "source": "compmd://localhost/"}"#.to_vec(),
/// )])?;
/// let app = tauri::Builder::<tauri::Wry>::default().plugin(tauri_plugin_compmd::init(bundle));
/// # drop(app);
/// # Ok::<(), compmd_host::BundleError>(())
/// ```
#[must_use]
pub fn init<R: Runtime>(bundle: impl Into<Option<Bundle>>) -> TauriPlugin<R> {
    plugin(bundle.into(), None)
}

/// The plugin as [`init`] gives it, with the player page of embeds served on `http://127.0.0.1:<port>` too, on macOS
/// and Linux: `WebKit` sends a provider's page no referrer from a custom scheme, and `YouTube` needs one to play.
/// Elsewhere the scheme is served over http, and no port is opened.
///
/// The app chooses the port, and its page's content security policy names the address in `frame-src`. Other programs on
/// the machine can read what is served there: only the player page and the frames' scripts, never a document or a pack.
/// When the port is taken, the app runs without it ([`Compmd::player`] is `None`), and a `YouTube` embed shows its link.
///
/// # Panics
///
/// As [`init`] does.
///
/// # Example
///
/// ```ignore
/// tauri::Builder::default().plugin(tauri_plugin_compmd::init_with_player(tauri_plugin_compmd::include_bundle!(), 4270))
/// ```
#[must_use]
pub fn init_with_player<R: Runtime>(
    bundle: impl Into<Option<Bundle>>,
    port: u16,
) -> TauriPlugin<R> {
    plugin(bundle.into(), Some(port))
}

/// The plugin, with the player page on `player_port` when there is one.
fn plugin<R: Runtime>(bundle: Option<Bundle>, player_port: Option<u16>) -> TauriPlugin<R> {
    let bundle = bundle.map(Arc::new);
    let scheme = bundle.as_ref().map(|bundle| {
        let scheme = bundle.manifest().scheme();
        let scheme = scheme.unwrap_or_else(|| panic!("{}", BUILT_WITHOUT_SOURCE));
        assert!(
            origin::is_scheme(scheme),
            "`{scheme}` isn't a scheme's name"
        );
        scheme.to_owned()
    });
    let origin = scheme.as_deref().map(origin::origin_of);
    let player = bundle
        .as_ref()
        .zip(player_port.filter(|_| !origin::OVER_HTTP))
        .and_then(|(bundle, port)| player_server::serve(Arc::clone(bundle), port).ok());
    let mut plugin = Builder::new("compmd");
    if let (Some(scheme), Some(origin)) = (&scheme, &origin) {
        plugin = plugin
            .js_init_script(origin::init_script(origin, player.as_deref()))
            .register_asynchronous_uri_scheme_protocol(scheme.clone(), scheme::serve_request);
    }
    plugin
        .setup(move |app, _api| {
            let store = store_in(app.path().app_data_dir().ok());
            app.manage(Compmd::new(bundle, origin, player, store));
            Ok(())
        })
        .build()
}

/// The pack store in the app's data folder, `compmd/packs/` there (docs/tauri-plugin.md, decision 11); none when the
/// platform gives the app no data folder.
fn store_in(data: Option<PathBuf>) -> Arc<dyn Store> {
    data.map_or_else(
        || Arc::new(NoStore) as Arc<dyn Store>,
        |data| Arc::new(FolderStore::new(data.join("compmd").join("packs"))),
    )
}

/// Why a bundle built for an http origin can't be served on a scheme.
pub(crate) const BUILT_WITHOUT_SOURCE: &str = "the bundle was built without a `source`, so it names no scheme: build it with the scheme it is served on, `compmd({ out, source: \"compmd://localhost/\" })`";

/// What the plugin gives Rust code of the app.
pub trait CompmdExt<R: Runtime> {
    /// The bundle the app serves, its origin and the pack store.
    fn compmd(&self) -> &Compmd;
}

impl<R: Runtime, T: Manager<R>> CompmdExt<R> for T {
    fn compmd(&self) -> &Compmd {
        self.state::<Compmd>().inner()
    }
}

#[cfg(test)]
mod tests;
