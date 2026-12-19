import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { frames } from "../src/lib/catalog";
import { legalHtml } from "../src/lib/legal-html";
import { privacyDoc, termsDoc } from "../src/lib/legal";
import {
  DISALLOW,
  HOME_FAQS,
  HOME_FRAMES,
  HOME_LANDING_LINKS,
  LANDING_PATHS,
  LASTMOD,
  NOT_OFFERED,
  applySeoToHtml,
  canonicalUrl,
  homepageJsonLd,
  landingPages,
  pageForPath,
  pages,
  robotsTxt,
  sitemapXml,
  spaShellPages,
} from "../src/lib/seo";

const APP = "src/app";

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return walk(path);
    return path.endsWith(".tsx") ? [path] : [];
  });
}

function routeFromFile(file: string): string | null {
  const base = file.slice(APP.length + 1).replace(/\.tsx$/, "");
  const parts = base.split("/");
  if (parts[parts.length - 1]?.startsWith("+") || parts[parts.length - 1]?.startsWith("_")) return null;
  if (parts[parts.length - 1] === "index") parts.pop();
  if (!parts.length) return "/";
  return `/${parts.join("/")}`;
}

function covered(route: string): boolean {
  if (pages.some((page) => page.path === route)) return true;
  return DISALLOW.some((rule) => {
    if (rule.endsWith("/")) return route.startsWith(rule);
    return route === rule || route.startsWith(`${rule}/`);
  });
}

