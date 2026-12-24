//! The preview's two servers, the pages' and the frames', each on a port of `127.0.0.1` ([the language server],
//! decision 13): the port the setting `compmd.preview.port` names and the one after it, so both can be forwarded over
//! SSH before the preview starts, or two the system chooses.
//!
//! [the language server]: https://github.com/comp-markdown/compmd/blob/main/docs/language-server.md

use std::io;

use tiny_http::Server;

/// The pages' server and the frames', listening, each with its port.
pub(super) struct PortPair {
    pub(super) page: Server,
    pub(super) page_port: u16,
    pub(super) frames: Server,
    pub(super) frames_port: u16,
}

/// A server on `127.0.0.1`, on `port`, or on one the system chooses for 0, and its port.
fn listening(port: u16) -> io::Result<(Server, u16)> {
    let server = Server::http(("127.0.0.1", port)).map_err(io::Error::other)?;
    let port = server
        .server_addr()
        .to_ip()
        .map(|address| address.port())
        .ok_or_else(|| io::Error::other("the preview's server has no port"))?;
    Ok((server, port))
}

impl PortPair {
    fn on(page: u16, frames: u16) -> io::Result<Self> {
        let (page, page_port) = listening(page)?;
        let (frames, frames_port) = listening(frames)?;
        Ok(Self {
            page,
            page_port,
            frames,
            frames_port,
        })
    }

    /// The pages on `port` and the frames on the next one; both on ports the system chooses when `port` is 0, or when
    /// either can't be had, with what to tell the writer then.
    ///
    /// # Errors
    ///
    /// When the system has no port to give.
    pub(super) fn from_port(port: u16) -> io::Result<(Self, Option<String>)> {
        if port == 0 {
            return Ok((Self::on(0, 0)?, None));
        }
        let asked = match port.checked_add(1) {
            Some(next) => Self::on(port, next),
            None => Err(io::Error::other("there is no port after it for the frames")),
        };
        match asked {
            Ok(pair) => Ok((pair, None)),
            Err(error) => {
                let pair = Self::on(0, 0)?;
                let notice = format!(
                    "The preview can't use port {port} and the next one (compmd.preview.port): {error}. It is on ports {} and {} instead.",
                    pair.page_port, pair.frames_port
                );
                Ok((pair, Some(notice)))
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use std::net::TcpListener;

    use super::*;

    /// A port that was free, with the next one, a moment ago. The standard library's listeners look for it: they close
    /// when dropped, where a `Server`'s thread closes its own a moment later.
    fn free_port() -> u16 {
        loop {
            let held = TcpListener::bind(("127.0.0.1", 0)).expect("a port");
            let port = held.local_addr().expect("its address").port();
            if port < u16::MAX && TcpListener::bind(("127.0.0.1", port + 1)).is_ok() {
                return port;
            }
        }
    }

    #[test]
    fn the_pages_are_on_the_port_asked_for_and_the_frames_on_the_next() {
        // Another program may take a port between finding it free and asking for it.
        let port = (0..20)
            .find_map(|_| {
                let port = free_port();
                let (pair, notice) = PortPair::from_port(port).expect("listening");
                notice.is_none().then_some((port, pair))
            })
            .map(|(port, pair)| {
                assert_eq!((pair.page_port, pair.frames_port), (port, port + 1));
                port
            });
        assert!(port.is_some());
    }

    #[test]
    fn a_port_taken_gives_two_others_and_says_so() {
        let (_held, taken) = listening(0).expect("a port");
        for asked in [taken, taken - 1] {
            let (pair, notice) = PortPair::from_port(asked).expect("listening");
            assert!(![pair.page_port, pair.frames_port].contains(&taken));
            let notice = notice.expect("told");
            assert!(
                notice.contains(&format!("port {asked} "))
                    && notice.contains(&format!("{} and {}", pair.page_port, pair.frames_port)),
                "{notice}"
            );
        }
    }

    #[test]
    fn the_last_port_has_none_after_it() {
        let (_, notice) = PortPair::from_port(u16::MAX).expect("listening");
        assert!(notice.is_some_and(|notice| notice.contains("no port after it")));
    }

    #[test]
    fn no_port_asked_for_is_two_the_system_chooses() {
        let (pair, notice) = PortPair::from_port(0).expect("listening");
        assert!(pair.page_port != 0 && pair.frames_port != 0);
        assert_eq!(notice, None);
    }
}
