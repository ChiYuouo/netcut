import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const PLACEHOLDER = '<YOUR_D1_DATABASE_ID>';
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const databaseId = process.env.D1_DATABASE_ID?.trim();
if (!databaseId) {
  console.error('Error: Missing D1_DATABASE_ID environment variable.');
  process.exit(1);
}

if (!UUID_PATTERN.test(databaseId)) {
  console.error('Error: D1_DATABASE_ID must be a valid UUID (no extra quotes or spaces).');
  process.exit(1);
}

const templatePath = resolve('wrangler.example.jsonc');
const outputPath = resolve('wrangler.jsonc');
const template = readFileSync(templatePath, 'utf8');

if (!template.includes(PLACEHOLDER)) {
  console.error(`Error: Placeholder ${PLACEHOLDER} not found in wrangler.example.jsonc.`);
  process.exit(1);
}

writeFileSync(outputPath, template.replace(PLACEHOLDER, databaseId), 'utf8');
console.log('Generated wrangler.jsonc from wrangler.example.jsonc.');
