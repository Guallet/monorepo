import express from 'express';
import helmet from 'helmet';
import request from 'supertest';
import { InstitutionDto } from './dto/institution.dto';
import { Institution } from './entities/institution.entity';
import { serveInstitutionLogos } from './institution-logos';

describe('Institution logos', () => {
  afterEach(() => vi.unstubAllEnvs());

  const app = express();
  app.use(helmet());
  serveInstitutionLogos(app);

  it('are served to other origins', async () => {
    const response = await request(app)
      .get('/institution-logos/abanca.png')
      .expect(200)
      .expect('Content-Type', 'image/png')
      .expect('Cross-Origin-Resource-Policy', 'cross-origin');

    expect((response.body as Buffer).length).toBeGreaterThan(0);
  });

  it('are the only files served', async () => {
    await request(app).get('/institution-logos/missing.png').expect(404);
    await request(app)
      .get('/institution-logos/..%2finstitution-logos.ts')
      .expect((response) => expect(response.status).toBeGreaterThan(399));
  });

  it('have a full URL in responses', () => {
    vi.stubEnv('BETTER_AUTH_BASE_URL', 'https://api.example.com/');
    const imageOf = (image_src: string | null) =>
      InstitutionDto.fromDomain({ image_src } as Institution).image_src;

    expect(imageOf('/institution-logos/abanca.png')).toBe(
      'https://api.example.com/institution-logos/abanca.png',
    );
    expect(imageOf('https://example.com/own.png')).toBe(
      'https://example.com/own.png',
    );
    expect(imageOf(null)).toBeNull();
  });
});
