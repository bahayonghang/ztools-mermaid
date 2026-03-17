import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(scriptDir, '..');
const distDir = path.join(rootDir, 'dist');
const rootManifestPath = path.join(rootDir, 'plugin.json');
const sourcePreloadPath = path.join(rootDir, 'src', 'preload.js');
const distPreloadPath = path.join(distDir, 'preload.js');
const sourceLogoPath = path.join(rootDir, 'assets', 'logo.png');
const distLogoPath = path.join(distDir, 'assets', 'logo.png');

const requireFile = (filePath) => {
  if (!existsSync(filePath)) {
    throw new Error(`Required file not found: ${path.relative(rootDir, filePath)}`);
  }
};

requireFile(rootManifestPath);
requireFile(sourcePreloadPath);
requireFile(sourceLogoPath);
requireFile(path.join(distDir, 'index.html'));

const rootManifest = JSON.parse(readFileSync(rootManifestPath, 'utf8'));
const distManifest = structuredClone(rootManifest);

for (const field of ['main', 'preload', 'logo']) {
  if (typeof distManifest[field] === 'string' && distManifest[field].startsWith('dist/')) {
    distManifest[field] = distManifest[field].slice('dist/'.length);
  }
}

mkdirSync(path.dirname(distPreloadPath), { recursive: true });
mkdirSync(path.dirname(distLogoPath), { recursive: true });

copyFileSync(sourcePreloadPath, distPreloadPath);
copyFileSync(sourceLogoPath, distLogoPath);
writeFileSync(path.join(distDir, 'plugin.json'), `${JSON.stringify(distManifest, null, 2)}\n`);

const artifactReport = {
  generatedAt: new Date().toISOString(),
  distManifest: 'dist/plugin.json',
  copiedFiles: ['dist/preload.js', 'dist/assets/logo.png'],
  manifestPaths: {
    root: {
      main: rootManifest.main,
      preload: rootManifest.preload,
      logo: rootManifest.logo,
    },
    dist: {
      main: distManifest.main,
      preload: distManifest.preload,
      logo: distManifest.logo,
    },
  },
};

writeFileSync(
  path.join(distDir, 'build-artifact-report.json'),
  `${JSON.stringify(artifactReport, null, 2)}\n`
);

console.log('Prepared ZTools package artifacts in dist/.');
