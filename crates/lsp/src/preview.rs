//! The preview's server ([editor support], decision 8; [the language server], decision 13): a document's page in the
//! browser, a host of its own. It listens on `127.0.0.1` alone, on two ports chosen when it starts: the page's, under a
//! random token, with the routes the page reads beside it (`events`, `request.json`, `registry/`, and the project's
//! files under `files/`, which the page writes its uses' state files to with `PUT` in the reader's own project); and
//! the frames', so
//! they have an origin of their own, served by `compmd-host`'s routes and headers. A request whose `Host` isn't the
//! port's own is refused, so a page elsewhere can't reach it by naming `127.0.0.1` otherwise.
//!
//! [editor support]: https://github.com/comp-markdown/compmd/blob/main/docs/editor-support.md
//! [the language server]: https://github.com/comp-markdown/compmd/blob/main/docs/language-server.md

mod events;
mod file_stamp;
mod file_watch;
mod file_write_error;
mod files;
mod look_schedule;
mod page_request;
mod page_route;
mod project_files;
mod project_store;
#[cfg(test)]
pub(crate) mod testing;
mod token;

use std::io::{self, Cursor, Read};
use std::path::Path;
use std::sync::{Arc, Mutex, PoisonError, Weak};
use std::thread;

use compmd_host::registry::Proxy;
use compmd_host::{Store, content_type, respond};
use serde_json::Value;
use tiny_http::{Header, Request, Response, Server};

pub(crate) use files::PreviewFiles;
pub(crate) use look_schedule::{LookInterval, LookSchedule};
pub(crate) use page_request::PageRequest;
pub(crate) use project_files::ProjectFiles;
pub(crate) use project_store::ProjectStore;

use events::Events;
use file_write_error::FileWriteError;
use page_route::{PageRoute, page_route, with_globals};
use token::token;

/// The folder of the host styles, the page's looks the writer chooses from, which the frames link from their own
/// origin, as a host's stylesheets are.
const HOST_STYLES: &str = "/host-styles/";

/// The largest state file the page writes, in bytes: the renderer's cap (docs/component-state.md, decision 15), 25 MB.
const SAVE_CAP: u64 = 25 * 1024 * 1024;

/// What the page's requests and the frames' are answered from.
struct PreviewContent {
    token: String,
    files: PreviewFiles,
    /// The packs the bundle doesn't hold, which the frames load: the project's.
    store: Box<dyn Store>,
    /// The proxy of the registries the document's configuration names; `None` when it names none.
    proxy: Option<Proxy>,
    /// The project's files, which the page loads by URL under `files/`: its images, fonts and the rest.
    project: ProjectFiles,
    events: Events,
    /// The document's request but its text, as JSON; `None` until it is given.
    request: Mutex<Option<String>>,
    page_port: u16,
    frames_port: u16,
}

/// A document's preview, served until it is dropped.
pub(crate) struct Preview {
    served: Arc<PreviewContent>,
    page: Arc<Server>,
    frames: Arc<Server>,
}

/// A server on `127.0.0.1`, on a port the system chooses, and its port.
fn listening() -> io::Result<(Server, u16)> {
    let server = Server::http("127.0.0.1:0").map_err(io::Error::other)?;
    let port = server
        .server_addr()
        .to_ip()
        .map(|address| address.port())
        .ok_or_else(|| io::Error::other("the preview's server has no port"))?;
    Ok((server, port))
}

/// Whether `request` names the server on `port` as its `Host`, as a browser that opened it at `127.0.0.1` does.
fn is_own_host(request: &Request, port: u16) -> bool {
    let own = format!("127.0.0.1:{port}");
    request
        .headers()
        .iter()
        .find(|header| header.field.equiv("Host"))
        .is_some_and(|header| header.value.as_str() == own)
}

/// A header, from a name and a value both valid in one.
fn header(name: &str, value: &str) -> Option<Header> {
    Header::from_bytes(name.as_bytes(), value.as_bytes()).ok()
}

/// A plain-text answer with `status`, saying `why`.
fn plain(status: u16, why: &str) -> Response<Cursor<Vec<u8>>> {
    let response = Response::from_data(why.as_bytes().to_vec()).with_status_code(status);
    match header("Content-Type", "text/plain; charset=utf-8") {
        Some(header) => response.with_header(header),
        None => response,
    }
}

/// `body` with its `media_type`.
fn typed(body: Vec<u8>, media_type: &str) -> Response<Cursor<Vec<u8>>> {
    let response = Response::from_data(body);
    match header("Content-Type", media_type) {
        Some(header) => response.with_header(header),
        None => response,
    }
}

