import { describe, expect, it } from "vitest";
import { isNetworkEntry, matchesNetworkEntry } from "./network-entry.ts";

const at = (address: string) => new URL(address);

describe("a network entry", () => {
  it("is an origin, a host's subdomains or https:, and nothing a policy would read as more", () => {
    for (const entry of ["https://tiles.example.com", "https://tiles.example.com:8443", "wss://live.example.com", "http://localhost:5173", "http://[::1]:5173", "https://*.example.com", "https:"]) {
      expect(isNetworkEntry(entry), entry).toBe(true);
    }
    for (const entry of ["*", "https://*", "https://*.*.example.com", "https://tiles*.example.com", "http:", "data:", "https://a.example.com/x", "https://a.example.com https://b.example.com", "https://a.example.com; script-src *", "'self'", "https://me@a.example.com"]) {
      expect(isNetworkEntry(entry), entry).toBe(false);
    }
  });

  it("matches an origin's own scheme, host and port only", () => {
    expect(matchesNetworkEntry("https://tiles.example.com", at("https://tiles.example.com/a?b"))).toBe(true);
    expect(matchesNetworkEntry("https://tiles.example.com", at("https://tiles.example.com.evil.net/"))).toBe(false);
    expect(matchesNetworkEntry("https://tiles.example.com", at("http://tiles.example.com/"))).toBe(false);
    expect(matchesNetworkEntry("https://tiles.example.com", at("https://tiles.example.com:8443/"))).toBe(false);
  });

  it("matches a subdomain of a wildcard's host, never the host itself or a lookalike", () => {
    expect(matchesNetworkEntry("https://*.example.com", at("https://tiles.example.com/"))).toBe(true);
    expect(matchesNetworkEntry("https://*.example.com", at("https://a.b.example.com/"))).toBe(true);
    expect(matchesNetworkEntry("https://*.example.com", at("https://example.com/"))).toBe(false);
    expect(matchesNetworkEntry("https://*.example.com", at("https://evilexample.com/"))).toBe(false);
    expect(matchesNetworkEntry("https://*.example.com", at("https://example.com.evil.net/"))).toBe(false);
    expect(matchesNetworkEntry("https://*.example.com", at("https://evil.net/?.example.com"))).toBe(false);
    expect(matchesNetworkEntry("https://*.example.com", at("http://tiles.example.com/"))).toBe(false);
    expect(matchesNetworkEntry("https://*.example.com", at("https://tiles.example.com:8443/"))).toBe(false);
    expect(matchesNetworkEntry("https://*.example.com:8443", at("https://tiles.example.com:8443/"))).toBe(true);
  });

  it("matches every https: origin for https:, and nothing else", () => {
    expect(matchesNetworkEntry("https:", at("https://blog.example/post/"))).toBe(true);
    expect(matchesNetworkEntry("https:", at("http://blog.example/post/"))).toBe(false);
  });

  it("matches nothing for an entry a policy would read as more", () => {
    expect(matchesNetworkEntry("*", at("https://tiles.example.com/"))).toBe(false);
    expect(matchesNetworkEntry("https://tiles*.example.com", at("https://tiles1.example.com/"))).toBe(false);
  });
});
