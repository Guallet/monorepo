import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

const byText = (a, b) => (a < b ? -1 : Number(a > b));

// Never change it: institution IDs, which accounts refer to, derive from it.
const ID_NAMESPACE = '6f0f3c1e-52f5-4b0e-9d0b-6a3f1f0f7c55';

/** UUID (version 8) from the name: an institution always gets the same ID. */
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

const IMAGE_FORMATS = [
  ['.png', (head) => head.startsWith('\x89PNG')],
  ['.jpg', (head) => head.startsWith('\xff\xd8\xff')],
  ['.gif', (head) => head.startsWith('GIF8')],
  ['.bmp', (head) => head.startsWith('BM')],
  ['.ico', (head) => head.startsWith('\0\0\x01\0')],
  ['.webp', (head) => head.startsWith('RIFF') && head.startsWith('WEBP', 8)],
  ['.avif', (head) => head.startsWith('ftypavif', 4)],
  ['.svg', (head) => /^[^<]*</.test(head) && head.includes('<svg')],
];

/**
 * Extension from the content, because the provider's own ones are often wrong.
 * Undefined when it is no format browsers show.
 */
function imageExtension(bytes) {
  const head = bytes.subarray(0, 1024).toString('latin1');
  return IMAGE_FORMATS.find(([, matches]) => matches(head))?.[0];
}

async function readImage(file, record) {
  if (!file) return null;
  const bytes = await readFile(file);
  const extension = imageExtension(bytes);
  if (extension) {
    const hash = createHash('sha256').update(bytes).digest('hex');
    return { bytes, extension, hash };
  }
  console.warn(`${record}: skipped an image in an unsupported format.`);
  return null;
}

/** Reads the importer's output, one record per provider ID. */
export async function readRecords(inputDir) {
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
      const known = records.get(id);
      // The download of an image can fail in one country and work in another.
      const image =
        known?.image ?? (await readImage(images.get(id), `${country}/${id}`));
      records.set(id, {
        id,
        name:
          known?.name ??
          name.trim().replaceAll(/\s+/g, ' ').replaceAll('´', "'"),
        logo: known?.image ? known.logo : (logo ?? known?.logo),
        countries: [...new Set([...(known?.countries ?? []), ...countries])],
        image,
      });
    }
  }
  return records;
}

/** `Barclays Business` and `Bank Austria - BusinessNet` without the ending. */
function withoutChannel(name, suffixes) {
  const suffix = suffixes.find((ending) =>
    name.toLowerCase().endsWith(` ${ending}`),
  );
  if (!suffix) return name;
  const words = name.slice(0, -suffix.length).trimEnd();
  return withoutChannel(
    words.endsWith(' -') ? words.slice(0, -1).trimEnd() : words,
    suffixes,
  );
}

function canonicalName(record, networks, suffixes) {
  const network = networks.find(
    ({ countries, match, except, logoHashes }) =>
      (!countries || record.countries.some((c) => countries.includes(c))) &&
      !except?.test(record.name) &&
      (match.test(record.name) || logoHashes.has(record.image?.hash)),
  );
  if (network) return network.name;

  return withoutChannel(record.name, suffixes);
}

/** The logo most members use; on a tie, the first one by provider ID. */
function chooseLogo(members, placeholderHash) {
  const uses = new Map();
  for (const member of members) {
    if (!member.image || member.image.hash === placeholderHash) continue;
    const use = uses.get(member.image.hash) ?? { member, count: 0 };
    use.count += 1;
    uses.set(member.image.hash, use);
  }
  return [...uses.values()].sort((a, b) => b.count - a.count)[0]?.member;
}

/** Merges the records that `rules` (see merge-rules.mjs) take as one bank. */
export function dedupe(records, rules) {
  const { NETWORKS, PLACEHOLDER_LOGO_OF } = rules;
  const hashOf = (id) => {
    const hash = records.get(id)?.image?.hash;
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
    const name = canonicalName(record, networks, rules.CHANNEL_SUFFIXES);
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
        image: logo ? `${slug}${logo.image.extension}` : null,
        providerRecords: Object.fromEntries(members.map((m) => [m.id, m.name])),
        imageBytes: logo?.image.bytes,
      };
    });
}
