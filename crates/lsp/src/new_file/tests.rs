use serde_json::{Value, json};

use super::write_new_file;

#[test]
fn a_new_file_is_written_and_one_that_is_there_is_left_alone() {
    let folder = std::env::temp_dir().join(format!("compmd-lsp-new-file-{}", std::process::id()));
    let _ = std::fs::remove_dir_all(&folder);
    std::fs::create_dir_all(&folder).expect("a folder");
    let path = folder.join("card.comp.md");
    let uri = url::Url::from_file_path(&path).expect("a URI").to_string();
    let arguments = [Value::String(uri), json!("# Card\n")];
    assert_eq!(write_new_file(&arguments), Ok(path.clone()));
    assert_eq!(std::fs::read_to_string(&path).expect("written"), "# Card\n");
    let again = write_new_file(&[arguments[0].clone(), json!("other")]).expect_err("there");
    assert!(again.contains("can't be written"), "{again}");
    assert_eq!(std::fs::read_to_string(&path).expect("kept"), "# Card\n");
    assert_eq!(
        write_new_file(&[json!("https://example.com/x"), json!("")]),
        Err("https://example.com/x isn't a file".to_owned())
    );
    assert_eq!(
        write_new_file(&[json!(1)]),
        Err("it takes a file's URI and its text".to_owned())
    );
}
