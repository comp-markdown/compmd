#!/bin/sh
# Does a YouTube embed play in a macOS webview when its player page is on a loopback address? (CMD-817)
# Run: sh check.sh
# Needs Apple's command line tools (xcode-select --install). It builds a small app in a temporary folder, installs
# nothing, listens on 127.0.0.1:4270 while it runs, and opens YouTube's own demo video in three windows.
set -eu

folder="$(mktemp -d)"
trap 'rm -rf "$folder"' EXIT
contents="$folder/Check.app/Contents"
mkdir -p "$contents/MacOS"

# As an app's: no exception to macOS's network rules.
cat > "$contents/Info.plist" <<'PLIST'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>CFBundleIdentifier</key><string>dev.compmd.youtube-check</string>
  <key>CFBundleName</key><string>Check</string>
  <key>CFBundleExecutable</key><string>check</string>
  <key>CFBundlePackageType</key><string>APPL</string>
</dict></plist>
PLIST

cat > "$folder/main.swift" <<'SWIFT'
import AppKit
import Network
import WebKit

struct Setup {
  let name: String
  let player: String
}

let setups = [
  Setup(name: "1. today: compmd://localhost", player: "compmd://localhost/player"),
  Setup(name: "2. fix A: http://127.0.0.1:4270", player: "http://127.0.0.1:4270/player"),
  Setup(name: "3. fix A: http://localhost:4270", player: "http://localhost:4270/player"),
]
let video = "https://www.youtube-nocookie.com/embed/M7lc1UVf-VE"
let flags = "allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-presentation"

func frame(_ source: String) -> String {
  "<iframe style=\"width:640px;height:360px;border:0\" sandbox=\"\(flags)\" allow=\"autoplay; encrypted-media; fullscreen; picture-in-picture\" referrerpolicy=\"strict-origin-when-cross-origin\" src=\"\(source)\"></iframe>"
}

let playerPage = "<!doctype html><meta charset=\"utf-8\"><title>player</title><style>body{margin:0}</style>" + frame(video)

/// The app's page, whose policy admits the frames' origin and the one loopback address, as the plugin's would.
func appPage(_ setup: Setup) -> String {
  "<!doctype html><meta charset=\"utf-8\"><meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'self'; style-src 'self' 'unsafe-inline'; frame-src compmd://localhost/ http://127.0.0.1:4270 http://localhost:4270\"><title>app</title><p style=\"font:14px system-ui\">\(setup.name)</p>" + frame(setup.player)
}

/// Serves the app's page and the player page on custom schemes, as Tauri's webview library does.
final class Scheme: NSObject, WKURLSchemeHandler {
  let setup: Setup
  init(_ setup: Setup) { self.setup = setup }
  func webView(_ webView: WKWebView, start task: any WKURLSchemeTask) {
    let url = task.request.url!
    let body = Data((url.scheme == "compmd" ? playerPage : appPage(setup)).utf8)
    let headers = ["Content-Type": "text/html; charset=utf-8", "Content-Length": String(body.count)]
    task.didReceive(HTTPURLResponse(url: url, statusCode: 200, httpVersion: "HTTP/1.1", headerFields: headers)!)
    task.didReceive(body)
    task.didFinish()
  }
  func webView(_ webView: WKWebView, stop task: any WKURLSchemeTask) {}
}

/// Prints what each frame says: the referrer it was given, a refusal by the policy, and what the player shows.
final class Report: NSObject, WKScriptMessageHandler {
  let setup: Setup
  init(_ setup: Setup) { self.setup = setup }
  func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
    print("[\(setup.name)] \(message.body)")
    fflush(stdout)
  }
}

let script = """
(() => {
  const say = (what) => window.webkit.messageHandlers.report.postMessage(location.href.slice(0, 70) + ' | ' + what);
  addEventListener('securitypolicyviolation', (event) => say('REFUSED by the policy: ' + event.blockedURI));
  say('loaded, referrer=' + JSON.stringify(document.referrer));
  if (!/youtube/.test(location.host)) return;
  const look = (when) => {
    const error = document.querySelector('.ytp-error-content, .ytp-error');
    const video = document.querySelector('video');
    say(when + ': error=' + JSON.stringify(error ? error.innerText.replace(/\\s+/g, ' ') : null) + ' player=' + Boolean(document.querySelector('.html5-video-player')));
    if (video) video.addEventListener('timeupdate', () => say('PLAYING at ' + video.currentTime.toFixed(1) + ' s'), { once: true });
  };
  setTimeout(() => look('after 8 s'), 8000);
})();
"""

/// The loopback server: the player page, and nothing else.
let parameters = NWParameters.tcp
parameters.requiredLocalEndpoint = .hostPort(host: "127.0.0.1", port: 4270)
let listener = try NWListener(using: parameters)
listener.stateUpdateHandler = { state in
  if case .failed(let error) = state {
    print("The server didn't start, so windows 2 and 3 say nothing: \(error)")
    fflush(stdout)
  }
}
listener.newConnectionHandler = { connection in
  connection.start(queue: .global())
  connection.receive(minimumIncompleteLength: 1, maximumLength: 65536) { data, _, _, _ in
    let request = String(decoding: data ?? Data(), as: UTF8.self)
    let found = request.hasPrefix("GET /player ")
    let body = found ? playerPage : ""
    let head = "HTTP/1.1 \(found ? "200 OK" : "404 Not Found")\r\nContent-Type: text/html; charset=utf-8\r\nContent-Length: \(body.utf8.count)\r\nConnection: close\r\n\r\n"
    connection.send(content: Data((head + body).utf8), completion: .contentProcessed { _ in connection.cancel() })
  }
}
listener.start(queue: .global())

let version = ProcessInfo.processInfo.operatingSystemVersionString
print("macOS \(version), WebKit \(Bundle(for: WKWebView.self).infoDictionary?["CFBundleVersion"] ?? "?")")
fflush(stdout)

final class Closing: NSObject, NSApplicationDelegate {
  func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool { true }
}

let app = NSApplication.shared
let closing = Closing()
app.delegate = closing
app.setActivationPolicy(.regular)

var windows: [NSWindow] = []
for (index, setup) in setups.enumerated() {
  let configuration = WKWebViewConfiguration()
  configuration.websiteDataStore = .nonPersistent()
  let scheme = Scheme(setup)
  configuration.setURLSchemeHandler(scheme, forURLScheme: "tauri")
  configuration.setURLSchemeHandler(scheme, forURLScheme: "compmd")
  configuration.userContentController.add(Report(setup), name: "report")
  configuration.userContentController.addUserScript(WKUserScript(source: script, injectionTime: .atDocumentEnd, forMainFrameOnly: false))
  let place = NSRect(x: 60 + index * 60, y: 380 - index * 60, width: 680, height: 440)
  let window = NSWindow(contentRect: place, styleMask: [.titled, .closable, .resizable], backing: .buffered, defer: false)
  window.isReleasedWhenClosed = false
  window.title = setup.name
  let view = WKWebView(frame: NSRect(origin: .zero, size: place.size), configuration: configuration)
  view.autoresizingMask = [.width, .height]
  window.contentView?.addSubview(view)
  window.makeKeyAndOrderFront(nil)
  view.load(URLRequest(url: URL(string: "tauri://localhost/")!))
  windows.append(window)
}
app.activate(ignoringOtherApps: true)
app.run()
SWIFT

echo "Building..."
swiftc -swift-version 5 -o "$contents/MacOS/check" "$folder/main.swift"
echo "Wait 10 seconds, press play in each window, then close all three."
"$contents/MacOS/check"
