import { copyFile, mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';

const sourceDirectory = resolve('node_modules/pdfjs-dist/legacy/build');
const destinationDirectory = resolve('dist');
const moduleDestinationDirectory = resolve(destinationDirectory, 'node_modules/pdfjs-dist/legacy/build');

await mkdir(destinationDirectory, { recursive: true });
await mkdir(moduleDestinationDirectory, { recursive: true });
await copyFile(resolve(sourceDirectory, 'pdf.worker.mjs'), resolve(destinationDirectory, 'pdf.worker.mjs'));
await copyFile(resolve(sourceDirectory, 'pdf.mjs'), resolve(moduleDestinationDirectory, 'pdf.mjs'));
