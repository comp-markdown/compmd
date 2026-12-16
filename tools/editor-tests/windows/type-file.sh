#!/bin/sh
# Type a file in Windows a line at a time, each line ended by the Return key, as `type-file` does on Linux (README.md,
# decision 7): `sh tools/editor-tests/windows/type-file.sh tools/editor-tests/documents/notes.comp.md`. A last line
# without a newline gets no Return, so `documents/typing/` files type text with braces in the middle of a line.
set -eu
here=$(dirname "$0")
while IFS= read -r line; do
  if [ -n "$line" ]; then
    sh "$here/type.sh" "$line"
  fi
  sh "$here/keys.sh" ret
done < "$1"
if [ -n "$line" ]; then
  sh "$here/type.sh" "$line"
fi
