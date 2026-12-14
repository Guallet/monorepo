// Must stay the first import: AppModule validates configuration on import.
import './openapi-placeholder-env';
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../app.module';
import { createOpenApiDocument } from './openapi-document';

/**
 * Writes the OpenAPI document to disk without starting the server.
 *
 * `preview: true` resolves the module graph but instantiates no providers, so
 * no database, Redis or third-party connection is opened.
 *
 * Usage: node dist/openapi/generate-openapi.js [output-path]
 */
async function generate() {
  const output = resolve(process.argv[2] ?? 'openapi.json');
  const app = await NestFactory.create(AppModule, {
    preview: true,
    logger: ['error'],
  });
  const document = createOpenApiDocument(app);
  writeFileSync(output, `${JSON.stringify(document, null, 2)}\n`);
  await app.close();
  console.log(`OpenAPI document written to ${output}`);
}

void generate();
