export const SITE = "https://mifotito.com";
export const SITE_NAME = "Mi Fotito";
export const EMAIL = "pedidos@mifotito.com";
export const THEME_COLOR = "#F6EFE6";
export const LOCALE = "es_PE";
export const LASTMOD = "2026-12-19";
export const OG_IMAGE_PATH = "/og.png";
export const LOGO_PATH = "/logo.png";
export const OG_IMAGE_URL = `${SITE}${OG_IMAGE_PATH}`;
export const LOGO_URL = `${SITE}${LOGO_PATH}`;

export const HOME_TITLE = "Mi Fotito — fotos enmarcadas en Lima y todo el Perú";
export const HOME_DESCRIPTION =
  "Mi Fotito: fotos enmarcadas en Lima y todo el Perú. Marcos para fotos personalizados y revelado de fotos con marco, desde S/ 59 con envío incluido. Producto 100% Peruano.";

export const HOME_H1 = "Fotos enmarcadas en Lima y todo el Perú";
export const HOME_PRICE_LINE = "Desde S/ 59 con envío incluido";
export const HOME_PERU_LINE = "Producto 100% Peruano";
export const HOME_FRAMES = ["Blanco delgado", "Negro delgado", "Madera natural"] as const;
export const HOME_SIZE = "15×20 cm";
export const HOME_PRICE_PEN = "59.00";
export const HOME_CRAWL_ID = "mifotito-crawl";

export const HOME_LINKS = [
  { href: "/crear", label: "Crear un marco con tu foto" },
  { href: "/collage", label: "Armar un collage de fotos" },
  { href: "/tarjeta", label: "Crear una tarjeta con foto" },
  { href: "/regalo", label: "Regalar una tarjeta de regalo" },
] as const;

export const LANDING_PATHS = [
  "/fotos-enmarcadas-lima-peru",
  "/revelado-de-fotos-con-marco",
  "/marcos-para-fotos-personalizados",
  "/regalos-personalizados-con-fotos-peru",
] as const;

export type LandingPath = (typeof LANDING_PATHS)[number];

export const HOME_LANDING_LINKS = [
  { href: "/fotos-enmarcadas-lima-peru", label: "Fotos enmarcadas en Lima y todo el Perú" },
  { href: "/revelado-de-fotos-con-marco", label: "Revelado de fotos con marco online en Perú" },
  { href: "/marcos-para-fotos-personalizados", label: "Marcos para fotos personalizados en Perú" },
  { href: "/regalos-personalizados-con-fotos-peru", label: "Regalos personalizados con fotos en Perú" },
] as const;

export const HOME_FAQS = [
  {
    question: "¿Cuánto cuesta una foto enmarcada?",
    answer: "El marco 15×20 cm cuesta S/ 59, con el envío incluido en Lima y todo el Perú.",
  },
  {
    question: "¿Qué marcos puedo elegir?",
    answer: "Hay tres marcos: Blanco delgado, Negro delgado y Madera natural. Todos son de 15×20 cm y llevan patita de mesa.",
  },
  {
    question: "¿Hacen envíos a todo el Perú?",
    answer: "Sí. Mi Fotito envía fotos enmarcadas a Lima y a provincias, en todo el Perú.",
  },
  {
    question: "¿Qué es el revelado de fotos con marco?",
    answer:
      "Subes tu foto, la imprimimos y te llega ya puesta en el marco que elegiste. Es un marco para fotos personalizado, con la foto ya revelada e impresa.",
  },
  {
    question: "¿Cómo contacto a Mi Fotito?",
    answer: `Escríbenos a ${EMAIL}. El contacto con clientes es solo por correo.`,
  },
] as const;

