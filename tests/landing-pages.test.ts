import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { allLandingHtml, landingHtml } from "../src/lib/landing-html";
import { landingJsonLd, landingPagesContent } from "../src/lib/landing-pages";
import { HOME_FRAMES, LANDING_PATHS, NOT_OFFERED, landingPages, pageForPath, spaShellPages } from "../src/lib/seo";

function jsonLd(html: string): { "@graph": Array<Record<string, unknown>> } {
  const match = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  if (!match) throw new Error("sin JSON-LD");
  return JSON.parse(match[1]) as { "@graph": Array<Record<string, unknown>> };
}

describe("landing pages", () => {
  it("keeps four unique crawlable pages out of the SPA shells", () => {
    expect(landingPagesContent.map((page) => page.path)).toEqual([...LANDING_PATHS]);
    expect(new Set(landingPages().map((page) => page.title)).size).toBe(4);
    expect(new Set(landingPages().map((page) => page.description)).size).toBe(4);
    expect(new Set(landingPages().map((page) => page.canonical)).size).toBe(4);
    for (const path of LANDING_PATHS) {
      expect(spaShellPages().some((page) => page.path === path)).toBe(false);
    }
  });

  it("publishes each landing page as committed static html", () => {
    for (const page of landingPagesContent) {
      const html = landingHtml(page);
      const file = `public/${page.path.slice(1)}.html`;
      expect(readFileSync(file, "utf8")).toBe(html);
      const seo = pageForPath(page.path);
      if (!seo) throw new Error(page.path);
      expect(html).toContain(`<title data-mifotito="title">${seo.title}</title>`);
      expect(html).toContain(`name="description" content="${seo.description}"`);
      expect(html).toContain(`rel="canonical" href="${seo.canonical}"`);
      expect(html).toContain(`property="og:title" content="${seo.title}"`);
      expect(html).toContain(`property="og:description" content="${seo.description}"`);
      expect(html).toContain(`property="og:url" content="${seo.canonical}"`);
      expect(html).toContain('property="og:image" content="https://mifotito.com/og.png"');
      expect(html).toContain('name="twitter:title"');
      expect(html).toContain('name="twitter:description"');
      expect(html).toContain('name="twitter:image"');
      expect(html).not.toContain('name="keywords"');
      expect(html).toContain(`<h1>${page.h1}</h1>`);
      expect(html).toContain("Desde S/ 59 con envío incluido");
      expect(html).toContain("Producto 100% Peruano");
      expect(html).toContain('href="/crear"');
      expect(html).toContain('href="/collage"');
      expect(html).toContain('href="/"');
      expect(html).toContain("15×20 cm");
      for (const frame of HOME_FRAMES) expect(html).toContain(frame);
      for (const other of LANDING_PATHS) {
        if (other !== page.path) expect(html).toContain(`href="${other}"`);
      }
      for (const faq of page.faqs) {
        expect(html).toContain(faq.question);
        expect(html).toContain(faq.answer);
      }
      const parsed = jsonLd(html);
      const types = parsed["@graph"].map((node) => node["@type"]);
      expect(types).toEqual(["BreadcrumbList", "Product", "FAQPage"]);
      const product = parsed["@graph"].find((node) => node["@type"] === "Product") as {
        offers: { price: string; priceCurrency: string };
      };
      expect(product.offers.price).toBe("59.00");
      expect(product.offers.priceCurrency).toBe("PEN");
      const faqPage = parsed["@graph"].find((node) => node["@type"] === "FAQPage") as {
        mainEntity: Array<{ name: string; acceptedAnswer: { text: string } }>;
      };
      expect(faqPage.mainEntity.map((item) => item.name)).toEqual(page.faqs.map((item) => item.question));
      expect(faqPage.mainEntity.map((item) => item.acceptedAnswer.text)).toEqual(page.faqs.map((item) => item.answer));
      const blob = `${html}\n${landingJsonLd(page)}`.toLowerCase();
      expect(blob).not.toContain("acrílico");
      expect(blob).not.toContain("acrylic");
      expect(blob).not.toContain("telephone");
      expect(blob).not.toContain("aggregaterating");
      expect(blob).not.toContain("streetaddress");
      expect(blob).not.toContain("whatsapp");
      expect(blob).not.toContain("keepsake");
      for (const phrase of NOT_OFFERED) expect(blob).not.toContain(phrase.toLowerCase());
    }
  });

  it("gives the gifts page the extra card and gift-card calls to action", () => {
    const gifts = landingPagesContent.find((page) => page.path === "/regalos-personalizados-con-fotos-peru");
    if (!gifts) throw new Error("faltan regalos");
    const html = landingHtml(gifts);
    expect(html).toContain('href="/tarjeta"');
    expect(html).toContain('href="/regalo"');
  });

  it("writes unique html files and netlify rewrites for the clean urls", () => {
    const files = allLandingHtml();
    expect(files).toHaveLength(4);
    expect(new Set(files.map((item) => item.file)).size).toBe(4);
    const toml = readFileSync("netlify.toml", "utf8");
    const script = readFileSync("scripts/publish-web.mjs", "utf8");
    expect(script).toContain("LANDING_PATHS");
    expect(readFileSync("package.json", "utf8")).toContain("scripts/generate-landing.mjs");
    for (const path of LANDING_PATHS) {
      expect(toml).toContain(`from = "${path}"`);
      expect(toml).toContain(`to = "${path}.html"`);
    }
    expect(toml).not.toMatch(/from = "\/\*"[\s\S]{0,80}force = true/);
  });
});
