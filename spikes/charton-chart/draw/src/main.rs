//! `charton-draw <spec.json> <width> <height>`: the spec's SVG on stdout, as the pack's module draws it.

fn main() {
    let args: Vec<String> = std::env::args().collect();
    let [_, path, width, height] = args.as_slice() else {
        eprintln!("usage: charton-draw <spec.json> <width> <height>");
        std::process::exit(2);
    };
    let spec = std::fs::read_to_string(path).unwrap_or_else(|error| panic!("{path}: {error}"));
    let size = |side: &str| side.parse::<u32>().unwrap_or_else(|error| panic!("{side}: {error}"));
    match charton_draw::svg_of(&spec, size(width), size(height)) {
        Ok(svg) => println!("{svg}"),
        Err(problem) => {
            eprintln!("{problem}");
            std::process::exit(1);
        }
    }
}
