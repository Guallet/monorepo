import type { TFunction } from 'i18next';
import { describe, expect, it } from 'vitest';
import {
  EMPTY_DEVELOPER_APP_FORM,
  parseRedirectUris,
  toCreateRequest,
  toFormValues,
  toUpdateRequest,
  validateDeveloperAppForm,
} from './developerAppForm';

const t = ((key: string) => key) as unknown as TFunction;

const VALID = {
  ...EMPTY_DEVELOPER_APP_FORM,
  name: '  Budget sync ',
  redirectUris:
    'https://app.example.com/cb\n\n  https://app.example.com/cb2  \n',
  homepageUrl: 'https://app.example.com',
};

describe('developer app form', () => {
  it('reads one redirect URI per line, ignoring blanks and repeats', () => {
    expect(parseRedirectUris('a:/x\n\n a:/x \nb:/y')).toEqual(['a:/x', 'b:/y']);
  });

  it('builds a create request, clearing empty URLs', () => {
    expect(toCreateRequest(VALID)).toEqual({
      name: 'Budget sync',
      type: 'confidential',
      redirectUris: [
        'https://app.example.com/cb',
        'https://app.example.com/cb2',
      ],
      homepageUrl: 'https://app.example.com',
      privacyPolicyUrl: null,
      termsUrl: null,
    });
  });

  it('sends only what changed in an update, and never the type', () => {
    const app = {
      clientId: 'c',
      name: 'Budget sync',
      type: 'public' as const,
      redirectUris: ['https://app.example.com/cb'],
      homepageUrl: 'https://app.example.com',
      privacyPolicyUrl: 'https://app.example.com/privacy',
      termsUrl: null,
      createdAt: '',
      updatedAt: '',
    };
    expect(toUpdateRequest(VALID, app)).toEqual({
      redirectUris: [
        'https://app.example.com/cb',
        'https://app.example.com/cb2',
      ],
      privacyPolicyUrl: null,
    });
    expect(toUpdateRequest(toFormValues(app), app)).toEqual({});
  });

  it('round-trips an app into form values', () => {
    expect(
      toFormValues({
        clientId: 'c',
        name: 'CLI',
        type: 'public',
        redirectUris: ['http://127.0.0.1:8765/cb', 'com.example:/cb'],
        homepageUrl: null,
        privacyPolicyUrl: 'https://example.com/privacy',
        termsUrl: null,
        createdAt: '',
        updatedAt: '',
      }),
    ).toEqual({
      name: 'CLI',
      type: 'public',
      redirectUris: 'http://127.0.0.1:8765/cb\ncom.example:/cb',
      homepageUrl: '',
      privacyPolicyUrl: 'https://example.com/privacy',
      termsUrl: '',
    });
  });

  it('accepts a valid form', () => {
    expect(validateDeveloperAppForm(VALID, t)).toEqual({});
  });

  it('flags a missing name and redirect URIs', () => {
    expect(
      Object.keys(validateDeveloperAppForm(EMPTY_DEVELOPER_APP_FORM, t)),
    ).toEqual(['name', 'redirectUris']);
  });

  it('flags lines that are not URIs and app URLs without https', () => {
    expect(
      Object.keys(
        validateDeveloperAppForm(
          {
            ...VALID,
            redirectUris: 'not a uri',
            termsUrl: 'http://app.example.com/terms',
          },
          t,
        ),
      ),
    ).toEqual(['redirectUris', 'termsUrl']);
  });

  it('flags more than ten redirect URIs', () => {
    const redirectUris = Array.from(
      { length: 11 },
      (_, i) => `https://app.example.com/${i}`,
    ).join('\n');
    expect(
      Object.keys(validateDeveloperAppForm({ ...VALID, redirectUris }, t)),
    ).toEqual(['redirectUris']);
  });
});
