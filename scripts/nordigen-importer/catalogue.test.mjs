import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { dedupe, readRecords } from './catalogue.mjs';

const png = (content) => Buffer.from(`\x89PNG${content}`, 'latin1');
const rules = {
  CHANNEL_SUFFIXES: ['business'],
  NETWORKS: [],
  PLACEHOLDER_LOGO_OF: 'PLACEHOLDER',
};
const bank = (id, name, countries) => ({
  id,
  name,
  countries,
  logo: `https://logos.test/${countries[0]}/${id}`,
});

describe('Institution catalogue', () => {
  let dir;
  let warnings;

  /** Writes a country folder as import.mjs does. */
  async function country(code, institutions, images) {
    await mkdir(path.join(dir, code, 'images'), { recursive: true });
    await writeFile(
      path.join(dir, code, 'institutions.json'),
      JSON.stringify(institutions),
    );
    for (const [file, bytes] of Object.entries(images))
      await writeFile(path.join(dir, code, 'images', file), bytes);
  }

  beforeEach(async (t) => {
    dir = await mkdtemp(path.join(tmpdir(), 'catalogue-'));
    warnings = [];
    t.mock.method(console, 'warn', (message) => warnings.push(message));
    await country('AA', [bank('PLACEHOLDER', 'Card', ['AA'])], {
      'PLACEHOLDER.png': png('placeholder'),
    });
  });

  afterEach(() => rm(dir, { recursive: true }));

  it('completes a repeated ID with the image of a later country', async () => {
    await country('DE', [bank('SHARED', 'Shared', ['DE'])], {});
    await country('FR', [bank('SHARED', 'Shared', ['FR'])], {
      'SHARED.png': png('shared'),
    });

    const shared = (await readRecords(dir)).get('SHARED');

    assert.deepEqual(shared.countries, ['DE', 'FR']);
    assert.equal(shared.logo, 'https://logos.test/FR/SHARED');
    assert.deepEqual(shared.image.bytes, png('shared'));
  });

  it('keeps an institution whose image format is not supported', async () => {
    await country(
      'DE',
      [
        bank('BAD', 'Bad', ['DE']),
        bank('GOOD', 'Good', ['DE']),
        bank('MIXED', 'Mixed', ['DE']),
        bank('MIXED_BUSINESS', 'Mixed Business', ['DE']),
      ],
      {
        'BAD.bin': Buffer.from('not an image'),
        'GOOD.png': png('good'),
        'MIXED.bin': Buffer.from('not an image'),
        'MIXED_BUSINESS.png': png('mixed'),
      },
    );

    const institutions = dedupe(await readRecords(dir), rules);

    assert.deepEqual(
      institutions.map(({ name, image, logoUrl }) => [name, image, logoUrl]),
      [
        ['Bad', null, null],
        ['Card', null, null],
        ['Good', 'good.png', 'https://logos.test/DE/GOOD'],
        ['Mixed', 'mixed.png', 'https://logos.test/DE/MIXED_BUSINESS'],
      ],
    );
    assert.deepEqual(warnings, [
      'DE/BAD: skipped an image in an unsupported format.',
      'DE/MIXED: skipped an image in an unsupported format.',
    ]);
  });

  it('accepts every image format the importer downloads', async () => {
    const images = {
      avif: Buffer.from('\0\0\0 ftypavif', 'latin1'),
      bmp: Buffer.from('BM'),
      gif: Buffer.from('GIF89a'),
      ico: Buffer.from([0, 0, 1, 0]),
      jpg: Buffer.from([0xff, 0xd8, 0xff]),
      png: png(''),
      svg: Buffer.from('<?xml version="1.0"?>\n<svg></svg>'),
      webp: Buffer.from('RIFF....WEBP'),
    };
    await country(
      'DE',
      Object.keys(images).map((format) => bank(format, format, ['DE'])),
      Object.fromEntries(
        // The provider's extensions are not reliable.
        Object.entries(images).map(([format, bytes]) => [
          `${format}.bin`,
          bytes,
        ]),
      ),
    );

    const records = await readRecords(dir);

    for (const format of Object.keys(images))
      assert.equal(records.get(format).image?.extension, `.${format}`);
    assert.deepEqual(warnings, []);
  });
});
