#!/usr/bin/env node

import { createHash } from 'node:crypto';
import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import {
  CHANNEL_SUFFIXES,
  NETWORKS,
  PLACEHOLDER_LOGO_OF,
} from './merge-rules.mjs';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const CATALOGUE_DIR = path.join(SCRIPT_DIR, '../../assets/institutions');
const SEEDS_DIR = path.join(SCRIPT_DIR, '../../apps/api/src/database/seeds');

// Never change it: institution IDs, which accounts refer to, derive from it.
const ID_NAMESPACE = '6f0f3c1e-52f5-4b0e-9d0b-6a3f1f0f7c55';

const byText = (a, b) => (a < b ? -1 : Number(a > b));

/** Name-based UUID (version 8, with SHA-256), so the same institution always gets the same ID. */
function institutionId(slug) {
  const hash = createHash('sha256')
    .update(Buffer.from(ID_NAMESPACE.replaceAll('-', ''), 'hex'))
    .update(slug)
    .digest()
    .subarray(0, 16);
  hash[6] = (hash[6] & 0x0f) | 0x80;
  hash[8] = (hash[8] & 0x3f) | 0x80;
  return hash
    .toString('hex')
    .replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5');
}

/** Same slug for names that differ only in case, accents or punctuation. */
function slugOf(name) {
  return name
    .replaceAll('ß', 'ss')
    .replaceAll(/[øØ]/g, 'o')
    .replaceAll(/[æÆ]/g, 'ae')
    .replaceAll(/[łŁ]/g, 'l')
    .replaceAll('&', ' and ')
    .normalize('NFKD')
    .replaceAll(/\p{M}/gu, '')
    .toLowerCase()
    .replaceAll(/[^a-z0-9]+/g, '-')
    .replaceAll(/^-|-$/g, '');
}

/** Extension from the content: the provider's own ones are often wrong. */
function imageExtension(bytes) {
  const head = bytes.subarray(0, 12).toString('latin1');
  if (head.startsWith('\x89PNG')) return '.png';
  if (head.startsWith('\xff\xd8\xff')) return '.jpg';
  if (head.startsWith('RIFF') && head.endsWith('WEBP')) return '.webp';
  if (head.slice(4) === 'ftypavif') return '.avif';
  throw new Error(`Unknown image format: ${JSON.stringify(head)}`);
}

async function readRecords(inputDir) {
  const records = new Map();
  for (const country of (await readdir(inputDir)).sort(byText)) {
    const dir = path.join(inputDir, country);
    const images = new Map(
      (await readdir(path.join(dir, 'images'))).map((file) => [
        path.parse(file).name,
        path.join(dir, 'images', file),
      ]),
    );
    const institutions = JSON.parse(
      await readFile(path.join(dir, 'institutions.json'), 'utf8'),
    );
    for (const { id, name, logo, countries } of institutions) {
      if (records.has(id)) continue;
      const file = images.get(id);
      const image = file ? await readFile(file) : null;
      records.set(id, {
        id,
        name: name.trim().replaceAll(/\s+/g, ' ').replaceAll('´', "'"),
        logo,
        countries,
        image,
        imageHash: image && createHash('sha256').update(image).digest('hex'),
      });
    }
  }
  return records;
}

/** `Barclays Business` and `Bank Austria - BusinessNet` without the ending. */
function withoutChannel(name) {
  const suffix = CHANNEL_SUFFIXES.find((ending) =>
    name.toLowerCase().endsWith(` ${ending}`),
  );
  if (!suffix) return name;
  const words = name.slice(0, -suffix.length).trimEnd();
  return withoutChannel(
    words.endsWith(' -') ? words.slice(0, -1).trimEnd() : words,
  );
}

function canonicalName(record, networks) {
  const network = networks.find(
    ({ countries, match, except, logoHashes }) =>
      (!countries || record.countries.some((c) => countries.includes(c))) &&
      !except?.test(record.name) &&
      (match.test(record.name) || logoHashes.has(record.imageHash)),
  );
  if (network) return network.name;

  return withoutChannel(record.name);
}