export function homeCrawlHtml(): string {
  const faqs = HOME_FAQS.map(
    (item) => `<section><h3>${escapeHtml(item.question)}</h3><p>${escapeHtml(item.answer)}</p></section>`,
  ).join("");
  const links = HOME_LINKS.map((item) => `<li><a href="${item.href}">${escapeHtml(item.label)}</a></li>`).join("");
  const landing = HOME_LANDING_LINKS.map((item) => `<li><a href="${item.href}">${escapeHtml(item.label)}</a></li>`).join("");
  const frames = HOME_FRAMES.map((name) => `<li>${escapeHtml(name)}</li>`).join("");
  return `<main id="${HOME_CRAWL_ID}" lang="es">
  <p>${escapeHtml(SITE_NAME)}</p>
  <h1>${escapeHtml(HOME_H1)}</h1>
  <p>Marcos para fotos personalizados y revelado de fotos con marco. Eliges tu foto, la imprimimos y te llega enmarcada a la puerta. ${escapeHtml(HOME_PERU_LINE)}.</p>
  <h2>Fotos enmarcadas ${escapeHtml(HOME_SIZE)}, desde S/ 59 con envío incluido</h2>
  <p>El precio incluye el envío en el Perú. Cada marco lleva patita de mesa. Hay tres marcos:</p>
  <ul>${frames}</ul>
  <h2>Empieza tu pedido</h2>
  <ul>${links}</ul>
  <h2>Guías para pedir en el Perú</h2>
  <ul>${landing}</ul>
  <h2>Preguntas frecuentes</h2>
  ${faqs}
  <p>Consultas: ${escapeHtml(EMAIL)}</p>
</main>`;
}

export const SPA_CSS = `
          html, body, #root { height: 100%; background: #E7D3C3; }
          body { overflow-x: hidden; }
          /* Visible until React Native Web replaces #root. Then this node is gone. */
          #${HOME_CRAWL_ID} { box-sizing: border-box; width: 100%; max-width: 480px; margin: 0 auto; padding: 24px 20px 40px; color: #241714; font: 16px/1.5 Georgia, "Times New Roman", serif; overflow: auto; }
          #${HOME_CRAWL_ID} h1 { font-size: 1.7rem; line-height: 1.2; margin: 8px 0 12px; }
          #${HOME_CRAWL_ID} h2 { font-size: 1.15rem; margin: 22px 0 8px; }
          #${HOME_CRAWL_ID} h3 { font-size: 1rem; margin: 14px 0 4px; }
          #${HOME_CRAWL_ID} p, #${HOME_CRAWL_ID} li { margin: 0 0 10px; }
          #${HOME_CRAWL_ID} a { color: #8C2429; }
          /* Netlify injects the public HUD iframe on the free plan. It cannot be
             turned off in project settings, and its inline position covers the tab bar. */
          #nl-badge-frame, #nl-hud-frame { display: none !important; }
`;

export const BADGE_CSS = "#nl-badge-frame, #nl-hud-frame { display: none !important; }";

/** Phrases we do not sell as a standalone product. Homepage copy may say “revelado de fotos con marco”. */
export const NOT_OFFERED = ["envío gratis", "foto en lienzo", "póster de fotos", "álbumes de fotos"] as const;

export type SeoEntry = {
  path: string;
  title: string;
  description: string;
};

export type SeoPage = SeoEntry & { canonical: string };

