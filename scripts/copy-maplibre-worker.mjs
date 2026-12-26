import { mkdir, copyFile, readFile, cp } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join, relative, resolve } from 'node:path';

const require = createRequire(import.meta.url);
const packageRoot = dirname(require.resolve('maplibre-gl/package.json'));
const distRoot = join(packageRoot, 'dist');
const outputRoot = resolve('public/maplibre');
const entry = join(distRoot, 'maplibre-gl-worker.mjs');
const visited = new Set();

function importedFiles(source) {
  const imports = [];
  const pattern = /(?:import|export)(?:[\s\S]*?from\s*)?['"]([^'"]+)['"]/g;
  for (const match of source.matchAll(pattern)) {
    if (match[1].startsWith('.')) imports.push(match[1]);
  }
  return imports;
}

async function copyWorkerFile(file) {
  const resolvedFile = resolve(file);
  if (visited.has(resolvedFile)) return;
  visited.add(resolvedFile);

  const relativeFile = relative(distRoot, resolvedFile);
  if (relativeFile.startsWith('..')) throw new Error(`MapLibre worker import escapes dist: ${relativeFile}`);
  const destination = join(outputRoot, relativeFile);
  await mkdir(dirname(destination), { recursive: true });
  await copyFile(resolvedFile, destination);

  const source = await readFile(resolvedFile, 'utf8');
  for (const importPath of importedFiles(source)) {
    const importedFile = resolve(dirname(resolvedFile), importPath);
    await copyWorkerFile(importedFile);
  }
}

await copyWorkerFile(entry);
console.log(`Copied ${visited.size} MapLibre worker file${visited.size === 1 ? '' : 's'} to ${outputRoot}`);

// The paper reader's PDF worker, fonts and character maps, served from our own site.
const pdfRoot = dirname(require.resolve('pdfjs-dist/package.json'));
const pdfOutput = resolve('public/pdfjs');
await mkdir(pdfOutput, { recursive: true });
await copyFile(join(pdfRoot, 'legacy/build/pdf.worker.min.mjs'), join(pdfOutput, 'pdf.worker.min.mjs'));
for (const folder of ['cmaps', 'standard_fonts', 'wasm']) await cp(join(pdfRoot, folder), join(pdfOutput, folder), { recursive: true });
console.log(`Copied the PDF reader files to ${pdfOutput}`);
