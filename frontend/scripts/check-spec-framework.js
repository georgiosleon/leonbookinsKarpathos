#!/usr/bin/env node
/**
 * Lightweight B-LIVE spec framework checks (no deps).
 * Purpose: make spec input/reverse-process predictable and machine-checkable.
 */
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const specDir = path.join(root, 'docs', 'spec-framework');
const manifestPath = path.join(specDir, 'spec-manifest.json');

function fail(msg) {
  console.error(`SPEC CHECK FAIL: ${msg}`);
  process.exitCode = 1;
}
function ok(msg) {
  console.log(`OK: ${msg}`);
}

if (!fs.existsSync(manifestPath)) {
  fail(`Missing manifest: ${manifestPath}`);
  process.exit(1);
}

const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
ok('manifest JSON parsed');

const required = ['framework', 'version', 'artifacts', 'id_conventions', 'source_of_truth_policy'];
for (const k of required) {
  if (!(k in manifest)) fail(`manifest missing key: ${k}`);
}

for (const rel of manifest.artifacts || []) {
  const p = path.join(specDir, rel);
  if (!fs.existsSync(p)) fail(`manifest artifact missing: ${rel}`);
}
ok(`all ${manifest.artifacts?.length ?? 0} manifest artifacts exist`);

// Check bspec IDs
const bspecPath = path.join(specDir, 'bspec', 'booking-domain.bspec.yaml');
const bspec = fs.readFileSync(bspecPath, 'utf8');
const idPatterns = [
  /DOM-ENT-[A-Z0-9-]+/g,
  /RUL-[A-Z0-9-]+/g,
  /WF-[A-Z0-9-]+/g,
  /SCN-[A-Z0-9-]+/g,
  /API-[A-Z0-9-]+/g,
  /UI-SCR-[A-Z0-9-]+/g,
  /UI-CMP-[A-Z0-9-]+/g,
];
const found = new Set();
for (const re of idPatterns) {
  for (const m of bspec.matchAll(re)) found.add(m[0]);
}
for (const must of ['DOM-ENT-BOOKING', 'RUL-BOOKING-003', 'WF-BOOKING-LIFECYCLE', 'SCN-BOOKING-001']) {
  if (!found.has(must)) fail(`bspec missing expected id: ${must}`);
}
ok(`bspec contains expected IDs (${found.size} IDs found)`);

// Check API contract references key endpoints
const api = fs.readFileSync(path.join(specDir, 'api', 'api-contract.md'), 'utf8');
for (const must of ['/api/v1/booking/save', '/api/v1/rooms/{id}/housekeeping', '/api/v1/users/me']) {
  if (!api.includes(must)) fail(`api contract missing endpoint: ${must}`);
}
ok('api contract contains key endpoints');

// Check rule registry JSON
const rules = JSON.parse(fs.readFileSync(path.join(specDir, 'rules', 'rule-registry.json'), 'utf8'));
if (rules.policy?.auto_apply_external_law_changes !== false) {
  fail('rule registry must keep auto_apply_external_law_changes=false');
}
const ruleIds = new Set((rules.rules || []).map(r => r.id));
for (const must of ['RUL-BOOKING-004', 'RUL-TAX-EXT-001']) {
  if (!ruleIds.has(must)) fail(`rule registry missing rule: ${must}`);
}
ok(`rule registry valid (${ruleIds.size} rules)`);

// Check UI contract has screens and roles
const ui = fs.readFileSync(path.join(specDir, 'ui', 'ui-contracts.yaml'), 'utf8');
for (const must of ['UI-SCR-BOOKINGS', 'UI-SCR-DASHBOARD', 'UI-CMP-HOUSEKEEPING']) {
  if (!ui.includes(must)) fail(`ui contracts missing: ${must}`);
}
ok('ui contracts contain key screens/components');

// Check reverse/forward workflow docs
for (const rel of ['workflow/end-to-end-workflow.md', 'workflow/reverse-engineering.md']) {
  const t = fs.readFileSync(path.join(specDir, rel), 'utf8');
  if (t.length < 200) fail(`${rel} looks too small`);
}
ok('workflow docs present');

if (process.exitCode) {
  console.error('Spec framework checks failed.');
} else {
  console.log('Spec framework checks passed.');
}
