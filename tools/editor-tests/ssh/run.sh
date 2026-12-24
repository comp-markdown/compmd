#!/bin/sh
# The preview over SSH, between two containers, as the Neovim plugin's README sets it up: Neovim on `remote`, reached
# from `laptop`, whose browser shows the page through the two forwarded ports. This checkout's plugin and
# target/debug/compmd-lsp (`cargo make neovim-build`) are the ones tested. From the repository's root:
# `sh tools/editor-tests/ssh/run.sh <report folder>`, which gets the screenshots; the Neovim image is built first
# (`build.sh neovim`). Both containers together are capped at 4 CPUs and 8 GB.
set -eu
here=$(realpath "$(dirname "$0")")
root=$(realpath "$here/../../..")
mkdir -p "$1"
report=$(realpath "$1")
remote=compmd-ssh-remote
laptop=compmd-ssh-laptop

stop() {
  docker stop --time 1 "$laptop" "$remote" >/dev/null 2>&1 || true
  docker network rm compmd-ssh >/dev/null 2>&1 || true
}
fail() {
  echo "FAIL $1"
  docker exec "$laptop" tmux capture-pane -p -t t || true
  exit 1
}
# Until the command given holds, for 30 seconds: `eventually <what> <command…>`.
eventually() {
  what=$1
  shift
  tries=0
  until "$@" >/dev/null 2>&1; do
    tries=$((tries + 1))
    test "$tries" -lt 150 || fail "$what"
    sleep 0.2
  done
  echo "ok   $what"
}
on_laptop() { docker exec "$laptop" "$@"; }
screen() { on_laptop tmux capture-pane -p -J -t "$1"; }
shows() { screen "$1" | grep -q "$2"; }
keys() { on_laptop tmux send-keys -t "$@"; }
address() { screen "$1" | grep -o 'http://127\.0\.0\.1:[^ ]*' | head -n 1; }

docker build --cpu-quota 400000 --memory 8g --tag compmd-editor-test-ssh "$here"
trap stop EXIT
docker network create compmd-ssh >/dev/null
docker run --detach --rm --init --name "$laptop" --network compmd-ssh --cpus 3 --memory 5g --shm-size 1g \
  --volume "$report:/report" --volume "$here/config:/config:ro" compmd-editor-test-ssh >/dev/null
docker run --detach --rm --init --name "$remote" --network compmd-ssh --cpus 1 --memory 3g --user root \
  --volume "$root/editors/neovim:/plugin:ro" --volume "$here/init.lua:/home/writer/.config/nvim/init.lua:ro" \
  --volume "$root/target/debug/compmd-lsp:/usr/local/bin/compmd-lsp:ro" \
  --volume "$here/../documents:/documents:ro" --entrypoint /usr/sbin/sshd compmd-editor-test-ssh -D >/dev/null

eventually 'the laptop has a display' on_laptop xdpyinfo
on_laptop sh -c 'mkdir -m 700 ~/.ssh && cp /config ~/.ssh/config && ssh-keygen -q -t ed25519 -N "" -f ~/.ssh/id_ed25519'
key=$(on_laptop sh -c 'cat ~/.ssh/id_ed25519.pub')
docker exec --user writer "$remote" sh -c "mkdir -m 700 ~/.ssh && echo '$key' > ~/.ssh/authorized_keys && cp /documents/notes.comp.md /documents/notes.md ~/notes/"

on_laptop sh -c 'xterm -fa Monospace -fs 11 -geometry 200x50+0+0 -e tmux new-session -s t ssh my-server >/dev/null 2>&1 &'
eventually 'the laptop is on the remote over SSH' shows t 'writer@'
keys t 'nvim ~/notes/notes.comp.md' Enter
eventually 'compmd-lsp runs on the remote' docker exec "$remote" pgrep compmd-lsp
sleep 2
keys t ':LspCompmdPreview' Enter
eventually 'Neovim shows the address, on the port of the settings' shows t 'The preview is at http://127.0.0.1:8437/'
if docker exec "$remote" pgrep chromium >/dev/null; then fail 'no browser is started on the remote'; fi
echo 'ok   no browser is started on the remote'
on_laptop shot 01-neovim-shows-the-address
url=$(address t)
on_laptop browser "$url"
eventually "the laptop's browser is open" on_laptop xdotool search --onlyvisible --class chromium
sleep 4
on_laptop side-by-side xterm
sleep 1
on_laptop shot 02-the-page-in-the-laptops-browser
on_laptop curl --silent --fail --output /dev/null http://127.0.0.1:8438/0/host-styles/github.css || fail 'the frames answer on the next port'
echo 'ok   the frames answer on the next port'
# From outside, only the loopback address: the remote's own address on the network answers on neither port.
for port in 8437 8438; do
  if on_laptop curl --silent --max-time 3 --output /dev/null "http://$remote:$port/"; then fail "port $port is closed to the network"; fi
  echo "ok   port $port is closed to the network"
done

# A second Neovim, in an SSH session of its own: its ports are taken.
on_laptop tmux new-window -t t -n second ssh my-server
eventually 'a second session is on the remote' shows t:second 'writer@'
keys t:second 'nvim ~/notes/notes.md' Enter
sleep 3
keys t:second ':LspCompmdPreview' Enter
eventually 'the second Neovim says its port is taken' shows t:second "The preview can't use port 8437"
sleep 1
on_laptop shot 03-a-second-neovim
second=$(address t:second)
case $second in
  http://127.0.0.1:8437/*) fail 'the second preview is on ports of its own' ;;
  http://127.0.0.1:*) echo "ok   the second preview is on ports of its own" ;;
  *) fail 'the second Neovim shows its address' ;;
esac
echo 'all hold'
