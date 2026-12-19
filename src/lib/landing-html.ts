import { landingHtmlFile, landingJsonLd, landingPageByPath, landingPagesContent, landingSeoPage, type LandingPage } from "./landing-pages";
import { EMAIL, HOME_FRAMES, HOME_LANDING_LINKS, HOME_SIZE, SITE_NAME, headTags } from "./seo";

function escapeHtml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function paragraphs(items: string[]): string {
  return items.map((text) => `<p>${escapeHtml(text)}</p>`).join("");
}

function relatedLinks(current: LandingPage): string {
  return HOME_LANDING_LINKS.filter((item) => item.href !== current.path)
    .map((item) => `<li><a href="${item.href}">${escapeHtml(item.label)}</a></li>`)
    .join("");
}

export function landingHtml(page: LandingPage): string {
  const seo = landingSeoPage(page.path);
  const frames = HOME_FRAMES.map((name) => `<li>${escapeHtml(name)}</li>`).join("");
  const ctas = page.ctas
    .map((cta) => {
      const tone = cta.tone === "ghost" ? " ghost" : "";
      return `<a class="btn${tone}" href="${escapeHtml(cta.href)}">${escapeHtml(cta.label)}</a>`;
    })
    .join("");
  const sections = page.sections
    .map((section) => `<section><h2>${escapeHtml(section.heading)}</h2>${paragraphs(section.paragraphs)}</section>`)
    .join("");
  const faqs = page.faqs
    .map((item) => `<section class="faq"><h3>${escapeHtml(item.question)}</h3><p>${escapeHtml(item.answer)}</p></section>`)
    .join("");

  return `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  ${headTags(seo, { spa: false, jsonLdHtml: landingJsonLd(page) })}
  <style>
    :root { color-scheme: light; }
    * { box-sizing: border-box; }
    html, body { margin: 0; max-width: 100%; overflow-x: hidden; }
    body { background: #F6EFE6; color: #241714; font: 17px/1.55 Georgia, "Times New Roman", serif; }
    img, svg { max-width: 100%; height: auto; }
    a { color: #8C2429; }
    header, main, footer { width: 100%; max-width: 42rem; margin: 0 auto; padding-left: 20px; padding-right: 20px; }
    header { padding-top: 22px; padding-bottom: 8px; }
    main { padding-top: 8px; padding-bottom: 28px; }
    footer { padding-top: 8px; padding-bottom: 48px; }
    .brand { font-family: system-ui, sans-serif; font-size: 1.35rem; margin: 0 0 10px; }
    .brand a { color: #241714; text-decoration: none; }
    nav.crumbs, nav.site, .kicker, .price, .peru, footer, .btn { font-family: system-ui, sans-serif; }
    nav.crumbs { font-size: 0.92rem; line-height: 1.4; margin: 0 0 14px; }
    h1 { font-size: clamp(1.7rem, 6vw, 2.15rem); line-height: 1.15; margin: 0 0 10px; }
    h2 { font-size: 1.22rem; margin: 28px 0 8px; }
    h3 { font-size: 1.02rem; margin: 16px 0 4px; }
    p, li { margin: 0 0 12px; }
    .kicker { color: #6E564C; font-size: 0.95rem; margin: 0 0 12px; }
    .price, .peru { background: #FFFCF9; border: 1px solid #E7D6C8; border-radius: 16px; padding: 14px 16px; margin: 0 0 12px; }
    .price strong { color: #C5363C; }
    .frames { padding-left: 1.2rem; }
    .ctas { display: flex; flex-wrap: wrap; gap: 10px; margin: 18px 0 8px; }
    .btn { display: inline-flex; align-items: center; justify-content: center; min-height: 44px; padding: 10px 16px; border-radius: 999px; background: #C5363C; color: #fff; text-decoration: none; font-weight: 700; }
    .btn.ghost { background: transparent; color: #8C2429; border: 1px solid #C5363C; }
    .faq { background: #FFFCF9; border: 1px solid #E7D6C8; border-radius: 16px; padding: 4px 16px 6px; margin: 0 0 10px; }
    nav.site ul, .related { padding-left: 1.2rem; }
    footer { color: #6E564C; font-size: 0.95rem; }
    footer p { margin-bottom: 8px; }
  </style>
</head>
<body>
  <header>
    <p class="brand"><a href="/">${escapeHtml(SITE_NAME)}</a></p>
    <nav class="crumbs" aria-label="Migas de pan">
      <a href="/">Inicio</a> › ${escapeHtml(page.h1)}
    </nav>
  </header>
  <main>
    <p class="kicker">${escapeHtml(page.kicker)}</p>
    <h1>${escapeHtml(page.h1)}</h1>
    ${paragraphs(page.lead)}
    <p class="price"><strong>Desde S/ 59 con envío incluido</strong> · marco ${escapeHtml(HOME_SIZE)}</p>
    <p class="peru">Producto 100% Peruano</p>
    <h2>Marcos disponibles</h2>
    <p>Hay tres marcos, todos de ${escapeHtml(HOME_SIZE)} y con patita de mesa:</p>
    <ul class="frames">${frames}</ul>
    <div class="ctas">${ctas}</div>
    ${sections}
    <h2>Preguntas frecuentes</h2>
    ${faqs}
    <div class="ctas">${ctas}</div>
    <h2>Otras guías</h2>
    <ul class="related">${relatedLinks(page)}</ul>
    <p><a href="/">Volver al inicio de Mi Fotito</a></p>
  </main>
  <footer>
    <p>Consultas: <a href="/contacto">${escapeHtml(EMAIL)}</a>. El contacto con clientes es solo por correo.</p>
    <p>
      <a href="/">Inicio</a>
      ·
      <a href="/privacidad">Política de privacidad</a>
      ·
      <a href="/terminos">Términos y condiciones</a>
    </p>
  </footer>
</body>
</html>
`;
}

export function landingHtmlForPath(path: string): string {
  const page = landingPageByPath(path);
  if (!page) throw new Error(`No hay página de aterrizaje para ${path}`);
  return landingHtml(page);
}

export function allLandingHtml(): { path: string; file: string; html: string }[] {
  return landingPagesContent.map((page) => ({
    path: page.path,
    file: landingHtmlFile(page.path),
    html: landingHtml(page),
  }));
}
