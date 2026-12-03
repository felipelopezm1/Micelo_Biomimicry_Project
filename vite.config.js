import { existsSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const root = dirname(fileURLToPath(import.meta.url));

/** Every .html file under a folder, at any depth. */
function htmlUnder(folder) {
  const start = resolve(root, folder);
  if (!existsSync(start)) return [];
  const found = [];
  const walk = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (entry.name.startsWith('.') || entry.name === 'node_modules') continue;
      const full = join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.name.endsWith('.html')) found.push(full);
    }
  };
  walk(start);
  return found;
}

/**
 * The pages of the site. The chooser and the brand sheet are fixed; every
 * .html file a builder adds anywhere under v1/, v2/ or v3/ becomes a page by
 * itself. `npm run dev` serves a new page at once; `npm run build` picks it
 * up on its next run.
 */
function pages() {
  const files = [
    resolve(root, 'index.html'),
    resolve(root, 'brand/index.html'),
    ...htmlUnder('v1'),
    ...htmlUnder('v2'),
    ...htmlUnder('v3'),
  ];
  return Object.fromEntries(
    files.map((file) => [relative(root, file).replace(/\\/g, '/').replace(/\.html$/, ''), file]),
  );
}

/**
 * Clean URLs in `npm run dev` and `npm run preview`, the same way Vercel
 * serves them (cleanUrls + trailingSlash in vercel.json):
 *   /brand        -> 308 to /brand/        (a folder with an index.html)
 *   /v1/about/    -> serves v1/about.html  (a page that is a single file)
 */
function cleanUrls() {
  const handler = (base) => (req, res, next) => {
    const [path, query = ''] = (req.url || '/').split('?');
    if (req.method !== 'GET' || path.includes('.') || path.startsWith('/@') || path.startsWith('/src/') || path.startsWith('/node_modules/')) {
      return next();
    }
    let rel;
    try {
      rel = decodeURIComponent(path).replace(/^\/+/, '');
    } catch {
      return next();
    }
    if (rel.includes('..')) return next();
    const isDir = (p) => existsSync(p) && statSync(p).isDirectory();
    if (!path.endsWith('/')) {
      if (isDir(join(base, rel)) && existsSync(join(base, rel, 'index.html'))) {
        res.statusCode = 308;
        res.setHeader('Location', `${path}/${query ? `?${query}` : ''}`);
        return res.end();
      }
      return next();
    }
    const bare = rel.replace(/\/+$/, '');
    if (bare && !existsSync(join(base, bare, 'index.html')) && existsSync(join(base, `${bare}.html`))) {
      req.url = `/${bare}.html${query ? `?${query}` : ''}`;
    }
    return next();
  };
  return {
    name: 'ri3-clean-urls',
    configureServer(server) {
      server.middlewares.use(handler(root));
    },
    configurePreviewServer(server) {
      server.middlewares.use(handler(resolve(root, 'dist')));
    },
  };
}

export default defineConfig({
  root,
  appType: 'mpa',
  plugins: [cleanUrls()],
  server: { port: 5170, strictPort: false },
  preview: { port: 5171 },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    target: 'es2022',
    rollupOptions: { input: pages() },
  },
});
