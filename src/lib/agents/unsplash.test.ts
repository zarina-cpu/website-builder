import { describe, expect, it, vi } from "vitest";

import { collectPhotoCredits } from "@/components/site-sections/photo-credits";
import { siteSchema } from "@/lib/site-schema";
import { coffeeShopSite } from "@/lib/site-schema/examples/coffee-shop";

import { createUnsplashResolver } from "./unsplash";

const photo = (id: string, name = "Anna Lee") => ({
  id,
  urls: { raw: `https://images.unsplash.com/photo-${id}?ixid=abc` },
  user: { name, links: { html: `https://unsplash.com/@${id}` } },
  links: { download_location: `https://api.unsplash.com/photos/${id}/download` },
});

function mockFetch(results: ReturnType<typeof photo>[][]) {
  let call = 0;
  return vi.fn(async (url: string | URL | Request) => {
    if (String(url).includes("/download")) return new Response("{}");
    return Response.json({ results: results[Math.min(call++, results.length - 1)] });
  }) as unknown as typeof fetch & ReturnType<typeof vi.fn>;
}

const alt = { ru: "Кофе", en: "Coffee" };

describe("createUnsplashResolver", () => {
  it("returns a hotlinked image with author credit and tracks the download", async () => {
    const fetchImpl = mockFetch([[photo("1")]]);
    const resolve = createUnsplashResolver("key", fetchImpl);

    const image = await resolve({ query: "latte art", alt, style: "warm light" });

    expect(image?.url).toMatch(/^https:\/\/images\.unsplash\.com\/photo-1\?/);
    expect(image?.url).toContain("w=1600");
    expect(image?.credit).toEqual({
      name: "Anna Lee",
      url: "https://unsplash.com/@1?utm_source=ai_website_builder&utm_medium=referral",
    });
    const [searchUrl, init] = fetchImpl.mock.calls[0]!;
    expect(String(searchUrl)).toContain("query=latte+art+warm+light");
    expect((init as RequestInit).headers).toMatchObject({ Authorization: "Client-ID key" });
    expect(fetchImpl.mock.calls.some(([u]) => String(u).endsWith("/photos/1/download"))).toBe(true);
  });

  it("does not repeat a photo and does not search the same request twice", async () => {
    const fetchImpl = mockFetch([[photo("1"), photo("2")]]);
    const resolve = createUnsplashResolver("key", fetchImpl);

    const a = await resolve({ query: "cafe", alt, style: "" });
    const b = await resolve({ query: "cafe", alt: { ru: "Зал", en: "Hall" }, style: "" });
    const again = await resolve({ query: "cafe", alt, style: "" });

    expect(a?.url).toContain("photo-1");
    expect(b?.url).toContain("photo-2");
    expect(again).toEqual(a);
    const searches = fetchImpl.mock.calls.filter(([u]) => String(u).includes("/search/"));
    expect(searches).toHaveLength(1);
  });

  it("retries without the style when nothing is found", async () => {
    const fetchImpl = mockFetch([[], [photo("3")]]);
    const resolve = createUnsplashResolver("key", fetchImpl);
    const image = await resolve({ query: "plov", alt, style: "moody film" });
    expect(image?.url).toContain("photo-3");
  });

  it("returns null when Unsplash fails (limit, network)", async () => {
    const fetchImpl = vi.fn(async () => new Response("Rate Limit Exceeded", { status: 403 }));
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const resolve = createUnsplashResolver("key", fetchImpl as unknown as typeof fetch);
    await expect(resolve({ query: "x", alt, style: "" })).resolves.toBeNull();
    warn.mockRestore();
  });
});

describe("photo credits", () => {
  it("rejects credit links outside unsplash.com", () => {
    const site = structuredClone(coffeeShopSite) as unknown as {
      pages: { sections: { type: string; props: { image?: Record<string, unknown> } }[] }[];
    };
    const hero = site.pages[0]!.sections.find((s) => s.type === "hero")!;
    hero.props.image = { ...hero.props.image, credit: { name: "X", url: "https://evil.com/x" } };
    expect(siteSchema.safeParse(site).success).toBe(false);
  });

  it("collects each author once", () => {
    const credit = { name: "Anna", url: "https://unsplash.com/@anna" };
    const image = { url: "https://images.unsplash.com/photo-1", alt, credit };
    const sections = [
      { props: { image } },
      { props: { images: [image, { ...image, url: "https://images.unsplash.com/photo-2" }] } },
    ] as unknown as Parameters<typeof collectPhotoCredits>[0];
    expect(collectPhotoCredits(sections)).toEqual([credit]);
  });
});