export const pages: SeoEntry[] = [
  {
    path: "/",
    title: HOME_TITLE,
    description: HOME_DESCRIPTION,
  },
  {
    path: "/crear",
    title: "Imprimir fotos y enmarcarlas — Mi Fotito",
    description:
      "Imprimir fotos online y enmarcarlas en un cuadro personalizado. Fotos en marco blanco, negro o de madera natural, para la mesa o la pared. Pedido en línea y delivery en Lima.",
  },
  {
    path: "/collage",
    title: "Collage de fotos en un marco — Mi Fotito",
    description:
      "Arma un collage de fotos con hasta 12 imágenes de tu dispositivo y recíbelo impreso en un marco. El precio es el del marco y el envío ya va incluido.",
  },
  {
    path: "/tarjeta",
    title: "Tarjetas de Navidad personalizadas — Mi Fotito",
    description:
      "Tarjetas de Navidad personalizadas: una tarjeta con foto y un mensaje, impresa con sobre incluido. Un regalo fácil para mamá, papá o los abuelos.",
  },
  {
    path: "/muro",
    title: "Cuadros con fotos para la pared — Mi Fotito",
    description:
      "Cuadros con fotos para colgar en la sala. Arma un muro y úsalo como decoración del hogar: arte de pared con tus fotos, en Lima.",
  },
  {
    path: "/regalo",
    title: "Regalo personalizado para un marco — Mi Fotito",
    description:
      "Una tarjeta de regalo para un marco. Llega por correo: un regalo sorpresa personalizado para quien tú elijas, en Lima y en el Perú.",
  },
  {
    path: "/retablo",
    title: "Retablos de madera hechos a mano — Mi Fotito",
    description:
      "Retablo de madera de tres hojas, hecho a mano al estilo de Ayacucho. Se pide por correo a pedidos@mifotito.com. No entra al carrito.",
  },
  {
    path: "/rastrear",
    title: "Rastrea tu pedido — Mi Fotito",
    description:
      "Sigue tu pedido de fotos enmarcadas con el celular. Lima delivery y envíos a provincias, de 2 a 3 días hábiles en Lima.",
  },
  {
    path: "/reclamo",
    title: "Reclamo de un marco dañado — Mi Fotito",
    description: "Si tu marco o tu tarjeta llegó dañada, cuéntanos y manda una foto. Si corresponde, reponemos el pedido.",
  },
  {
    path: "/contacto",
    title: "Escríbenos — Mi Fotito",
    description: "Escríbenos sobre un pedido, un retablo o cualquier consulta. Respondemos a pedidos@mifotito.com.",
  },
  {
    path: "/juego",
    title: "Santa a la Carrera — Mi Fotito",
    description:
      "Juega Santa a la Carrera y entra al concurso de un Trío parejo. Un juego de Navidad para el celular, de Mi Fotito en el Perú.",
  },
  {
    path: "/juego/bases",
    title: "Bases del concurso Santa a la Carrera — Mi Fotito",
    description:
      "Bases del concurso Santa a la Carrera: un Trío parejo para el mejor puntaje confirmado. La entrega es dentro del Perú.",
  },
  {
    path: "/privacidad",
    title: "Política de privacidad — Mi Fotito",
    description: "Política de privacidad de Mi Fotito, Lima, Perú. Imprimimos fotos enmarcadas. Consultas a pedidos@mifotito.com.",
  },
  {
    path: "/terminos",
    title: "Términos y condiciones — Mi Fotito",
    description: "Términos y condiciones de Mi Fotito, Lima, Perú. Los precios están en soles e incluyen el envío.",
  },
  {
    path: "/fotos-enmarcadas-lima-peru",
    title: "Fotos enmarcadas en Lima y todo el Perú — Mi Fotito",
    description:
      "Fotos enmarcadas en Lima y todo el Perú. Eliges tu foto, la imprimimos y te llega enmarcada desde S/ 59 con envío incluido. Producto 100% Peruano.",
  },
  {
    path: "/revelado-de-fotos-con-marco",
    title: "Revelado de fotos con marco online en Perú — Mi Fotito",
    description:
      "Revelado de fotos con marco online en Perú: subes la foto, la imprimimos y te llega ya puesta en el marco. Desde S/ 59 con envío incluido.",
  },
  {
    path: "/marcos-para-fotos-personalizados",
    title: "Marcos para fotos personalizados en Perú — Mi Fotito",
    description:
      "Marcos para fotos personalizados en Perú: Blanco delgado, Negro delgado o Madera natural, 15×20 cm, desde S/ 59 con envío incluido.",
  },
  {
    path: "/regalos-personalizados-con-fotos-peru",
    title: "Regalos personalizados con fotos en Perú — Mi Fotito",
    description:
      "Regalos personalizados con fotos en Perú: un marco 15×20 cm, un collage o una tarjeta con foto. Desde S/ 59 con envío incluido.",
  },
];

/** Token, account, cart and admin paths. Crawlers may fetch the rest. */
export const DISALLOW = ["/admin", "/api", "/pedido/", "/confirmacion/", "/w/", "/v/", "/cuenta", "/carrito", "/checkout", "/pago", "/prueba"];

const LEGAL_PATHS = new Set(["/privacidad", "/terminos"]);
const LANDING_PATH_SET = new Set<string>(LANDING_PATHS);

export function isStaticHtmlPath(path: string): boolean {
  const normal = normalizePath(path);
  return LEGAL_PATHS.has(normal) || LANDING_PATH_SET.has(normal);
}

