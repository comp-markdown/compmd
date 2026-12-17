#!/bin/sh
# Type a file in Windows a line at a time, each line ended by the Return key, as `type-file` does on Linux (README.md,
# decision 7): `sh tools/editor-tests/windows/type-file.sh tools/editor-tests/documents/notes.comp.md`. A last line
# without a newline gets no Return, so `documents/typing/` files type text with braces in the middle of a line. The
# rest of the arguments, if any, are keys pressed after each Return, in keys.sh's names: Helix indents a new line as the
# one before it, and `home ctrl-k` takes that indentation away.
set -eu
here=$(dirname "$0")
file=$1
shift
while IFS= read -r line; do
  if [ -n "$line" ]; then
    sh "$here/type.sh" "$line"
  fi
  sh "$here/keys.sh" ret "$@"
done < "$file"
if [ -n "$line" ]; then
  sh "$here/type.sh" "$line"
fi
