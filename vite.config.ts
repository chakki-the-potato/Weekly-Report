import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { defineConfig, type Plugin } from 'vite';

const CMAP_SOURCE = join(import.meta.dirname, 'node_modules/pdfjs-dist/cmaps');
const CMAP_PUBLIC_DIR = 'pdfjs-cmaps';

/**
 * Serves pdf.js character maps at /pdfjs-cmaps/ in dev and copies them into the build.
 * pdf.js needs them to read text from PDFs that use Korean, Japanese or Chinese fonts.
 */
function pdfjsCmaps(): Plugin {
  return {
    name: 'pdfjs-cmaps',
    configureServer(server) {
      server.middlewares.use(`/${CMAP_PUBLIC_DIR}/`, (request, response, next) => {
        const name = (request.url ?? '').split('?')[0].replace(/^\//, '');
        if (!readdirSync(CMAP_SOURCE).includes(name)) {
          next();
          return;
        }
        response.setHeader('Content-Type', 'application/octet-stream');
        response.end(readFileSync(join(CMAP_SOURCE, name)));
      });
    },
    generateBundle() {
      for (const name of readdirSync(CMAP_SOURCE)) {
        this.emitFile({ type: 'asset', fileName: `${CMAP_PUBLIC_DIR}/${name}`, source: readFileSync(join(CMAP_SOURCE, name)) });
      }
    },
  };
}

export default defineConfig({
  input: ['index.html', 'ko/index.html', 'en/index.html'],
  plugins: [pdfjsCmaps()],
});
