// Writes the four standalone SEO landing pages that Netlify serves directly:
//   public/fotos-enmarcadas-lima-peru.html
//   public/revelado-de-fotos-con-marco.html
//   public/marcos-para-fotos-personalizados.html
//   public/regalos-personalizados-con-fotos-peru.html
//
//   npm run generate:landing
//
// They are committed files, like the legal pages, and tests/landing-pages.test.ts
// asserts each one still matches landingHtml(). publish-web.mjs also rewrites
// them into dist/ so a stale committed file cannot ship.

import { writeFileSync } from "node:fs";
import { createServer } from "vite";

const server = await createServer({
  server: { middlewareMode: true },
  appType: "custom",
  logLevel: "error",
});

try {
  const { allLandingHtml } = await server.ssrLoadModule("/src/lib/landing-html.ts");
  for (const page of allLandingHtml()) {
    const file = `public/${page.file}`;
    writeFileSync(file, page.html);
    console.log("wrote", file);
  }
} finally {
  await server.close();
}
