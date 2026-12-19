import { cpSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { applySeoToHtml, LANDING_PATHS, landingPages, pageForPath, robotsTxt, sitemapXml, spaShellPages } from "../src/lib/seo.ts";

// Expo's single-page export does not copy public/ and does not use src/app/+html.tsx.
// This step writes the files Netlify actually serves: robots, sitemap, and one HTML
// document per public route so the title and meta tags are in the response body.
writeFileSync("public/robots.txt", robotsTxt());
writeFileSync("public/sitemap.xml", sitemapXml());

const indexPath = "dist/index.html";
let base = readFileSync(indexPath, "utf8");
const noscript =
  '<noscript><div style="max-width:640px;margin:0 auto;padding:24px;font-family:Georgia,serif;color:#241714"><p style="font-size:32px">Mi Fotito</p><p>Fotos enmarcadas en Lima y todo el Perú. Desde S/ 59 con envío incluido. Producto 100% Peruano.</p><p><a href="/crear">Crear un marco</a> · <a href="/fotos-enmarcadas-lima-peru">Fotos enmarcadas</a> · <a href="/revelado-de-fotos-con-marco">Revelado con marco</a> · <a href="/marcos-para-fotos-personalizados">Marcos personalizados</a> · <a href="/regalos-personalizados-con-fotos-peru">Regalos con fotos</a> · <a href="/privacidad">Política de privacidad</a> · <a href="/terminos">Términos y condiciones</a></p></div></noscript>';
if (base.includes("You need to enable JavaScript") || /<noscript>[\s\S]*?<\/noscript>/.test(base)) {
  base = base.replace(/<noscript>[\s\S]*?<\/noscript>/, noscript);
} else if (!base.includes('href="/privacidad"')) {
  base = base.replace("</body>", `${noscript}</body>`);
}

cpSync("public", "dist", { recursive: true });

const home = pageForPath("/");
if (!home) throw new Error("Falta la página de inicio en el SEO.");
const homeHtml = applySeoToHtml(base, home);
writeFileSync(indexPath, homeHtml);
assertHead(indexPath, home);

for (const page of spaShellPages()) {
  if (page.path === "/") continue;
  // A file at /crear.html is what Netlify serves for /crear. A directory
  // index would 301 /crear to /crear/, and redirect rules cannot remove that slash.
  const file = join("dist", `${page.path.slice(1)}.html`);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, applySeoToHtml(base, page));
  assertHead(file, page);
}

if (LANDING_PATHS.length !== 4) throw new Error("Faltan páginas de aterrizaje.");
for (const path of LANDING_PATHS) {
  const file = join("dist", `${path.slice(1)}.html`);
  const html = readFileSync(file, "utf8");
  const page = pageForPath(path);
  if (!page) throw new Error(`Falta SEO para ${path}`);
  assertLanding(file, page, html);
}

const landingTitles = new Set(landingPages().map((page) => page.title));
const landingDescriptions = new Set(landingPages().map((page) => page.description));
const landingCanonicals = new Set(landingPages().map((page) => page.canonical));
if (landingTitles.size !== 4 || landingDescriptions.size !== 4 || landingCanonicals.size !== 4) {
  throw new Error("Las páginas de aterrizaje deben tener title, description y canonical únicos.");
}

function assertHead(file, page) {
  const html = readFileSync(file, "utf8");
  const needles = [
    '<html lang="es"',
    `<title data-mifotito="title">${page.title}</title>`,
    `name="description" content="${page.description}"`,
    `rel="canonical" href="${page.canonical}"`,
    'property="og:type" content="website"',
    'property="og:site_name" content="Mi Fotito"',
    'property="og:locale" content="es_PE"',
    'property="og:image" content="https://mifotito.com/og.png"',
    'name="twitter:card" content="summary_large_image"',
    "#nl-badge-frame, #nl-hud-frame { display: none !important; }",
  ];
  if (page.path === "/") {
    needles.push(
      '"@type":["Organization","LocalBusiness"]',
      '"@type":"WebSite"',
      '"@type":"Product"',
      '"@type":"FAQPage"',
      'id="mifotito-crawl"',
      "S/ 59",
      "Producto 100% Peruano",
      'href="/crear"',
      'href="/collage"',
      'href="/tarjeta"',
      'href="/regalo"',
      'href="/fotos-enmarcadas-lima-peru"',
      'href="/revelado-de-fotos-con-marco"',
      'href="/marcos-para-fotos-personalizados"',
      'href="/regalos-personalizados-con-fotos-peru"',
    );
  } else if (html.includes("LocalBusiness") || html.includes("FAQPage")) {
    throw new Error(`${file} no debería llevar el JSON-LD de la portada.`);
  }
  if (html.includes('name="keywords"')) throw new Error(`${file} todavía tiene meta keywords.`);
  for (const needle of needles) {
    if (!html.includes(needle)) throw new Error(`${file} no incluye ${needle}`);
  }
}

function assertLanding(file, page, html) {
  const needles = [
    '<html lang="es"',
    `<title data-mifotito="title">${page.title}</title>`,
    `name="description" content="${page.description}"`,
    `rel="canonical" href="${page.canonical}"`,
    `property="og:title" content="${page.title}"`,
    `property="og:description" content="${page.description}"`,
    `property="og:url" content="${page.canonical}"`,
    'property="og:image" content="https://mifotito.com/og.png"',
    'name="twitter:card" content="summary_large_image"',
    `name="twitter:title" content="${page.title}"`,
    `name="twitter:description" content="${page.description}"`,
    '"@type":"BreadcrumbList"',
    '"@type":"Product"',
    '"@type":"Offer"',
    '"@type":"FAQPage"',
    '"price":"59.00"',
    '"priceCurrency":"PEN"',
    "S/ 59",
    "Producto 100% Peruano",
    "Blanco delgado",
    "Negro delgado",
    "Madera natural",
    "15×20 cm",
    'href="/crear"',
    'href="/collage"',
    'href="/"',
    "pedidos@mifotito.com",
  ];
  if (html.includes('name="keywords"')) throw new Error(`${file} todavía tiene meta keywords.`);
  if (html.includes("LocalBusiness")) throw new Error(`${file} no debería llevar el JSON-LD de la portada.`);
  if (/acr[ií]lic|acrylic/i.test(html)) throw new Error(`${file} menciona acrílico.`);
  if (/id="root"/.test(html)) throw new Error(`${file} no debe ser el cascarón de la SPA.`);
  for (const needle of needles) {
    if (!html.includes(needle)) throw new Error(`${file} no incluye ${needle}`);
  }
  const jsonMatch = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  if (!jsonMatch) throw new Error(`${file} no tiene JSON-LD.`);
  JSON.parse(jsonMatch[1]);
}
