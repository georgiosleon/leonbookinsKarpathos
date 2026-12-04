#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(process.cwd(), '..');
const checks = [
  { file: 'README.md', patterns: ['1qaz2wsx3edc', '## Support policy and platforms', 'docs/RELEASE_CHECKLIST.md'] },
  { file: 'docs/backend.md', patterns: ['Flyway', 'ddl-auto=validate', '1qaz2wsx3edc'] },


  { file: 'docs/RELEASE_CHECKLIST.md', patterns: ['Backup/restore drill', 'Upgrade smoke', 'Native-speaker translation review'] },
  { file: 'frontend/src/components/HelpButton.jsx', patterns: ['Supported platforms and support policy', 'Review the support bundle before sharing'] },
];
let failed = false;
for (const { file, patterns } of checks) {
  const text = fs.readFileSync(path.join(root, file), 'utf8');
  for (const pattern of patterns) {
    if (!text.includes(pattern)) {
      console.error(`MISSING ${pattern} in ${file}`);
      failed = true;
    }
  }
}
if (failed) process.exit(1);
console.log('docs/help smoke checks passed');
