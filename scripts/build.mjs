// Construit dist/ (site statique pour Vercel) : app.js, style.css, index.html, et le favori intégré.
import { build } from 'esbuild';
import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';

rmSync('dist', { recursive: true, force: true });
mkdirSync('dist', { recursive: true });

// Adresse du site, figée dans le favori : BRO_SITE_URL, sinon l'adresse de production Vercel, sinon le local (tests).
const SITE = process.env.BRO_SITE_URL
  || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : 'http://localhost:8765');
const bm = await build({ entryPoints: ['bookmarklet/src.ts'], bundle: true, minify: true, format: 'iife', target: 'es2020', write: false, legalComments: 'none',
  define: { __SITE_URL__: JSON.stringify(SITE) } });
const bmCode = bm.outputFiles[0].text.trim();
const bookmarklet = 'javascript:' + encodeURIComponent(bmCode);
writeFileSync('dist/import-bro.js', bmCode);

await build({
  entryPoints: ['src/main.ts'], bundle: true, minify: true, format: 'iife', target: 'es2020', outfile: 'dist/app.js', legalComments: 'none',
  define: { __BOOKMARKLET__: JSON.stringify(bookmarklet), __CONSOLE_SCRIPT__: JSON.stringify(bmCode) },
});
cpSync('public', 'dist', { recursive: true });
console.log(`dist/ prêt — favori ${(bookmarklet.length / 1024).toFixed(1)} Ko — envoie vers ${SITE}`);
