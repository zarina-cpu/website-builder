import { describe, expect, it } from "vitest";

import { buildTemplateSite } from "@/lib/templates";

import { applyLinkEdits, listLinkFields, normalizeHref } from ".";

const site = buildTemplateSite("clinic", {
  name: "Клиника",
  locales: ["ru", "en"],
  defaultLocale: "ru",
});
const sections = site.pages[0]!.sections;
const contactIndex = sections.findIndex((s) => s.type === "contact");
const footerIndex = sections.findIndex((s) => s.type === "footer");
const contactProps = ["pages", 0, "sections", contactIndex, "props"];
const heroCta = ["pages", 0, "sections", 0, "props", "primaryCta", "href"];

describe("normalizeHref", () => {
  it("turns what people type into allowed links", () => {
    expect(normalizeHref("hello@zari.uz")).toBe("mailto:hello@zari.uz");
    expect(normalizeHref("+998 90 123-45-67")).toBe("tel:+998 90 123-45-67");
    expect(normalizeHref("zari.uz/menu")).toBe("https://zari.uz/menu");
    expect(normalizeHref("http://zari.uz")).toBe("https://zari.uz");
    expect(normalizeHref("#contact")).toBe("#contact");
    expect(normalizeHref("@zari", "telegram")).toBe("https://t.me/zari");
    expect(normalizeHref("@zari", "tiktok")).toBe("https://tiktok.com/@zari");
    expect(normalizeHref("+998901234567", "whatsapp")).toBe("https://wa.me/998901234567");
  });
});

describe("listLinkFields", () => {
  it("shows email, phone and socials of a contact section even when empty", () => {
    const kinds = listLinkFields(sections[contactIndex]!, [
      "pages",
      0,
      "sections",
      contactIndex,
    ]).map((f) => f.kind);
    expect(kinds.slice(0, 3)).toEqual(["email", "phone", "socials"]);
  });

  it("finds button links and footer socials", () => {
    expect(
      listLinkFields(sections[0]!, ["pages", 0, "sections", 0]).map((f) => f.path),
    ).toContainEqual(heroCta);
    const footer = listLinkFields(sections[footerIndex]!, ["pages", 0, "sections", footerIndex]);
    expect(footer[0]?.kind).toBe("socials");
  });
});

describe("applyLinkEdits", () => {
  it("changes email and phone, and removes them when emptied", () => {
    const set = applyLinkEdits(site, [
      { path: [...contactProps, "email"], value: " hi@zari.uz " },
      { path: [...contactProps, "phone"], value: "+998 90 000 00 00" },
    ]);
    expect(set.ok).toBe(true);
    if (!set.ok) return;
    const props = set.site.pages[0]!.sections[contactIndex]!.props as Record<string, unknown>;
    expect(props.email).toBe("hi@zari.uz");
    const cleared = applyLinkEdits(set.site, [{ path: [...contactProps, "email"], value: "" }]);
    expect(cleared.ok && "email" in cleared.site.pages[0]!.sections[contactIndex]!.props).toBe(
      false,
    );
  });

  it("rejects a bad email with its path", () => {
    expect(
      applyLinkEdits(site, [{ path: [...contactProps, "email"], value: "not-an-email" }]),
    ).toEqual({ ok: false, error: "invalid", path: `${contactProps.join(".")}.email` });
  });

  it("saves socials with normalized links, skipping empty rows", () => {
    const result = applyLinkEdits(site, [
      {
        path: [...contactProps, "socials"],
        value: [
          { network: "telegram", href: "@zari" },
          { network: "instagram", href: " " },
        ],
      },
    ]);
    expect(result.ok && result.site.pages[0]!.sections[contactIndex]!.props).toMatchObject({
      socials: [{ network: "telegram", href: "https://t.me/zari" }],
    });
  });

  it("changes a button link, but never to empty", () => {
    const ok = applyLinkEdits(site, [{ path: heroCta, value: "zari.uz" }]);
    expect(
      ok.ok &&
        (ok.site.pages[0]!.sections[0]!.props as { primaryCta: { href: string } }).primaryCta.href,
    ).toBe("https://zari.uz");
    expect(applyLinkEdits(site, [{ path: heroCta, value: "" }]).ok).toBe(false);
  });

  it("refuses paths outside contacts and links", () => {
    for (const path of [
      ["pages", 0, "sections", 0, "props", "title"],
      ["pages", 0, "sections", 0, "props", "email"],
      ["theme", "colors", "primary"],
      ["pages", 0, "sections", 99, "props", "email"],
    ]) {
      expect(applyLinkEdits(site, [{ path, value: "a@b.cd" }]).ok).toBe(false);
    }
  });
});

describe("stats numbers", () => {
  const designer = buildTemplateSite("designer", {
    name: "Дизайнер",
    locales: ["ru", "en"],
    defaultLocale: "ru",
  });
  const secs = designer.pages[0]!.sections;
  const aboutIndex = secs.findIndex((s) => s.type === "about");
  const base = ["pages", 0, "sections", aboutIndex];

  it("lists and edits the numbers of the About section", () => {
    const stats = listLinkFields(secs[aboutIndex]!, base).filter((f) => f.kind === "stat");
    expect(stats.map((f) => f.value)).toContain("7");
    const path = stats[0]!.path;
    const result = applyLinkEdits(designer, [{ path, value: " 12+ " }]);
    expect(result.ok).toBe(true);
    if (result.ok) {
      const after = listLinkFields(result.site.pages[0]!.sections[aboutIndex]!, base);
      expect(after.find((f) => f.kind === "stat")?.value).toBe("12+");
    }
  });

  it("rejects an empty number", () => {
    const stat = listLinkFields(secs[aboutIndex]!, base).find((f) => f.kind === "stat")!;
    expect(applyLinkEdits(designer, [{ path: stat.path, value: "  " }]).ok).toBe(false);
  });
});