export function canonicalUrl(path: string): string {
  const normal = normalizePath(path);
  if (normal === "/") return `${SITE}/`;
  return `${SITE}${normal}`;
}

export function normalizePath(path: string): string {
  const bare = path.split("?")[0]?.split("#")[0] ?? "/";
  if (bare === "" || bare === "/") return "/";
  const withSlash = bare.startsWith("/") ? bare : `/${bare}`;
  return withSlash.replace(/\/+$/, "");
}

export function pageForPath(path: string): SeoPage | null {
  const normal = normalizePath(path);
  const found = pages.find((page) => page.path === normal);
  if (!found) return null;
  return { ...found, canonical: canonicalUrl(found.path) };
}

export function spaShellPages(): SeoPage[] {
  return pages.flatMap((page) => {
    if (isStaticHtmlPath(page.path)) return [];
    const full = pageForPath(page.path);
    return full ? [full] : [];
  });
}

export function landingPages(): SeoPage[] {
  return LANDING_PATHS.flatMap((path) => {
    const page = pageForPath(path);
    return page ? [page] : [];
  });
}

export function robotsTxt(): string {
  return ["User-agent: *", "Allow: /", ...DISALLOW.map((path) => `Disallow: ${path}`), "", `Sitemap: ${SITE}/sitemap.xml`, ""].join("\n");
}

export function sitemapXml(): string {
  const urls = pages
    .map((page) => `  <url><loc>${escapeHtml(canonicalUrl(page.path))}</loc><lastmod>${LASTMOD}</lastmod></url>`)
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

export function homepageJsonLd(): string {
  const orgId = `${SITE}/#organization`;
  const siteId = `${SITE}/#website`;
  const productId = `${SITE}/#foto-enmarcada-15x20`;
  const graph = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": ["Organization", "LocalBusiness"],
        "@id": orgId,
        name: SITE_NAME,
        url: canonicalUrl("/"),
        email: EMAIL,
        logo: LOGO_URL,
        image: OG_IMAGE_URL,
        description: HOME_DESCRIPTION,
        areaServed: [
          { "@type": "City", name: "Lima" },
          { "@type": "Country", name: "Perú" },
        ],
        priceRange: "S/ 59",
      },
      {
        "@type": "WebSite",
        "@id": siteId,
        name: SITE_NAME,
        url: canonicalUrl("/"),
        inLanguage: "es-PE",
        publisher: { "@id": orgId },
      },
      {
        "@type": "Product",
        "@id": productId,
        name: `Foto enmarcada ${HOME_SIZE}`,
        description: `Fotos enmarcadas ${HOME_SIZE} desde S/ 59 PEN con envío incluido en el Perú. Marcos disponibles: ${HOME_FRAMES.join(", ")}.`,
        image: OG_IMAGE_URL,
        brand: { "@type": "Brand", name: SITE_NAME },
        size: HOME_SIZE,
        additionalProperty: HOME_FRAMES.map((name) => ({
          "@type": "PropertyValue",
          name: "Marco disponible",
          value: name,
        })),
        offers: {
          "@type": "Offer",
          url: canonicalUrl("/crear"),
          priceCurrency: "PEN",
          price: HOME_PRICE_PEN,
          availability: "https://schema.org/InStock",
          itemCondition: "https://schema.org/NewCondition",
          areaServed: { "@type": "Country", name: "Perú" },
          description: "S/ 59 con envío incluido en el Perú",
        },
      },
      {
        "@type": "FAQPage",
        "@id": `${SITE}/#faq`,
        mainEntity: HOME_FAQS.map((item) => ({
          "@type": "Question",
          name: item.question,
          acceptedAnswer: { "@type": "Answer", text: item.answer },
        })),
      },
    ],
  };
  return JSON.stringify(graph).replace(/</g, "\\u003c");
}

export function organizationJsonLd(): string {
  return homepageJsonLd();
}

