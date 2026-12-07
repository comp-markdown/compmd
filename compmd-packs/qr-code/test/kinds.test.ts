// Each kind's component as a host gets it: the pack's files processed with a document that uses it. Each is a `compmd`
// definition over `qr-code`, so its expanded tree holds one `qr-code` use whose `value` is the text a phone reads: the
// form each kind needs, with what needs escaping escaped, and `readable`, what `caption=value` shows.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { initSync, process as processDocument, type Request } from "@compmd/processor";
import { beforeAll, describe, expect, it } from "vitest";

const ROOT = join(import.meta.dirname, "..");
const read = (file: string) => readFileSync(join(ROOT, file), "utf8");

interface Node {
  type: string;
  name?: string;
  params?: { key: string; value: unknown }[];
  children?: Node[];
}

beforeAll(() => {
  initSync({ module: readFileSync(new URL(import.meta.resolve("@compmd/processor/compmd_wasm_bg.wasm"))) });
});

/** The `qr-code` use that `use`, of one of the pack's components, expands to: its params by name. */
function codeOf(use: string, names = use.slice(3, use.indexOf("["))): Record<string, unknown> {
  const manifest = JSON.parse(read("package.json")) as { version: string };
  const text = `---\nmd:\n  import:\n    - from: "@comp-markdown/qr-code@0"\n      names: [${names}]\n---\n\n${use}\n`;
  const request: Request = {
    path: "poster.comp.md",
    files: { "poster.comp.md": text },
    packs: { "@comp-markdown/qr-code": [{ version: manifest.version, files: { "package.json": read("package.json"), "index.comp.md": read("index.comp.md"), "dist/qr-code.js": read("dist/qr-code.js") } }] },
    now: "2026-12-05T12:00:00Z",
  };
  const { expanded, diagnostics } = processDocument(request);
  expect(diagnostics).toEqual([]);
  const find = (nodes: Node[] = []): Node | undefined => {
    for (const node of nodes) {
      if (node.name === "qr-code") return node;
      const inside = find(node.children);
      if (inside) return inside;
    }
    return undefined;
  };
  const code = find(expanded.children);
  return Object.fromEntries((code?.params ?? []).map(({ key, value }) => [key, value]));
}

describe("a code for each kind", () => {
  it("joins a Wi-Fi network, its name and password escaped", () => {
    const code = codeOf(':: qr-wifi[Wi-Fi: Harbour; Guests] {network="Harbour; Guests" password=("a:b,c\\"d\\\\e") caption=value}');
    expect(code.value).toBe('WIFI:T:WPA;S:Harbour\\; Guests;P:a\\:b\\,c\\"d\\\\e;;');
    expect(code.readable).toBe('Network: Harbour; Guests · Password: a:b,c"d\\e');
    expect(code.caption).toBe("value");
    expect(codeOf(':: qr-wifi[The café] {network="Café" security=none hidden}').value).toBe("WIFI:T:nopass;S:Café;H:true;;");
  });

  it("saves a contact as vCard 3.0, with only the fields given", () => {
    const code = codeOf(':: qr-contact[Harbour Rowing Club] {name="Harbour Rowing Club" phone="+44 1632 960123" email="crew@example.org" address="1 Quay Road, Poole"}');
    expect(code.value).toBe(
      "BEGIN:VCARD\nVERSION:3.0\nN:Harbour Rowing Club;;;;\nFN:Harbour Rowing Club\nTEL:+44 1632 960123\nEMAIL:crew@example.org\nADR:;;1 Quay Road\\, Poole;;;;\nEND:VCARD",
    );
    expect(code.readable).toBe("Harbour Rowing Club · +44 1632 960123 · crew@example.org");
  });

  it("calls a number, and starts a message, without the spaces", () => {
    expect(codeOf(':: qr-phone[The ferry office] {number="+44 1632 960456"}').value).toBe("tel:+441632960456");
    expect(codeOf(':: qr-sms[Text JOIN] {number="60 123" message="JOIN"}').value).toBe("SMSTO:60123:JOIN");
    expect(codeOf(':: qr-sms[Text us] {number="60123"}').value).toBe("SMSTO:60123:");
  });

  it("starts an e-mail, its subject and text percent-encoded", () => {
    const code = codeOf(':: qr-email[Write to the club] {to="crew@example.org" subject="Rowing & sailing? #2" body=("Hello,\\nI\'d like to join: Zoë")}');
    expect(code.value).toBe("mailto:crew@example.org?subject=Rowing%20%26%20sailing%3F%20%232&body=Hello%2C%0AI'd%20like%20to%20join%3A%20Zo%C3%AB");
    expect(code.readable).toBe("crew@example.org · Rowing & sailing? #2");
    expect(codeOf(':: qr-email[Write to us] {to="crew@example.org"}').value).toBe("mailto:crew@example.org");
    expect(codeOf(':: qr-email[Write to us] {to="crew@example.org" body="Hi"}').value).toBe("mailto:crew@example.org?body=Hi");
  });

  it("adds an event, timed or of whole days, its text escaped", () => {
    const timed = codeOf(':: qr-event[The regatta] {title="The regatta, day one" start="2027-06-14T10:00" end="2027-06-14T16:00" location="North quay"}');
    expect(timed.value).toBe("BEGIN:VEVENT\nSUMMARY:The regatta\\, day one\nDTSTART:20270614T100000\nDTEND:20270614T160000\nLOCATION:North quay\nEND:VEVENT");
    expect(timed.readable).toBe("The regatta, day one · 2027-06-14 10:00 to 2027-06-14 16:00 · North quay");
    expect(codeOf(':: qr-event[The fair] {title="The fair" start="2027-07-01"}').value).toBe("BEGIN:VEVENT\nSUMMARY:The fair\nDTSTART;VALUE=DATE:20270701\nEND:VEVENT");
  });

  it("opens a place", () => {
    expect(codeOf(":: qr-place[The north quay] {latitude=50.7184 longitude=-1.8724}").value).toBe("geo:50.7184,-1.8724");
  });

  it("passes the size, level and fallback on to the code", () => {
    const code = codeOf(':: qr-phone[Call us] {number="1" level=H}');
    expect(code.level).toBe("H");
    expect(code.width).toBe("100%");
  });
});
