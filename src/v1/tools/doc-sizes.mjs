/**
 * Writes src/v1/data/doc-sizes.json: the size in bytes of every file in
 * public/docs, keyed by its site address, so a download can say how big it
 * is before the click. Run from the repository root after the documents
 * change:  node src/v1/tools/doc-sizes.mjs
 */
import { readdirSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const docs = join(root, 'public/docs');
const out = {};
for (const name of readdirSync(docs).sort()) out[`/docs/${name}`] = statSync(join(docs, name)).size;
mkdirSync(join(root, 'src/v1/data'), { recursive: true });
writeFileSync(join(root, 'src/v1/data/doc-sizes.json'), `${JSON.stringify(out, null, 2)}\n`);
console.log(`doc-sizes.json: ${Object.keys(out).length} files`);
