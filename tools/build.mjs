import fs from 'node:fs';
import path from 'node:path';

// The public homepage is a verbatim copy of src/hear3-entry.html.
const ROOT = path.resolve(import.meta.dirname, '..');
const read = file => fs.readFileSync(path.join(ROOT, file), 'utf8');
const entry = read('src/hear3-entry.html');
if (!entry.startsWith('<!doctype html>') || !entry.trimEnd().endsWith('</html>')) throw Error('Primary entry HTML is incomplete');

if (process.argv.includes('--check')) {
  if (entry !== read('index.html')) {
    console.error('index.html differs from src/hear3-entry.html. Run npm run build and commit it.');
    process.exitCode = 1;
  } else {
    console.log('Verified: the Hear homepage is byte-identical to src/hear3-entry.html.');
  }
} else {
  fs.writeFileSync(path.join(ROOT, 'index.html'), entry, 'utf8');
  console.log('Built the single public Hear application.');
}
