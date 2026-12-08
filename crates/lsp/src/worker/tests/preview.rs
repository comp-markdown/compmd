//! The preview asked of a worker in a build without its page.

use super::*;

#[test]
fn a_preview_asked_of_a_build_without_its_page_is_an_error_saying_so() {
    let root = project();
    let (jobs, posted) = worker(&root, "# Notes\n");
    jobs.send(Job::Preview { id: 7.into() }).expect("sent");
    let response = loop {
        if let Output::Response(response) = posted.recv().expect("posted") {
            break response;
        }
    };
    let error = response.error.expect("an error");
    assert_eq!(
        (error.code, error.message.as_str()),
        (
            lsp_server::ErrorCode::RequestFailed as i32,
            "this build of compmd-lsp has no preview: its page wasn't built"
        )
    );
    jobs.send(Job::Close).expect("sent");
}