export function headTags(page: SeoPage, options?: { jsonLd?: boolean; jsonLdHtml?: string; spa?: boolean }): string {
  const title = escapeHtml(page.title);
  const description = escapeHtml(page.description);
  const url = escapeHtml(page.canonical);
  const lines = [
    `<title data-mifotito="title">${title}</title>`,
    `<meta data-mifotito="description" name="description" content="${description}" />`,
    `<meta name="theme-color" content="${THEME_COLOR}" />`,
    `<link data-mifotito="canonical" rel="canonical" href="${url}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="${SITE_NAME}" />`,
    `<meta property="og:locale" content="${LOCALE}" />`,
    `<meta data-mifotito="og:title" property="og:title" content="${title}" />`,
    `<meta data-mifotito="og:description" property="og:description" content="${description}" />`,
    `<meta data-mifotito="og:url" property="og:url" content="${url}" />`,
    `<meta property="og:image" content="${OG_IMAGE_URL}" />`,
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="630" />`,
    `<meta property="og:image:alt" content="Mi Fotito: fotos enmarcadas en Lima, Perú" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta data-mifotito="twitter:title" name="twitter:title" content="${title}" />`,
    `<meta data-mifotito="twitter:description" name="twitter:description" content="${description}" />`,
    `<meta name="twitter:image" content="${OG_IMAGE_URL}" />`,
    // Makes the site installable, and gives the Play Store app (a Trusted Web
    // Activity over this same site) its name, icon and colours. See android-twa/.
    `<link rel="manifest" href="/manifest.webmanifest" />`,
    `<link rel="icon" href="/favicon.ico?v=2" sizes="48x48" />`,
    `<link rel="icon" type="image/png" sizes="32x32" href="/icons/favicon-32.png?v=2" />`,
    `<link rel="icon" type="image/png" sizes="16x16" href="/icons/favicon-16.png?v=2" />`,
    `<link rel="apple-touch-icon" sizes="180x180" href="/icons/apple-touch-icon.png?v=2" />`,
    `<meta name="apple-mobile-web-app-capable" content="yes" />`,
    `<meta name="apple-mobile-web-app-status-bar-style" content="default" />`,
    `<meta name="apple-mobile-web-app-title" content="${SITE_NAME}" />`,
    `<meta name="mobile-web-app-capable" content="yes" />`,
  ];
  if (options?.jsonLdHtml) lines.push(`<script type="application/ld+json">${options.jsonLdHtml}</script>`);
  else if (options?.jsonLd) lines.push(`<script type="application/ld+json">${homepageJsonLd()}</script>`);
  const css = options?.spa === false ? BADGE_CSS : SPA_CSS;
  lines.push(`<style>${css}</style>`);
  return `<!-- mifotito-seo:start -->\n${lines.join("\n")}\n<!-- mifotito-seo:end -->`;
}

export function applySeoToHtml(html: string, page: SeoPage): string {
  let next = html.replace(/<!-- mifotito-seo:start -->[\s\S]*?<!-- mifotito-seo:end -->/g, "");
  next = next.replace(/<html\b([^>]*)>/i, (_full, attrs: string) => {
    const cleaned = attrs.replace(/\slang="[^"]*"/i, "");
    return `<html lang="es"${cleaned}>`;
  });
  next = next.replace(/<title\b[^>]*>[\s\S]*?<\/title>/gi, "");
  next = next.replace(/<meta\b[^>]*name=["']description["'][^>]*>/gi, "");
  next = next.replace(/<meta\b[^>]*name=["']keywords["'][^>]*>/gi, "");
  const block = headTags(page, { jsonLd: page.path === "/", spa: true });
  if (!next.includes("</head>")) throw new Error("El HTML exportado no tiene </head>.");
  next = next.replace("</head>", `${block}\n</head>`);
  if (page.path === "/") next = injectHomeCrawlHtml(next);
  return next;
}

export function injectHomeCrawlHtml(html: string): string {
  if (html.includes(`id="${HOME_CRAWL_ID}"`)) return html;
  const crawl = homeCrawlHtml();
  if (/<div id="root"><\/div>/.test(html)) {
    return html.replace('<div id="root"></div>', `<div id="root">${crawl}</div>`);
  }
  if (/<div id="root">\s*<\/div>/.test(html)) {
    return html.replace(/<div id="root">\s*<\/div>/, `<div id="root">${crawl}</div>`);
  }
  throw new Error("El HTML exportado no tiene un #root vacío para el contenido rastreable.");
}

function escapeHtml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
