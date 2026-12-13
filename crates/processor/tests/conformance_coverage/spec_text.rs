//! What the coverage reads from the spec: its numbered sections, the catalog's codes (§10.2) and its examples.

/// A numbered section, `4.1`, from its heading `### 4.1 Containers`.
pub(crate) struct Section {
    pub(crate) number: String,
    pub(crate) title: String,
}

/// An example of the spec: a fenced `md` or `yaml` block, with its section and the line its fence opens on.
pub(crate) struct Example {
    pub(crate) section: String,
    pub(crate) line: usize,
    pub(crate) text: String,
}

/// The spec's numbered sections, `4` and `4.1`, from their headings.
pub(crate) fn sections_of(spec: &str) -> Vec<Section> {
    spec.lines()
        .filter_map(|line| {
            let heading = line.trim_start_matches('#');
            let level = line.len() - heading.len();
            if !(2..=4).contains(&level) {
                return None;
            }
            let (number, title) = heading.trim_start().split_once(' ')?;
            let number = number.trim_end_matches('.');
            number
                .starts_with(|c: char| c.is_ascii_digit())
                .then(|| Section {
                    number: number.to_owned(),
                    title: title.trim().to_owned(),
                })
        })
        .collect()
}

/// The codes of the catalog (§10.2): each table row that starts with one, in order and once.
pub(crate) fn catalog_codes(spec: &str) -> Vec<String> {
    let mut codes: Vec<String> = spec
        .lines()
        .filter_map(|line| {
            let code = line.strip_prefix("| ")?.split_whitespace().next()?;
            let is_code = code.len() == 4
                && (code.starts_with('F') || code.starts_with('W'))
                && code[1..].chars().all(|c| c.is_ascii_digit());
            is_code.then(|| code.to_owned())
        })
        .collect();
    codes.sort();
    codes.dedup();
    codes
}

/// The spec's examples: its fenced blocks whose language is `md` or `yaml`, each block's text without its fences.
pub(crate) fn examples_of(spec: &str) -> Vec<Example> {
    let lines: Vec<&str> = spec.lines().collect();
    let mut examples = Vec::new();
    let mut section = String::new();
    let mut i = 0;
    while i < lines.len() {
        let line = lines[i];
        if let Some(heading) = sections_of(line).pop() {
            section = heading.number;
        }
        let fence: String = line.chars().take_while(|&c| c == '`').collect();
        if fence.len() < 3 {
            i += 1;
            continue;
        }
        let language = line[fence.len()..].split_whitespace().next().unwrap_or("");
        let end = (i + 1..lines.len())
            .find(|&j| lines[j].trim_end() == fence)
            .unwrap_or(lines.len());
        if language == "md" || language == "yaml" {
            examples.push(Example {
                section: section.clone(),
                line: i + 1,
                text: lines[i + 1..end].join("\n"),
            });
        }
        i = end + 1;
    }
    examples
}

/// A section and the section that holds it: `8.6` is in `8`.
pub(crate) fn with_parent(section: &str) -> Vec<String> {
    let mut all = vec![section.to_owned()];
    if let Some((parent, _)) = section.split_once('.') {
        all.push(parent.to_owned());
    }
    all
}

#[test]
fn the_spec_is_read_for_its_sections_codes_and_examples() {
    let spec = "## 4. Containers\n\n### 4.1 Nesting\n\n```md\n::: card\n::: /card\n```\n\n| F003 | x |\n| Code | y |\n\n```json\n{}\n```\n";
    let sections = sections_of(spec);
    let numbered: Vec<(&str, &str)> = sections
        .iter()
        .map(|section| (section.number.as_str(), section.title.as_str()))
        .collect();
    assert_eq!(numbered, [("4", "Containers"), ("4.1", "Nesting")]);
    assert_eq!(catalog_codes(spec), ["F003"]);
    let examples = examples_of(spec);
    assert_eq!(examples.len(), 1);
    assert_eq!((examples[0].section.as_str(), examples[0].line), ("4.1", 5));
    assert_eq!(examples[0].text, "::: card\n::: /card");
    assert_eq!(with_parent("8.6"), ["8.6", "8"]);
}
