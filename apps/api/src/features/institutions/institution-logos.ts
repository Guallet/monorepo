import { join } from 'node:path';
import express, { type RequestHandler } from 'express';
import helmet from 'helmet';
import { trimTrailingSlashes } from 'src/configuration';

/** Path of the logos of the shared institutions, as `image_src` stores it. */
export const LOGOS_PATH = '/institution-logos';
export const LOGOS_DIR = join(__dirname, 'logos');

/** Serves the logos without authentication: they are the same for everyone. */
export function serveInstitutionLogos(app: {
  use: (path: string, ...handlers: RequestHandler[]) => unknown;
}) {
  app.use(
    LOGOS_PATH,
    // The webapp shows them from another origin.
    helmet.crossOriginResourcePolicy({ policy: 'cross-origin' }),
    express.static(LOGOS_DIR, { index: false, maxAge: '1d' }),
  );
}

/** Full URL of an image this API serves. Images users set have one already. */
export function publicImageUrl(imageSrc?: string | null) {
  if (!imageSrc?.startsWith(`${LOGOS_PATH}/`)) return imageSrc;
  return `${trimTrailingSlashes(process.env.BETTER_AUTH_BASE_URL ?? '')}${imageSrc}`;
}
