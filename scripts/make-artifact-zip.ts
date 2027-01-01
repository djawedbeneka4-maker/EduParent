import AdmZip from 'adm-zip';
import path from 'path';
import fs from 'fs';

const rootDir = process.cwd();
const artifactDir = path.resolve(rootDir, '.aistudio/artifacts/brain/15cc51c6-1ed2-4374-a07f-942acb79c498');
fs.mkdirSync(artifactDir, { recursive: true });
const zipDest = path.resolve(artifactDir, 'EduParent-latest.zip');

const zip = new AdmZip();
const excludeDirs = new Set(['node_modules', 'dist', 'build', 'coverage', '.git', '.playwright-cli', '.vercel', '.aistudio']);
const excludeFiles = new Set(['.env', '.env.local', '.env.production', '.env.development', '.env.test', '.DS_Store']);

function addRecursive(dir: string, zipFolder: string) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (excludeDirs.has(entry.name)) continue;
      addRecursive(fullPath, path.posix.join(zipFolder, entry.name));
    } else if (entry.isFile()) {
      if (excludeFiles.has(entry.name) || (entry.name.startsWith('.env') && entry.name !== '.env.example')) continue;
      if (entry.name.endsWith('.zip') || entry.name.endsWith('.tar.gz') || entry.name.endsWith('.log')) continue;
      const fileBuffer = fs.readFileSync(fullPath);
      zip.addFile(path.posix.join(zipFolder, entry.name), fileBuffer);
    }
  }
}

addRecursive(rootDir, '');
zip.writeZip(zipDest);
const stat = fs.statSync(zipDest);
console.log(`Successfully created artifact ZIP at ${zipDest} (${stat.size} bytes)`);
