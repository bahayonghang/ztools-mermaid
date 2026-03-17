import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(scriptDir, '..');
const reportsDir = path.join(rootDir, 'reports');

const manifestTargets = [
  {
    name: 'root',
    manifestPath: path.join(rootDir, 'plugin.json'),
    baseDir: rootDir,
  },
  {
    name: 'dist',
    manifestPath: path.join(rootDir, 'dist', 'plugin.json'),
    baseDir: path.join(rootDir, 'dist'),
  },
];

const results = [];
let hasErrors = false;

for (const target of manifestTargets) {
  const record = {
    target: target.name,
    manifestPath: path.relative(rootDir, target.manifestPath),
    parsed: false,
    files: {},
  };

  try {
    const manifestRaw = readFileSync(target.manifestPath, 'utf8');
    const manifest = JSON.parse(manifestRaw);
    record.parsed = true;
    record.name = manifest.name;
    record.version = manifest.version;

    for (const field of ['main', 'preload', 'logo']) {
      const value = manifest[field];
      const absolutePath = typeof value === 'string' ? path.join(target.baseDir, value) : '';
      const exists = typeof value === 'string' && existsSync(absolutePath);
      record.files[field] = {
        value,
        exists,
      };

      if (!exists) {
        hasErrors = true;
      }
    }
  } catch (error) {
    hasErrors = true;
    record.error = {
      message: error.message,
      stack: error.stack,
    };
  }

  results.push(record);
}

mkdirSync(reportsDir, { recursive: true });

const validationReport = {
  generatedAt: new Date().toISOString(),
  ok: !hasErrors,
  results,
};

writeFileSync(
  path.join(reportsDir, 'ztools-package-validation.json'),
  `${JSON.stringify(validationReport, null, 2)}\n`
);

if (hasErrors) {
  console.error(JSON.stringify(validationReport, null, 2));
  process.exit(1);
}

console.log('ZTools package validation passed.');