describe("seo files", () => {
  it("allows every crawler and hides only private routes", () => {
    const robots = robotsTxt();
    expect(readFileSync("public/robots.txt", "utf8")).toBe(robots);
    expect(robots.startsWith("User-agent: *\nAllow: /\n")).toBe(true);
    for (const path of DISALLOW) expect(robots).toContain(`Disallow: ${path}`);
    expect(robots).toContain("Sitemap: https://mifotito.com/sitemap.xml");
    expect(robots).not.toContain("Disallow: /crear");
    expect(robots).not.toContain("Disallow: /privacidad");
  });

  it("lists every public page with an absolute url and lastmod", () => {
    const xml = sitemapXml();
    expect(readFileSync("public/sitemap.xml", "utf8")).toBe(xml);
    expect(xml).toContain('xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"');
    for (const page of pages) {
      expect(xml).toContain(`<loc>${canonicalUrl(page.path)}</loc>`);
      expect(xml).toContain(`<lastmod>${LASTMOD}</lastmod>`);
      expect(LASTMOD).toBe("2026-12-19");
    }
    expect(xml).not.toContain("/admin");
    expect(xml).not.toContain("/carrito");
    expect(xml).not.toContain("/pedido/");
    expect(canonicalUrl("/crear")).toBe("https://mifotito.com/crear");
    expect(canonicalUrl("/")).toBe("https://mifotito.com/");
    for (const path of LANDING_PATHS) expect(xml).toContain(`<loc>https://mifotito.com${path}</loc>`);
  });

  it("covers every screen in src/app", () => {
    const routes = walk(APP).map(routeFromFile).filter((route): route is string => Boolean(route));
    expect(routes.length).toBeGreaterThan(10);
    for (const route of routes) expect(covered(route), route).toBe(true);
  });

  it("keeps the Netlify files from being swallowed by the SPA fallback", () => {
    const toml = readFileSync("netlify.toml", "utf8");
    const script = readFileSync("scripts/publish-web.mjs", "utf8");
    expect(toml).toContain('Content-Type = "text/plain; charset=utf-8"');
    expect(toml).toContain('Content-Type = "application/xml; charset=utf-8"');
    expect(toml).toContain('for = "/*.txt"');
    const indexNowKeys = readdirSync("public").filter((name) => /^[a-f0-9]{32}\.txt$/.test(name));
    expect(indexNowKeys).toHaveLength(1);
    const indexNowKey = indexNowKeys[0].slice(0, 32);
    expect(readFileSync(join("public", indexNowKeys[0]), "utf8").trim()).toBe(indexNowKey);
    expect(toml).not.toMatch(/from = "\/\*"[\s\S]{0,80}force = true/);
    expect(script).toContain('`${page.path.slice(1)}.html`');
    for (const page of spaShellPages()) {
      if (page.path === "/") continue;
      expect(toml).not.toContain(`to = "${page.path}/index.html"`);
    }
    for (const path of LANDING_PATHS) {
      expect(spaShellPages().some((page) => page.path === path)).toBe(false);
    }
  });

  it("writes the head tags into the static html", () => {
    const home = pageForPath("/");
    const crear = pageForPath("/crear");
    if (!home || !crear) throw new Error("faltan páginas");
    const shell = '<html lang="en"><head><title>Mi Fotito</title></head><body><div id="root"></div></body></html>';
    const html = applySeoToHtml(shell, home);
    expect(html).toContain('<html lang="es"');
    expect(html.match(/<title\b/g)?.length).toBe(1);
    expect(html).toContain(`<title data-mifotito="title">${home.title}</title>`);
    expect(html).toContain('name="description"');
    expect(html).not.toContain('name="keywords"');
    expect(html).toContain('rel="canonical" href="https://mifotito.com/"');
    expect(html).toContain('property="og:title"');
    expect(html).toContain('property="og:description"');
    expect(html).toContain('name="twitter:title"');
    expect(html).toContain('name="twitter:description"');
    expect(html).toContain('property="og:image" content="https://mifotito.com/og.png"');
    expect(html).toContain('property="og:image:width" content="1200"');
    expect(html).toContain('property="og:image:height" content="630"');
    expect(html).toContain('name="twitter:card" content="summary_large_image"');
    expect(html).toContain('property="og:locale" content="es_PE"');
    expect(html).toContain("#nl-badge-frame, #nl-hud-frame { display: none !important; }");
    expect(html).toContain('"@type":["Organization","LocalBusiness"]');
    expect(html).toContain('"@type":"WebSite"');
    expect(html).toContain('"@type":"Product"');
    expect(html).toContain('"@type":"FAQPage"');
    expect(html).toContain('id="mifotito-crawl"');
    expect(html).toContain("<h1>Fotos enmarcadas en Lima y todo el Perú</h1>");
    expect(html).toContain("S/ 59");
    expect(html).toContain("Producto 100% Peruano");
    expect(html).toContain('href="/crear"');
    expect(html).toContain('href="/collage"');
    expect(html).toContain('href="/tarjeta"');
    expect(html).toContain('href="/regalo"');
    for (const item of HOME_LANDING_LINKS) expect(html).toContain(`href="${item.href}"`);
    expect(home.title).toContain("Mi Fotito");
    expect(home.title).not.toMatch(/Navidad/i);
    expect(home.description.toLowerCase()).toContain("marcos para fotos personalizados");
    expect(home.description.toLowerCase()).toContain("revelado de fotos con marco");
    expect(home.description).toContain("S/ 59");
    expect(home.description).toContain("Producto 100% Peruano");
    const crearHtml = applySeoToHtml(shell, crear);
    expect(crearHtml).toContain('rel="canonical" href="https://mifotito.com/crear"');
    expect(crearHtml).not.toContain("LocalBusiness");
    expect(crearHtml).not.toContain("https://mifotito.com/crear/");
  });

  it("publishes legal pages with the same head", () => {
    for (const doc of [privacyDoc, termsDoc]) {
      const page = pageForPath(doc.path);
      if (!page) throw new Error(doc.path);
      const html = legalHtml(doc);
      expect(html).toContain(`<title data-mifotito="title">${page.title}</title>`);
      expect(html).toContain(`rel="canonical" href="${page.canonical}"`);
      expect(html).toContain('lang="es"');
      expect(html).toContain('name="twitter:card" content="summary_large_image"');
    }
  });

  it("describes only products the shop sells", () => {
    expect(Math.min(...frames.map((frame) => frame.priceCents))).toBe(5900);
    const claims = pages.map((page) => `${page.title}\n${page.description}`).join("\n");
    for (const phrase of NOT_OFFERED) expect(claims.toLowerCase()).not.toContain(phrase.toLowerCase());
    expect(pageForPath("/retablo")?.description).toContain("hecho a mano");
    for (const page of pages) {
      if (page.path === "/retablo") continue;
      expect(page.description.toLowerCase()).not.toContain("hecho a mano");
    }
    const json = homepageJsonLd();
    const parsed = JSON.parse(json) as { "@graph": Array<Record<string, unknown>> };
    const types = parsed["@graph"].flatMap((node) => {
      const value = node["@type"];
      return Array.isArray(value) ? value : [value];
    });
    expect(types).toEqual(expect.arrayContaining(["Organization", "LocalBusiness", "WebSite", "Product", "FAQPage"]));
    expect(json).toContain("pedidos@mifotito.com");
    expect(json).toContain("Lima");
    expect(json).toContain("Perú");
    expect(json).toContain('"price":"59.00"');
    expect(json).toContain('"priceCurrency":"PEN"');
    for (const frame of HOME_FRAMES) expect(json).toContain(frame);
    for (const faq of HOME_FAQS) {
      expect(json).toContain(faq.question);
      expect(json).toContain(faq.answer);
    }
    expect(json.toLowerCase()).not.toContain("telephone");
    expect(json.toLowerCase()).not.toContain("phone");
    expect(json.toLowerCase()).not.toContain("whatsapp");
    expect(json.toLowerCase()).not.toContain("aggregaterating");
    expect(json.toLowerCase()).not.toContain("review");
    expect(json.toLowerCase()).not.toContain("streetaddress");
    expect(json.toLowerCase()).not.toContain("acrílico");
    const visible = ["src/app/index.tsx", "src/app/muro.tsx", "src/app/regalo.tsx", "src/app/rastrear.tsx"]
      .map((file) => readFileSync(file, "utf8"))
      .join("\n");
    expect(visible).not.toContain("envío gratis");
    expect(visible).toContain("más cálido que un póster");
    expect(visible).toContain("álbum de fotos");
    expect(visible).toContain("no en un lienzo");
    expect(visible).toContain("collage impreso");
    expect(readFileSync("src/app/index.tsx", "utf8")).toContain("HOME_FAQS");
    expect(readFileSync("src/app/index.tsx", "utf8")).toContain("LandingLinks");
    expect(readFileSync("src/components/LandingLinks.tsx", "utf8")).toContain("HOME_LANDING_LINKS");
    expect(landingPages()).toHaveLength(4);
    for (const path of LANDING_PATHS) {
      expect(pageForPath(path)?.canonical).toBe(`https://mifotito.com${path}`);
    }
    expect(readFileSync("public/privacidad/index.html", "utf8")).not.toContain('name="keywords"');
    expect(readFileSync("public/terminos/index.html", "utf8")).not.toContain('name="keywords"');
    expect(readFileSync("public/robots.txt", "utf8")).toBe(robotsTxt());
  });
});
