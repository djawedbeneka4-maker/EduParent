import AdmZip from 'adm-zip';
import path from 'path';
import fs from 'fs';

const rootDir = import.meta.dirname ? path.resolve(import.meta.dirname, '..') : process.cwd();
const zipDest = path.resolve(
  rootDir,
  '.aistudio/artifacts/brain/42a04fb6-b07e-4a69-a928-77fa480ddf45/EduParent-latest.zip',
);

fs.mkdirSync(path.dirname(zipDest), { recursive: true });

const zip = new AdmZip();

const excludeDirs = new Set([
  'node_modules',
  'dist',
  'build',
  'coverage',
  '.git',
  '.playwright-cli',
  '.vercel',
  '.aistudio',
]);
const excludeFiles = new Set([
  '.env',
  '.env.local',
  '.env.production',
  '.env.development',
  '.env.test',
  '.DS_Store',
]);

function shouldExcludeFile(name: string): boolean {
  if (excludeFiles.has(name)) return true;
  if (name.startsWith('.env') && name !== '.env.example') return true;
  if (
    name.endsWith('.zip') ||
    name.endsWith('.tar.gz') ||
    name.endsWith('.log') ||
    name.startsWith('.ep_')
  ) {
    return true;
  }
  return false;
}

function addRecursive(dir: string, zipFolder: string) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (excludeDirs.has(entry.name)) continue;
      addRecursive(fullPath, path.posix.join(zipFolder, entry.name));
    } else if (entry.isFile()) {
      if (shouldExcludeFile(entry.name)) continue;
      const fileBuffer = fs.readFileSync(fullPath);
      zip.addFile(path.posix.join(zipFolder, entry.name), fileBuffer);
    }
  }
}

addRecursive(rootDir, '');
zip.writeZip(zipDest);

const stat = fs.statSync(zipDest);
console.log(`Successfully created EduParent-latest.zip (${stat.size} bytes / ${(stat.size / (1024 * 1024)).toFixed(2)} MB) at ${zipDest}`);
