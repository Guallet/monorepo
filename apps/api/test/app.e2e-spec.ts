import request from 'supertest';
import { createTestApp, signUp, type TestApp } from './test-app';

describe('AppController (e2e)', () => {
  let app: TestApp;
  let user: Awaited<ReturnType<typeof signUp>>;

  beforeAll(async () => {
    app = await createTestApp();
    user = await signUp(app);
  });

  afterAll(async () => {
    await user?.remove();
    await app?.close();
  });

  it('GET /me returns the session of the signed-in user', async () => {
    const { body } = await request(app.getHttpServer())
      .get('/me')
      .set('Cookie', user.cookie)
      .expect(200);

    expect(body).toMatchObject({
      session: { user: { id: user.id, email: user.email } },
    });
  });

  it('GET /me returns no session without signing in', async () => {
    const { body } = await request(app.getHttpServer()).get('/me').expect(200);

    expect(body).toEqual({ session: null });
  });
});