/// `response`, `compmd-host`'s, as the server sends it.
fn sent(response: http::Response<Vec<u8>>) -> Response<Cursor<Vec<u8>>> {
    let status = response.status().as_u16();
    let headers: Vec<Header> = response
        .headers()
        .iter()
        .filter_map(|(name, value)| header(name.as_str(), value.to_str().ok()?))
        .collect();
    headers.into_iter().fold(
        Response::from_data(response.into_body()).with_status_code(status),
        Response::with_header,
    )
}

impl PreviewContent {
    /// Answers `request` on the page's port.
    fn page(self: &Arc<Self>, request: Request) {
        if !is_own_host(&request, self.page_port) {
            return drop(request.respond(plain(403, "this isn't the preview's host")));
        }
        let route = page_route(request.url(), &self.token);
        match (request.method().as_str(), &route) {
            ("GET", _) => {}
            ("PUT", PageRoute::Project(path)) => {
                let path = (*path).to_owned();
                return self.write(request, &path);
            }
            _ => {
                return drop(request.respond(plain(
                    405,
                    "the preview answers GET, and PUT for a project file",
                )));
            }
        }
        let response = match route {
            PageRoute::File(path) => self.page_file(path),
            PageRoute::Events => return self.events.listen(request.into_writer()),
            PageRoute::Request => self.request(),
            PageRoute::Registry(path) => {
                let (served, path) = (Arc::clone(self), path.to_owned());
                // A registry can be slow: the page's other requests aren't held up by it.
                thread::spawn(move || {
                    let answer = served.registry(&path);
                    drop(request.respond(answer));
                });
                return;
            }
            PageRoute::Project(path) => match self.project.file(path) {
                Some(bytes) => typed(bytes, content_type(path)),
                None => plain(404, "no such file in the project"),
            },
            PageRoute::Unknown => plain(404, "not the preview's"),
        };
        drop(request.respond(response));
    }

    /// Writes the body of `request`, a `PUT`, as the project file at `path` (its URL's path under `files/`): a use's
    /// state file the page saves (docs/component-state.md, decision 1), up to `SAVE_CAP` bytes. Only another site that
    /// knew the token could ask: the page's port takes no request without it, and another site's `PUT` can't be sent
    /// without the preflight it doesn't answer.
    fn write(&self, mut request: Request, path: &str) {
        let mut body = Vec::new();
        let read = request
            .as_reader()
            .take(SAVE_CAP + 1)
            .read_to_end(&mut body);
        let response = if read.is_err() {
            plain(400, "the file's contents couldn't be read")
        } else if u64::try_from(body.len()).unwrap_or(u64::MAX) > SAVE_CAP {
            plain(413, "the file is larger than the cap of 25 MB")
        } else {
            match self.project.write(path, &body) {
                Ok(()) => Response::from_data(Vec::new()).with_status_code(204),
                Err(error @ FileWriteError::Io(_)) => plain(500, &error.to_string()),
                Err(error) => plain(403, &error.to_string()),
            }
        };
        drop(request.respond(response));
    }

    /// The page's file at `path`: the page itself with the frames' origin, and whether the project is the reader's own.
    fn page_file(&self, path: &str) -> Response<Cursor<Vec<u8>>> {
        let Some(bytes) = self.files.page_file(path) else {
            return plain(404, "no such file in the preview");
        };
        if path == "index.html" {
            let origin = format!("http://127.0.0.1:{}", self.frames_port);
            let page = with_globals(
                &String::from_utf8_lossy(bytes),
                &origin,
                self.project.is_own(),
            );
            return typed(page.into_bytes(), content_type(path));
        }
        typed(bytes.to_vec(), content_type(path))
    }

    /// The document's request but its text, once it is given.
    fn request(&self) -> Response<Cursor<Vec<u8>>> {
        let request = self.request.lock().unwrap_or_else(PoisonError::into_inner);
        match request.as_deref() {
            Some(json) => typed(json.as_bytes().to_vec(), "application/json"),
            None => plain(503, "the document isn't processed yet"),
        }
    }

    /// The registries' proxy's answer to `path`; a 404 when the configuration names no registry.
    fn registry(&self, path: &str) -> Response<Cursor<Vec<u8>>> {
        let Some(proxy) = &self.proxy else {
            return plain(404, "the document's configuration names no registry");
        };
        let base = format!(
            "http://127.0.0.1:{}/{}/registry/",
            self.page_port, self.token
        );
        sent(proxy.answer(path, &base))
    }

