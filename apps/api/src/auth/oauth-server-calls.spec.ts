import {
  isServerCall,
  oauthClientPrivileges,
  oauthResourcePrivileges,
  serverCallHeaders,
} from './oauth-server-calls';

const browserHeaders = () =>
  new Headers({ cookie: '__Secure-better-auth.session_token=abc' });

describe('OAuth server calls', () => {
  it('marks headers for a server-side call and keeps the user’s own', () => {
    const headers = serverCallHeaders(browserHeaders());

    expect(isServerCall(headers)).toBe(true);
    expect(headers.get('cookie')).toBe(
      '__Secure-better-auth.session_token=abc',
    );
  });

  it('does not change the headers it was given', () => {
    const original = browserHeaders();
    serverCallHeaders(original);

    expect(isServerCall(original)).toBe(false);
  });

  it('refuses a marker a browser made up', () => {
    const forged = browserHeaders();
    forged.set('x-guallet-server-call', 'guess');

    expect(isServerCall(forged)).toBe(false);
    expect(isServerCall(undefined)).toBe(false);
  });

  it('replaces a marker the browser sent with the real one', () => {
    const forged = browserHeaders();
    forged.set('x-guallet-server-call', 'guess');

    expect(isServerCall(serverCallHeaders(forged))).toBe(true);
  });

  it('lets browsers only read clients', () => {
    const headers = browserHeaders();

    expect(oauthClientPrivileges({ action: 'read', headers })).toBe(true);
    for (const action of ['create', 'update', 'delete', 'rotate', 'list']) {
      expect(oauthClientPrivileges({ action, headers })).toBe(false);
      expect(
        oauthClientPrivileges({ action, headers: serverCallHeaders(headers) }),
      ).toBe(true);
    }
  });

  it('lets only server-side calls link resources', () => {
    expect(oauthResourcePrivileges({ headers: browserHeaders() })).toBe(false);
    expect(
      oauthResourcePrivileges({ headers: serverCallHeaders(browserHeaders()) }),
    ).toBe(true);
  });
});
