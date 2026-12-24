//! The preview's server ([editor support], decision 8; [the language server], decision 13): the pages of the documents in
//! the browser, a host of its own, one for every document of the language server. It listens on `127.0.0.1` alone, on two
//! ports, those the settings ask for or two chosen when it starts: the pages', under a random token, where each document's page is at its path under its
//! project's `files/`, so its links to the project's other documents are their pages, with the routes a page reads
//! (`events/`, `request/`, `registry/`, `wiki/`, and the project's files, which it writes its uses' state files to with
//! `PUT` in the reader's own project); and the frames', so they have an origin of their own, served by `compmd-host`'s
//! routes and headers. A request whose `Host` isn't the port's own is refused, so a page elsewhere can't reach it by
//! naming `127.0.0.1` otherwise.
//!
//! What a document shows comes from its worker. A page asked for that has none, a link's, is asked of the language
//! server ([`PreviewAsk`]).
//!
//! [editor support]: https://github.com/comp-markdown/compmd/blob/main/docs/editor-support.md
//! [the language server]: https://github.com/comp-markdown/compmd/blob/main/docs/language-server.md

mod document_page;
mod events;
mod file_stamp;
mod file_watch;
mod file_write_error;
mod files;
mod look_schedule;
mod page_html;
mod page_request;
mod page_route;
mod port_pair;
mod preview_ask;
mod previewed_project;
mod project_files;
mod project_store;
#[cfg(test)]
pub(crate) mod testing;
mod token;

use std::io::{self, Cursor, Read};
use std::path::Path;
use std::sync::{Arc, Mutex, PoisonError, Weak};
use std::thread;

use compmd_host::{content_type, respond};
use crossbeam_channel::Sender;
use tiny_http::{Header, Request, Response, Server};

pub(crate) use document_page::DocumentPage;
pub(crate) use files::PreviewFiles;
pub(crate) use look_schedule::{LookInterval, LookSchedule};
pub(crate) use page_request::PageRequest;
pub(crate) use preview_ask::{PreviewAsk, PreviewedDocument};
pub(crate) use previewed_project::{PreviewedProject, ProjectPacks};
pub(crate) use project_store::ProjectStore;

use file_write_error::FileWriteError;
use page_html::{page_globals, page_html};
use page_route::{PageRoute, ProjectRoute, encoded_path, page_route};
use port_pair::PortPair;
use previewed_project::document_name;
use token::token;

/// The folder of the host styles, the page's looks the writer chooses from, which the frames link from their own
/// origin, as a host's stylesheets are.
const HOST_STYLES: &str = "/host-styles/";

/// The largest state file the page writes, in bytes: the renderer's cap (docs/component-state.md, decision 15), 25 MB.
const SAVE_CAP: u64 = 25 * 1024 * 1024;

/// What the pages' requests and the frames' are answered from.
struct PreviewContent {
    token: String,
    files: PreviewFiles,
    /// The projects, each at its number.
    projects: Mutex<Vec<Arc<PreviewedProject>>>,
    asks: Sender<PreviewAsk>,
    page_port: u16,
    frames_port: u16,
}

/// The preview's server, which serves until it is dropped.
pub(crate) struct Preview {
    served: Arc<PreviewContent>,
    page: Arc<Server>,
    frames: Arc<Server>,
    /// What to tell the writer of its ports, when they aren't the ones asked for.
    port_notice: Option<String>,
}

/// The value of `request`'s header `name`.
fn header_of<'r>(request: &'r Request, name: &'static str) -> Option<&'r str> {
    request
        .headers()
        .iter()
        .find(|header| header.field.equiv(name))
        .map(|header| header.value.as_str())
}

/// Whether `request` names the server on `port` as its `Host`, as a browser that opened it at `127.0.0.1` does.
fn is_own_host(request: &Request, port: u16) -> bool {
    header_of(request, "Host") == Some(format!("127.0.0.1:{port}").as_str())
}

/// Whether `request` is the browser going to a page, by a link or an address, rather than a page reading a file.
fn is_navigation(request: &Request) -> bool {
    header_of(request, "Accept").is_some_and(|accept| accept.contains("text/html"))
}

/// A header, from a name and a value both valid in one.
fn header(name: &str, value: &str) -> Option<Header> {
    Header::from_bytes(name.as_bytes(), value.as_bytes()).ok()
}