    /// The host style's file at `path`, under the page's `host-styles/`: a stylesheet, or a 404.
    fn host_style(&self, path: &str) -> Response<Cursor<Vec<u8>>> {
        let found = Path::new(path)
            .extension()
            .is_some_and(|extension| extension.eq_ignore_ascii_case("css"))
            .then(|| self.files.page_file(&path[1..]))
            .flatten();
        let Some(bytes) = found else {
            return plain(404, "no such host style in this build of the preview");
        };
        let stylesheet = typed(bytes.to_vec(), content_type(path));
        // The frames have an opaque origin: the stylesheet is theirs to load from any.
        match header("Access-Control-Allow-Origin", "*") {
            Some(any) => stylesheet.with_header(any),
            None => stylesheet,
        }
    }

    /// Answers `request` on the frames' port, by the serving contract, and the host styles the frames link.
    fn frames(&self, request: Request) {
        if !is_own_host(&request, self.frames_port) {
            return drop(request.respond(plain(403, "this isn't the preview's host")));
        }
        if request.url().starts_with(HOST_STYLES) {
            let response = self.host_style(request.url());
            return drop(request.respond(response));
        }
        let asked = http::Request::builder()
            .method(request.method().as_str())
            .uri(request.url())
            .body(());
        let response = match asked {
            Ok(asked) => sent(respond(&self.files.bundle, self.store.as_ref(), &asked)),
            Err(_) => plain(400, "not a request the preview reads"),
        };
        drop(request.respond(response));
    }
}

impl Preview {
    /// Starts the preview of `files`, the frames loading the packs the bundle doesn't hold from `store`, the page's
    /// `registry/` passing on to `proxy`'s registries, and its `files/` serving `project`'s, looked at for a change
    /// when `looks` says.
    ///
    /// # Errors
    ///
    /// When no port can be had, or the system gives no randomness for the token.
    pub(crate) fn start(
        files: PreviewFiles,
        store: Box<dyn Store>,
        proxy: Option<Proxy>,
        project: ProjectFiles,
        looks: Box<dyn LookSchedule>,
    ) -> io::Result<Self> {
        let (page, page_port) = listening()?;
        let (frames, frames_port) = listening()?;
        let served = Arc::new(PreviewContent {
            token: token().map_err(io::Error::other)?,
            files,
            store,
            proxy,
            project,
            events: Events::default(),
            request: Mutex::new(None),
            page_port,
            frames_port,
        });
        let (page, frames) = (Arc::new(page), Arc::new(frames));
        let (on_page, page_served) = (Arc::clone(&page), Arc::clone(&served));
        thread::spawn(move || {
            for request in on_page.incoming_requests() {
                page_served.page(request);
            }
        });
        let (on_frames, frames_served) = (Arc::clone(&frames), Arc::clone(&served));
        thread::spawn(move || {
            for request in on_frames.incoming_requests() {
                frames_served.frames(request);
            }
        });
        let watched = Arc::downgrade(&served);
        thread::spawn(move || tell_changed_files(&watched, looks));
        Ok(Self {
            served,
            page,
            frames,
        })
    }

    /// The page's address, with its token, which the browser opens.
    pub(crate) fn url(&self) -> String {
        format!(
            "http://127.0.0.1:{}/{}/",
            self.served.page_port, self.served.token
        )
    }

    /// The document changed: its `text`, and the `line` being edited, from 1.
    pub(crate) fn change(&self, text: &str, line: usize) {
        self.served.events.change(text, line);
    }

    /// The document's request but its text: the page fetches it when it opens, and again, told by a `reload`, when it
    /// changes.
    pub(crate) fn set_request(&self, request: &Value) {
        let json = request.to_string();
        let mut held = self
            .served
            .request
            .lock()
            .unwrap_or_else(PoisonError::into_inner);
        let changed = held.as_ref().is_some_and(|before| *before != json);
        *held = Some(json);
        drop(held);
        if changed {
            self.served.events.reload();
        }
    }
}

/// Tells the pages of the project files they were served that changed, at each of `looks`, until the preview is gone
/// or the looks end.
fn tell_changed_files(watched: &Weak<PreviewContent>, mut looks: Box<dyn LookSchedule>) {
    while let Some(now) = looks.next_look() {
        let Some(served) = watched.upgrade() else {
            return;
        };
        let changed = served.project.changed(now);
        if !changed.is_empty() {
            served.events.files(&changed);
        }
    }
}

/// Stops serving: both ports close.
impl Drop for Preview {
    fn drop(&mut self) {
        self.page.unblock();
        self.frames.unblock();
    }
}

#[cfg(test)]
mod tests;
