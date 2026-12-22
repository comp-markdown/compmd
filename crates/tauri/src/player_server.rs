//! The player page on a loopback address (docs/embeds-under-the-host-policy.md, *What was built for it*): from a custom
//! scheme, `WebKit` sends a provider's page no referrer, and `YouTube` refuses a player without one. Any program on the machine can read what is served here, so it is only CompMD's own public files: the player page and
//! the frames' scripts, which it loads.

use std::io::{self, BufRead, BufReader, Read, Write};
use std::net::{Ipv4Addr, TcpListener, TcpStream};
use std::path::Path;
use std::sync::Arc;
use std::thread;
use std::time::Duration;

use compmd_host::{Bundle, NoStore, Refusal, refused, respond};
use tauri::http::{Request, Response};

/// How long a connection may take to send its request, or to take the answer.
const TIMEOUT: Duration = Duration::from_secs(10);

/// The most of a request that is read, its headers included.
const MAX_REQUEST: u64 = 16 * 1024;

/// Serves `bundle`'s player page on `port` of the loopback address while the app runs, and gives its origin,
/// `http://127.0.0.1:4270`.
///
/// # Errors
///
/// When the port can't be had, such as when another program has it.
pub fn serve(bundle: Arc<Bundle>, port: u16) -> io::Result<String> {
    let listener = TcpListener::bind((Ipv4Addr::LOCALHOST, port))?;
    let host = listener.local_addr()?.to_string();
    let origin = format!("http://{host}");
    thread::spawn(move || {
        for stream in listener.incoming().flatten() {
            let (bundle, host) = (Arc::clone(&bundle), host.clone());
            // A thread each: a browser opens connections it sends nothing on, which would hold up the others.
            thread::spawn(move || answer(stream, &bundle, &host));
        }
    });
    Ok(origin)
}

/// Answers the one request on `stream`, then closes it.
fn answer(mut stream: TcpStream, bundle: &Bundle, host: &str) -> io::Result<()> {
    stream.set_read_timeout(Some(TIMEOUT))?;
    stream.set_write_timeout(Some(TIMEOUT))?;
    let response = match request_on(&stream, host)? {
        Some(request) if is_players(request.uri().path()) => respond(bundle, &NoStore, &request),
        _ => refused(Refusal::NOT_SERVED),
    };
    write_response(&mut stream, &response)
}

/// The request on `stream`, without its headers; none when it isn't one, or isn't for `host`: a site whose name was
/// pointed at this machine isn't answered.
fn request_on(stream: &TcpStream, host: &str) -> io::Result<Option<Request<()>>> {
    let mut lines = BufReader::new(stream.take(MAX_REQUEST)).lines();
    let first = lines.next().transpose()?.unwrap_or_default();
    let mut is_for_host = false;
    for line in lines {
        let line = line?;
        if line.is_empty() {
            break;
        }
        is_for_host |= line
            .split_once(':')
            .is_some_and(|(name, value)| name.eq_ignore_ascii_case("host") && value.trim() == host);
    }
    let mut words = first.split(' ');
    let (method, path) = (
        words.next().unwrap_or_default(),
        words.next().unwrap_or_default(),
    );
    let request = Request::builder().method(method).uri(path).body(());
    Ok(request.ok().filter(|_| is_for_host))
}

/// Whether `path` is the player page's or a script of the frames' build.
fn is_players(path: &str) -> bool {
    path.strip_prefix("/frames/")
        .and_then(|rest| rest.split_once('/'))
        .is_some_and(|(_hash, file)| {
            file == "player.html" || Path::new(file).extension().is_some_and(|kind| kind == "js")
        })
}

/// Writes `response`, as HTTP/1.1.
fn write_response(stream: &mut TcpStream, response: &Response<Vec<u8>>) -> io::Result<()> {
    let mut bytes = format!("HTTP/1.1 {}\r\n", response.status()).into_bytes();
    for (name, value) in response.headers() {
        bytes.extend(name.as_str().as_bytes());
        bytes.extend(b": ");
        bytes.extend(value.as_bytes());
        bytes.extend(b"\r\n");
    }
    let length = response.body().len();
    bytes.extend(format!("content-length: {length}\r\nconnection: close\r\n\r\n").as_bytes());
    bytes.extend(response.body());
    stream.write_all(&bytes)
}

#[cfg(test)]
mod tests;
