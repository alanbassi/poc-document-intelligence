import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cp, mkdtemp, mkdir, readFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const backendDirectory = dirname(dirname(fileURLToPath(import.meta.url)));
const distributionDirectory = join(backendDirectory, 'dist');
const canvasPackages = [
  { spec: '@napi-rs/canvas@1.0.3', directory: 'canvas' },
  { spec: '@napi-rs/canvas-linux-x64-gnu@1.0.3', directory: 'canvas-linux-x64-gnu' },
];
const npmCli = process.env.npm_execpath;
const temporaryDirectory = await mkdtemp(join(tmpdir(), 'poc-lambda-canvas-'));
const packageDirectory = join(distributionDirectory, 'node_modules', '@napi-rs');
const packageLock = JSON.parse(await readFile(join(backendDirectory, 'package-lock.json'), 'utf8'));

if (!npmCli) throw new Error('npm_execpath is required to package Lambda dependencies.');

try {
  await rm(packageDirectory, { recursive: true, force: true });
  await mkdir(packageDirectory, { recursive: true });

  for (const canvasPackage of canvasPackages) {
    const archivesBefore = new Set(await readdir(temporaryDirectory));
    execFileSync(process.execPath, [npmCli, 'pack', canvasPackage.spec, '--pack-destination', temporaryDirectory], {
      cwd: backendDirectory,
      stdio: 'inherit',
    });
    const archive = (await readdir(temporaryDirectory)).find((entry) => !archivesBefore.has(entry) && entry.endsWith('.tgz'));
    if (!archive) throw new Error(`Could not package ${canvasPackage.spec}.`);
    const packageName = canvasPackage.spec.slice(0, canvasPackage.spec.lastIndexOf('@'));
    const expectedIntegrity = packageLock.packages?.[`node_modules/${packageName}`]?.integrity;
    const archiveData = await readFile(join(temporaryDirectory, archive));
    const actualIntegrity = `sha512-${createHash('sha512').update(archiveData).digest('base64')}`;
    if (!expectedIntegrity || actualIntegrity !== expectedIntegrity) throw new Error(`Integrity check failed for ${packageName}.`);

    const extractionDirectory = join(temporaryDirectory, canvasPackage.directory);
    await mkdir(extractionDirectory);
    execFileSync('tar', ['-xzf', join(temporaryDirectory, archive), '-C', extractionDirectory], { cwd: backendDirectory, stdio: 'inherit' });
    await cp(join(extractionDirectory, 'package'), join(packageDirectory, canvasPackage.directory), { recursive: true });
  }
} finally {
  await rm(temporaryDirectory, { recursive: true, force: true });
}