/// `response` with the header `name`, its value `value` valid in one.
fn with_header(
    response: Response<Cursor<Vec<u8>>>,
    name: &str,
    value: &str,
) -> Response<Cursor<Vec<u8>>> {
    match header(name, value) {
        Some(header) => response.with_header(header),
        None => response,
    }
}

/// A plain-text answer with `status`, saying `why`.
fn plain(status: u16, why: &str) -> Response<Cursor<Vec<u8>>> {
    typed(why.as_bytes().to_vec(), "text/plain; charset=utf-8").with_status_code(status)
}

/// `body` with its `media_type`.
fn typed(body: Vec<u8>, media_type: &str) -> Response<Cursor<Vec<u8>>> {
    with_header(Response::from_data(body), "Content-Type", media_type)
}

/// The project's file `body`, at `path`, as the page loads it. One the browser would show as a page of its own runs no
/// script there: it would have the pages' origin, and with it every project the preview shows.
fn project_file(body: Vec<u8>, path: &str) -> Response<Cursor<Vec<u8>>> {
    with_header(
        typed(body, content_type(path)),
        "Content-Security-Policy",
        "sandbox",
    )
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
    fn projects(&self) -> Vec<Arc<PreviewedProject>> {
        self.projects
            .lock()
            .unwrap_or_else(PoisonError::into_inner)
            .clone()
    }

    /// The path of the project `number` on the pages' port.
    fn project_path(&self, number: usize) -> String {
        format!("/{}/{number}/", self.token)
    }

    /// Asks the language server for the document `name` of `project`, by `ask`.
    fn ask(
        &self,
        ask: fn(PreviewedDocument) -> PreviewAsk,
        project: &PreviewedProject,
        name: &str,
    ) {
        let _ = self.asks.send(ask(PreviewedDocument {
            root: project.root().to_path_buf(),
            own: project.files.is_own(),
            path: name
                .split('/')
                .fold(project.root().to_path_buf(), |path, part| path.join(part)),
        }));
    }

    /// The page of the document `name` of `project`, asked of the language server when it had none.
    fn document(&self, project: &PreviewedProject, name: &str) -> Arc<DocumentPage> {
        let (page, new) = project.page_or_new(name);
        if new {
            self.ask(PreviewAsk::Document, project, name);
        }
        page
    }

    /// Answers `request` on the pages' port.
    fn page(self: &Arc<Self>, request: Request) {
        if !is_own_host(&request, self.page_port) {
            return drop(request.respond(plain(403, "this isn't the preview's host")));
        }
        let url = request.url().to_owned();
        let method = request.method().to_string();
        let route = match page_route(&url, &self.token) {
            PageRoute::Project(number, route) => self
                .projects()
                .get(number)
                .map(|project| (number, Arc::clone(project), route)),
            PageRoute::Asset(path) if method == "GET" => {
                return drop(request.respond(self.asset(path)));
            }
            PageRoute::Asset(_) | PageRoute::Unknown => None,
        };
        let response = match (method.as_str(), route) {
            ("GET", Some((number, project, route))) => {
                return self.project_route(request, number, &project, &route);
            }
            ("PUT", Some((_, project, ProjectRoute::File(path)))) => {
                return write(request, &project, path);
            }
            ("GET", None) => plain(404, "not the preview's"),
            _ => plain(405, "the preview answers GET, and PUT for a project file"),
        };
        drop(request.respond(response));
    }

    /// Answers `request`, a `GET` of `route` in `project`, whose number is `number`.
    fn project_route(
        self: &Arc<Self>,
        request: Request,
        number: usize,
        project: &Arc<PreviewedProject>,
        route: &ProjectRoute,
    ) {
        let missing = |path: &str| {
            let name = document_name(path).unwrap_or_else(|| path.to_owned());
            plain(404, &format!("there is no {name} in the project"))
        };
        let response = match *route {
            ProjectRoute::Events(path) => match project.document_at(path) {
                Some(name) => {
                    let page = self.document(project, &name);
                    return page.events.listen(request.into_writer());
                }
                None => missing(path),
            },
            ProjectRoute::Request(path) => {
                let given = document_name(path)
                    .and_then(|name| project.page(&name))
                    .and_then(|page| page.request());
                match given {
                    Some(json) => typed(json.into_bytes(), "application/json"),
                    None => plain(503, "the document isn't processed yet"),
                }
            }
            ProjectRoute::Registry(path) => {
                let (served, project) = (Arc::clone(self), Arc::clone(project));
                let path = path.to_owned();
                // A registry can be slow: the pages' other requests aren't held up by it.
                thread::spawn(move || {
                    let answer = served.registry(number, &project, &path);
                    drop(request.respond(answer));
                });
                return;
            }
            ProjectRoute::File(path)
                if is_navigation(&request) && document_name(path).is_some() =>
            {
                match project.document_at(path) {
                    Some(name) => {
                        self.document(project, &name);
                        self.document_page(number, project, &name)
                    }
                    None => missing(path),
                }
            }
            ProjectRoute::File(path) => match project.files.file(path) {
                Some(bytes) => project_file(bytes, path),
                None => missing(path),
            },
            ProjectRoute::Wiki { document, target } => {
                match project.wiki_address(document, target) {
                    Some(address) => with_header(
                        plain(302, ""),
                        "Location",
                        &format!("{}files/{address}", self.project_path(number)),
                    ),
                    None => plain(
                        404,
                        "no document of the project has the name the link gives",
                    ),
                }
            }
        };
        drop(request.respond(response));
    }

    /// The page's own file at `path`.
    fn asset(&self, path: &str) -> Response<Cursor<Vec<u8>>> {
        match self.files.page_file(path) {
            Some(bytes) => typed(bytes.to_vec(), content_type(path)),
            None => plain(404, "no such file in the preview"),
        }
    }

    /// The page of the document `name` of `project`, whose number is `number`.
    fn document_page(
        &self,
        number: usize,
        project: &PreviewedProject,
        name: &str,
    ) -> Response<Cursor<Vec<u8>>> {
        let Some(html) = self.files.page_file("index.html") else {
            return plain(404, "no such file in the preview");
        };
        let given = page_globals(
            &format!("http://127.0.0.1:{}/{number}", self.frames_port),
            project.files.is_own(),
            &self.project_path(number),
            &encoded_path(name),
            project.index.wiki_links().followed,
        );
        let page = page_html(
            &String::from_utf8_lossy(html),
            &format!("/{}/page/", self.token),
            &given,
        );
        typed(page.into_bytes(), content_type("index.html"))
    }

    /// The registries' proxy's answer to `path`; a 404 when the project's configuration names no registry.
    fn registry(
        &self,
        number: usize,
        project: &PreviewedProject,
        path: &str,
    ) -> Response<Cursor<Vec<u8>>> {
        let Some(proxy) = project.packs().proxy else {
            return plain(404, "the document's configuration names no registry");
        };
        let base = format!(
            "http://127.0.0.1:{}{}registry/",
            self.page_port,
            self.project_path(number)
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
        // The frames have an opaque origin: the stylesheet is theirs to load from any.
        with_header(
            typed(bytes.to_vec(), content_type(path)),
            "Access-Control-Allow-Origin",
            "*",
        )
    }

    /// Answers `request` on the frames' port: under a project's number, by the serving contract, and the host styles
    /// the frames link.
    fn frames(&self, request: Request) {
        if !is_own_host(&request, self.frames_port) {
            return drop(request.respond(plain(403, "this isn't the preview's host")));
        }
        let found = request.url().strip_prefix('/').and_then(|url| {
            let (number, _) = url.split_once('/')?;
            let project = self
                .projects()
                .get(number.parse::<usize>().ok()?)
                .cloned()?;
            Some((project, &url[number.len()..]))
        });
        let response = match found {
            None => plain(404, "not the preview's"),
            Some((_, path)) if path.starts_with(HOST_STYLES) => self.host_style(path),
            Some((project, path)) => {
                let asked = http::Request::builder()
                    .method(request.method().as_str())
                    .uri(path)
                    .body(());
                match asked {
                    Ok(asked) => sent(respond(
                        &self.files.bundle,
                        project.packs().store.as_ref(),
                        &asked,
                    )),
                    Err(_) => plain(400, "not a request the preview reads"),
                }
            }
        };
        drop(request.respond(response));
    }
}

/// Writes the body of `request`, a `PUT`, as `project`'s file at `path` (its URL's path under `files/`): a use's state
/// file the page saves (docs/component-state.md, decision 1), up to `SAVE_CAP` bytes. Only another site that knew the
/// token could ask: the pages' port takes no request without it, and another site's `PUT` can't be sent without the
/// preflight it doesn't answer.
fn write(mut request: Request, project: &PreviewedProject, path: &str) {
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
        match project.files.write(path, &body) {
            Ok(()) => Response::from_data(Vec::new()).with_status_code(204),
            Err(error @ FileWriteError::Io(_)) => plain(500, &error.to_string()),
            Err(error) => plain(403, &error.to_string()),
        }
    };
    drop(request.respond(response));
}

