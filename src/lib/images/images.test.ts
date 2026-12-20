import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { isAllowedImageUrl } from "@/lib/site-schema";

import { fetchRemoteImage, isPrivateAddress } from "./remote";
import { checkImage, MAX_IMAGE_BYTES } from "./validate";

const bytes = (...b: number[]) => new Uint8Array([...b, 0, 0, 0, 0, 0, 0, 0, 0]);

describe("checkImage", () => {
  it("recognizes jpeg, png, gif, webp by magic bytes", () => {
    expect(checkImage(bytes(0xff, 0xd8, 0xff, 0xe0))).toMatchObject({
      ok: true,
      kind: { ext: "jpg" },
    });
    expect(checkImage(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a))).toMatchObject({
      kind: { mime: "image/png" },
    });
    expect(checkImage(bytes(0x47, 0x49, 0x46, 0x38, 0x39, 0x61))).toMatchObject({
      kind: { ext: "gif" },
    });
    const webp = new Uint8Array([0x52, 0x49, 0x46, 0x46, 1, 2, 3, 4, 0x57, 0x45, 0x42, 0x50]);
    expect(checkImage(webp)).toMatchObject({ kind: { mime: "image/webp" } });
  });

  it("rejects svg, html, empty and too large files", () => {
    const svg = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"><script/></svg>');
    expect(checkImage(svg)).toEqual({ ok: false, error: "unsupportedType" });
    expect(checkImage(new TextEncoder().encode("<html>"))).toEqual({
      ok: false,
      error: "unsupportedType",
    });
    expect(checkImage(new Uint8Array())).toEqual({ ok: false, error: "empty" });
    const big = new Uint8Array(MAX_IMAGE_BYTES + 1);
    big.set([0xff, 0xd8, 0xff]);
    expect(checkImage(big)).toEqual({ ok: false, error: "tooLarge" });
  });
});

describe("isPrivateAddress", () => {
  it("blocks internal, loopback, link-local and mapped addresses", () => {
    for (const ip of [
      "127.0.0.1",
      "10.1.2.3",
      "172.16.0.1",
      "192.168.1.1",
      "169.254.169.254",
      "0.0.0.0",
      "100.64.0.1",
      "::1",
      "fd00::1",
      "fe80::1",
      "::ffff:127.0.0.1",
      "not-an-ip",
    ]) {
      expect(isPrivateAddress(ip), ip).toBe(true);
    }
  });
  it("allows public addresses", () => {
    for (const ip of ["8.8.8.8", "93.184.216.34", "172.32.0.1", "2606:4700:4700::1111"]) {
      expect(isPrivateAddress(ip), ip).toBe(false);
    }
  });
});

describe("isAllowedImageUrl", () => {
  const storage = "https://br-restless-queen-bhz23rw3.storage.c-10.eu-central-1.aws.neon.tech";
  it("allows Unsplash and the site-images bucket only", () => {
    expect(isAllowedImageUrl("https://images.unsplash.com/photo-1")).toBe(true);
    expect(isAllowedImageUrl(`${storage}/site-images/u/x/a.jpg`)).toBe(true);
    expect(isAllowedImageUrl(`${storage}/other-bucket/a.jpg`)).toBe(false);
    expect(isAllowedImageUrl("https://evil.example.com/a.jpg")).toBe(false);
    expect(isAllowedImageUrl("https://evil.aws.neon.tech/site-images/a.jpg")).toBe(false);
    expect(isAllowedImageUrl("http://images.unsplash.com/a.jpg")).toBe(false);
    expect(isAllowedImageUrl(`${storage}.evil.com/site-images/a.jpg`)).toBe(false);
  });
});

describe("fetchRemoteImage", () => {
  it("refuses non-https, odd ports and internal hosts without any request", async () => {
    expect(await fetchRemoteImage("not a url")).toEqual({ ok: false, error: "badUrl" });
    expect(await fetchRemoteImage("http://example.com/a.png")).toEqual({
      ok: false,
      error: "badUrl",
    });
    expect(await fetchRemoteImage("https://example.com:8443/a.png")).toEqual({
      ok: false,
      error: "badUrl",
    });
    expect(await fetchRemoteImage("https://user:pw@example.com/a.png")).toEqual({
      ok: false,
      error: "badUrl",
    });
    for (const url of [
      "https://127.0.0.1/a.png",
      "https://[::1]/a.png",
      "https://169.254.169.254/latest/meta-data",
      "https://localhost/a.png",
    ]) {
      expect(await fetchRemoteImage(url), url).toEqual({ ok: false, error: "blockedHost" });
    }
  });
});
