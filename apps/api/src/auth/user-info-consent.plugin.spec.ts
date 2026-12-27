import { SignJWT } from 'jose';
import { hasLiveConsent } from './user-info-consent.plugin';

const tokenWith = (claims: Record<string, unknown>) =>
  new SignJWT(claims)
    .setProtectedHeader({ alg: 'HS256' })
    .sign(new Uint8Array(32));

describe('hasLiveConsent', () => {
  const findOne = vi.fn();

  beforeEach(() => findOne.mockReset());

  it('looks up the consent of the token’s user and app', async () => {
    findOne.mockResolvedValue({ id: 'consent-1' });
    const token = await tokenWith({ sub: 'user-1', azp: 'client-1' });

    await expect(hasLiveConsent(token, { findOne })).resolves.toBe(true);
    expect(findOne).toHaveBeenCalledWith({
      model: 'oauthConsent',
      where: [
        { field: 'userId', value: 'user-1' },
        { field: 'clientId', value: 'client-1' },
      ],
    });
  });

  it('refuses a token once the consent is gone', async () => {
    findOne.mockResolvedValue(null);
    const token = await tokenWith({ sub: 'user-1', azp: 'client-1' });

    await expect(hasLiveConsent(token, { findOne })).resolves.toBe(false);
  });

  it('refuses a JWT that names no user or app', async () => {
    const token = await tokenWith({ sub: 'user-1' });

    await expect(hasLiveConsent(token, { findOne })).resolves.toBe(false);
    expect(findOne).not.toHaveBeenCalled();
  });

  it('leaves opaque tokens to the endpoint', async () => {
    await expect(hasLiveConsent('opaque', { findOne })).resolves.toBe(true);
    expect(findOne).not.toHaveBeenCalled();
  });
});
