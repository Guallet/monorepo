import { readdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';

/**
 * Saves the image of an institution and removes the ones that earlier imports
 * saved in another format, so that only the current image is left.
 */
export async function saveImage(dir, name, extension, bytes) {
  const filename = `${name}${extension}`;
  await writeFile(path.join(dir, filename), bytes);
  for (const file of await readdir(dir))
    if (file !== filename && path.parse(file).name === name)
      await rm(path.join(dir, file));
  return filename;
}
