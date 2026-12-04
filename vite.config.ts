/**
 * MORPH application build.
 * The official JSON is normalized at build time by the same data layer the tests use, and only the
 * normalized ProductModel reaches the browser (virtual module `virtual:morph-catalog`).
 */
import type { IncomingMessage, ServerResponse } from 'node:http';
import react from '@vitejs/plugin-react';
import { defineConfig, type Connect, type Plugin } from 'vite';
import { loadOfficialProducts } from './src/data/loadOfficialProducts';
import type { GuideEndpoint } from './src/server/guideLlm';

const CATALOG_ID = 'virtual:morph-catalog';
const RESOLVED_CATALOG_ID = `\0${CATALOG_ID}`;

function morphCatalog(): Plugin {
  return {
    name: 'morph-catalog',
    resolveId: (id) => (id === CATALOG_ID ? RESOLVED_CATALOG_ID : null),
    load(id) {
      if (id !== RESOLVED_CATALOG_ID) return null;
      const { products, errors } = loadOfficialProducts();
      if (errors.length > 0) this.warn(`${errors.length} data error(s): ${JSON.stringify(errors.slice(0, 3))}`);
      return `export default ${JSON.stringify({ products, errors })};`;
    },
  };
}

/**
 * Optional MORPH Guide endpoint (POST /api/guide), for `vite` and `vite preview` only, and only when
 * the server is started with MORPH_GUIDE_LLM=1. The model credentials are read by the SDK from the
 * server's environment and never reach the browser. Without it, the guide runs in local mode.
 */
function morphGuideApi(): Plugin {
  const enabled = process.env.MORPH_GUIDE_LLM === '1';
  let endpoint: Promise<GuideEndpoint> | undefined;
  const load = () =>
    (endpoint ??= import('./src/server/guideLlm').then(({ anthropicAsk, createGuideEndpoint }) =>
      createGuideEndpoint(loadOfficialProducts().products, anthropicAsk(process.env.MORPH_GUIDE_MODEL || undefined), process.env.MORPH_GUIDE_MODEL || undefined),
    ));
  const send = (res: ServerResponse, status: number, body: unknown) => {
    res.statusCode = status;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.end(JSON.stringify(body));
  };
  const readBody = (req: IncomingMessage) =>
    new Promise<string>((resolve, reject) => {
      let data = '';
      req.setEncoding('utf8');
      req.on('data', (chunk: string) => {
        data += chunk;
        if (data.length > 4096) reject(new Error('too large'));
      });
      req.on('end', () => resolve(data));
      req.on('error', reject);
    });
  const mount = (middlewares: Connect.Server) => {
    if (!enabled) return;
    middlewares.use('/api/guide', (req, res) => {
      void (async () => {
        if (req.method === 'GET') return send(res, 200, { available: true, model: (await load()).model });
        if (req.method !== 'POST') return send(res, 405, { error: 'Méthode non autorisée.' });
        let body: unknown;
        try {
          body = JSON.parse(await readBody(req));
        } catch {
          return send(res, 400, { error: 'Requête invalide.' });
        }
        try {
          send(res, 200, await (await load()).handle(body));
        } catch (error) {
          const status = typeof (error as { status?: unknown }).status === 'number' && (error as { status: number }).status < 500 ? (error as { status: number }).status : 502;
          // Never echo provider errors (they may carry request details): a short message only.
          send(res, status, { error: status === 502 ? 'Service IA indisponible.' : (error as Error).message });
        }
      })();
    });
  };
  return {
    name: 'morph-guide-api',
    configureServer: (server) => mount(server.middlewares),
    configurePreviewServer: (server) => mount(server.middlewares),
  };
}

export default defineConfig({
  plugins: [react(), morphCatalog(), morphGuideApi()],
  build: {
    outDir: 'dist/app',
    emptyOutDir: true,
    rollupOptions: { input: { main: 'index.html', museum: 'museum.html' } },
  },
  server: { port: 5173 },
  preview: { port: 4173, strictPort: true },
});