/** The logo most members use; on a tie, the first one by provider ID. */
function chooseLogo(members, placeholderHash) {
  const uses = new Map();
  for (const member of members) {
    if (!member.image || member.imageHash === placeholderHash) continue;
    const use = uses.get(member.imageHash) ?? { member, count: 0 };
    use.count += 1;
    uses.set(member.imageHash, use);
  }
  return [...uses.values()].sort((a, b) => b.count - a.count)[0]?.member;
}

function dedupe(records) {
  const hashOf = (id) => {
    const hash = records.get(id)?.imageHash;
    if (!hash) throw new Error(`merge-rules.mjs needs the logo of ${id}.`);
    return hash;
  };
  const placeholderHash = hashOf(PLACEHOLDER_LOGO_OF);
  const networks = NETWORKS.map((network) => ({
    ...network,
    logoHashes: new Set((network.sameLogoAs ?? []).map(hashOf)),
  }));

  const logoOf = new Map(
    NETWORKS.filter((network) => network.logoOf).map((network) => [
      network.name,
      records.get(network.logoOf),
    ]),
  );
  if ([...logoOf.values()].some((record) => !record?.image))
    throw new Error('merge-rules.mjs needs a logo that is missing.');

  const groups = new Map();
  for (const record of [...records.values()].sort((a, b) =>
    byText(a.id, b.id),
  )) {
    const name = canonicalName(record, networks);
    const slug = slugOf(name);
    const group = groups.get(slug) ?? { name, slug, members: [] };
    group.members.push(record);
    groups.set(slug, group);
  }

  return [...groups.values()]
    .sort((a, b) => byText(a.slug, b.slug))
    .map(({ name, slug, members }) => {
      const logo = logoOf.get(name) ?? chooseLogo(members, placeholderHash);
      return {
        id: institutionId(slug),
        name,
        countries: [...new Set(members.flatMap((m) => m.countries))].sort(
          byText,
        ),
        logoUrl: logo?.logo ?? null,
        image: logo ? `${slug}${imageExtension(logo.image)}` : null,
        providerRecords: Object.fromEntries(members.map((m) => [m.id, m.name])),
        imageBytes: logo?.image,
      };
    });
}

async function writeCatalogue(institutions) {
  const imageDir = path.join(CATALOGUE_DIR, 'images');
  await rm(imageDir, { recursive: true, force: true });
  await mkdir(imageDir, { recursive: true });
  for (const { image, imageBytes } of institutions) {
    if (image) await writeFile(path.join(imageDir, image), imageBytes);
  }
  const catalogue = institutions.map(({ imageBytes: _, ...rest }) => rest);
  await writeFile(
    path.join(CATALOGUE_DIR, 'institutions.json'),
    `${JSON.stringify(catalogue, null, 2)}\n`,
  );
}

async function writeSeed(institutions, timestamp) {
  const rows = institutions.map(({ id, name, countries, logoUrl }) =>
    JSON.stringify([id, name, logoUrl, countries.join(',')]),
  );
  const source = `// Generated by scripts/nordigen-importer/dedupe.mjs. Do not edit.

export type InstitutionSeed = [
  id: string,
  name: string,
  imageSrc: string | null,
  countries: string,
];

// oxfmt-ignore
export const institutions: InstitutionSeed[] = [
${rows.map((row) => `  ${row},`).join('\n')}
];
`;
  await writeFile(path.join(SEEDS_DIR, `${timestamp}-institutions.ts`), source);
}

const { values } = parseArgs({
  options: {
    input: { type: 'string', default: path.join(SCRIPT_DIR, 'output') },
    seed: { type: 'string' },
  },
});
// A number, so the seed can only be written to the seeds folder.
const seedTimestamp = values.seed && Number(values.seed);
if (values.seed && !Number.isSafeInteger(seedTimestamp))
  throw new Error('--seed must be the timestamp of the migration.');

const records = await readRecords(path.resolve(values.input));
const institutions = dedupe(records);
await writeCatalogue(institutions);
if (seedTimestamp) await writeSeed(institutions, seedTimestamp);
console.log(
  `Merged ${records.size} provider records into ${institutions.length} institutions.`,
);
