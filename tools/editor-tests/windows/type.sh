#!/bin/sh
# Type text in Windows, each character as its key on a US keyboard (start.sh's KEYBOARD), as `xdotool type` does on
# Linux (README.md, decision 7): `sh tools/editor-tests/windows/type.sh 'code --version'`. One line at a time: Return
# is `sh keys.sh ret`.
set -eu
here=$(dirname "$0")

key() {
  case $1 in
    [a-z0-9]) echo "$1" ;;
    [A-Z]) echo "shift-$(printf '%s' "$1" | tr 'A-Z' 'a-z')" ;;
    ' ') echo spc ;;
    "$(printf '\t')") echo tab ;;
    -) echo minus ;; _) echo shift-minus ;;
    =) echo equal ;; +) echo shift-equal ;;
    '[') echo bracket_left ;; '{') echo shift-bracket_left ;;
    ']') echo bracket_right ;; '}') echo shift-bracket_right ;;
    '\') echo backslash ;; '|') echo shift-backslash ;;
    ';') echo semicolon ;; :) echo shift-semicolon ;;
    "'") echo apostrophe ;; '"') echo shift-apostrophe ;;
    '`') echo grave_accent ;; '~') echo shift-grave_accent ;;
    ,) echo comma ;; '<') echo shift-comma ;;
    .) echo dot ;; '>') echo shift-dot ;;
    /) echo slash ;; '?') echo shift-slash ;;
    '!') echo shift-1 ;; @) echo shift-2 ;; '#') echo shift-3 ;; '$') echo shift-4 ;; %) echo shift-5 ;;
    ^) echo shift-6 ;; '&') echo shift-7 ;; '*') echo shift-8 ;; '(') echo shift-9 ;; ')') echo shift-0 ;;
    *) echo "type.sh: no key for '$1' on a US keyboard" >&2; exit 1 ;;
  esac
}

text=$1
set --
while [ -n "$text" ]; do
  rest=${text#?}
  char=${text%"$rest"}
  text=$rest
  set -- "$@" "$(key "$char")"
done
sh "$here/keys.sh" "$@"
