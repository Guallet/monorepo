import { readdirSync } from 'node:fs';
import { isUUID } from 'class-validator';
import {
  LOGOS_DIR,
  LOGOS_PATH,
} from 'src/features/institutions/institution-logos';
import { institutions } from './1798600000000-institutions';

describe('Institutions seed', () => {
  it('lists each institution once', () => {
    const ids = institutions.map(([id]) => id);
    const names = institutions.map(([, name]) => name.toLowerCase());

    expect(institutions.length).toBeGreaterThan(0);
    expect(new Set(ids).size).toBe(institutions.length);
    expect(new Set(names).size).toBe(institutions.length);
  });

  it('has valid values', () => {
    for (const [id, name, , countries] of institutions) {
      expect(isUUID(id), name).toBe(true);
      expect(name.trim()).toBe(name);
      expect(name).not.toBe('');
      expect(countries, name).toMatch(/^[A-Z]{2}(,[A-Z]{2})*$/);
    }
  });

  it('uses every logo file once', () => {
    const logos = institutions.flatMap(([, , imageSrc]) => imageSrc ?? []);

    const files = readdirSync(LOGOS_DIR).map((file) => `${LOGOS_PATH}/${file}`);

    expect(logos).toHaveLength(files.length);
    expect(new Set(logos)).toEqual(new Set(files));
  });
});