impl Preview {
    /// Starts the preview of `files`, showing no document yet, its pages on `port` and its frames on the next (0: ports
    /// the system chooses); what it needs of the language server goes to `asks`, and the files it served are looked at
    /// for a change when `looks` says.
    ///
    /// # Errors
    ///
    /// When no port can be had, or the system gives no randomness for the token.
    pub(crate) fn start(
        files: PreviewFiles,
        port: u16,
        asks: Sender<PreviewAsk>,
        looks: Box<dyn LookSchedule>,
    ) -> io::Result<Self> {
        let (ports, port_notice) = PortPair::from_port(port)?;
        let PortPair {
            page,
            page_port,
            frames,
            frames_port,
        } = ports;
        let served = Arc::new(PreviewContent {
            token: token().map_err(io::Error::other)?,
            files,
            projects: Mutex::default(),
            asks,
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
        thread::spawn(move || look_at_projects(&watched, looks));
        Ok(Self {
            served,
            page,
            frames,
            port_notice,
        })
    }

    /// What to tell the writer of the preview's ports, when they aren't the ones the settings ask for.
    pub(crate) fn port_notice(&self) -> Option<&str> {
        self.port_notice.as_deref()
    }

    /// The page of the document `name` (its path in the project, `/`-separated) of the project whose root `project`
    /// has, the reader's `own` or not, its packs now `packs`; and the page's address, which the browser opens.
    pub(crate) fn show(
        &self,
        index: &Arc<crate::project_index::ProjectIndex>,
        own: bool,
        packs: ProjectPacks,
        name: &str,
    ) -> (Arc<DocumentPage>, String) {
        let mut projects = self
            .served
            .projects
            .lock()
            .unwrap_or_else(PoisonError::into_inner);
        let known = projects
            .iter()
            .position(|project| project.root() == index.root() && project.files.is_own() == own);
        let number = if let Some(number) = known {
            projects[number].set_packs(packs);
            number
        } else {
            projects.push(Arc::new(PreviewedProject::new(
                Arc::clone(index),
                own,
                packs,
            )));
            projects.len() - 1
        };
        let (page, _) = projects[number].page_or_new(name);
        let address = format!(
            "http://127.0.0.1:{}{}files/{}",
            self.served.page_port,
            self.served.project_path(number),
            encoded_path(name)
        );
        (page, address)
    }

    /// Whether a page shows, or is about to, the document at `path`: the project it is shown in, when one does.
    pub(crate) fn shown(&self, path: &Path) -> Option<PreviewedDocument> {
        self.served.projects().iter().find_map(|project| {
            let name = project_files::relative_name(path, project.root())?;
            project.page(&name)?;
            Some(PreviewedDocument {
                root: project.root().to_path_buf(),
                own: project.files.is_own(),
                path: path.to_path_buf(),
            })
        })
    }
}

/// At each of `looks`, until the preview is gone or the looks end: tells the pages of the project files they were served
/// that changed, asks for the documents among them again, and lets go the documents no page shows any more.
fn look_at_projects(watched: &Weak<PreviewContent>, mut looks: Box<dyn LookSchedule>) {
    while let Some(now) = looks.next_look() {
        let Some(served) = watched.upgrade() else {
            return;
        };
        for project in served.projects() {
            let changed = project.files.changed(now);
            if !changed.is_empty() {
                for page in project.pages() {
                    page.events.files(&changed);
                }
            }
            for name in changed {
                if project.page(&name).is_some() {
                    served.ask(PreviewAsk::Changed, &project, &name);
                }
            }
            for name in project.let_go(now) {
                served.ask(PreviewAsk::Left, &project, &name);
            }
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
