// Checks the Bruno collection against the committed OpenAPI document: every
// request must name a documented operation, use only documented query
// parameters, and send a body with only documented fields, including every
// required one. Better Auth routes (/auth/*) are not in the document.
//
// Usage: node scripts/check-bruno-collection.mjs [openapi.json] [bruno-dir]
import { readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';

const specPath = process.argv[2] ?? 'openapi.json';
const collectionDir = process.argv[3] ?? 'bruno';
const spec = JSON.parse(readFileSync(specPath, 'utf8'));
const schemas = spec.components?.schemas ?? {};

const resolve = (schema) => {
  let current = schema;
  while (current?.$ref) current = schemas[current.$ref.split('/').pop()];
  return current ?? {};
};

const templates = Object.keys(spec.paths).map((path) => ({
  path,
  pattern: new RegExp(`^${path.replace(/\{[^}]+\}/g, '[^/]+')}$`),
}));

const bruFiles = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) return bruFiles(full);
    return entry.name.endsWith('.bru') ? [full] : [];
  });

// Bruno blocks close with a `}` at the start of a line.
const block = (text, name) =>
  text.match(new RegExp(`^${name} \\{\\n([\\s\\S]*?)\\n\\}`, 'm'))?.[1];

const problems = [];
for (const file of bruFiles(collectionDir)) {
  const text = readFileSync(file, 'utf8');
  const request = text.match(/^(get|post|put|patch|delete) \{\s*url: (\S+)/m);
  if (!request) continue;
  const [, verb, url] = request;
  const name = relative(collectionDir, file);
  const path = url
    .replace('{{baseUrl}}', '')
    .split('?')[0]
    .replace(/\{\{\w+\}\}/g, 'x');
  if (path.startsWith('/auth/')) continue;

  const template = templates.find(({ pattern }) => pattern.test(path));
  const operation = template && spec.paths[template.path][verb];
  if (!operation) {
    problems.push(`${name}: ${verb.toUpperCase()} ${path} is not documented`);
    continue;
  }

  const query = block(text, 'params:query');
  if (query) {
    const allowed = new Set(
      (operation.parameters ?? [])
        .filter((parameter) => parameter.in === 'query')
        .map((parameter) => parameter.name),
    );
    for (const line of query.split('\n')) {
      const key = line.trim().replace(/^~/, '').split(':')[0].trim();
      if (key && !allowed.has(key)) {
        problems.push(`${name}: query parameter "${key}" is not documented`);
      }
    }
  }

  const json = block(text, 'body:json');
  const content = operation.requestBody?.content?.['application/json'];
  if (json === undefined) {
    if (operation.requestBody?.required && content) {
      problems.push(`${name}: the operation requires a JSON body`);
    }
    continue;
  }
  if (!content) {
    problems.push(`${name}: sends a JSON body the operation does not take`);
    continue;
  }
  const body = JSON.parse(json.replace(/\{\{\w+\}\}/g, 'x'));
  const schema = resolve(content.schema);
  const properties = schema.properties ?? {};
  for (const key of Object.keys(body)) {
    if (!(key in properties)) {
      problems.push(`${name}: body field "${key}" is not documented`);
    }
  }
  for (const key of schema.required ?? []) {
    if (!(key in body)) {
      problems.push(`${name}: required body field "${key}" is missing`);
    }
  }
}

if (problems.length > 0) {
  console.error(problems.join('\n'));
  console.error(
    `\n${problems.length} Bruno request(s) do not match ${specPath}.`,
  );
  process.exit(1);
}
console.log(`Bruno collection matches ${specPath}.`);
