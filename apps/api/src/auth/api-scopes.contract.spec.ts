import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { Controller, Get, RequestMethod } from '@nestjs/common';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { API_SCOPES_KEY, ApiScopes } from './api-scopes.decorator';

/**
 * Every route that accepts tokens, with the scopes it requires. Any route not
 * listed here must stay session-only. Change this table only together with
 * the scope table in docs/external-apps.md, and never add routes that manage
 * authentication, OAuth apps, consents, personal tokens, credentials or the
 * account itself.
 */
/** The five list/get/create/update/delete routes of a resource. */
function crudRoutes(path: string, scope: string): Record<string, string[]> {
  const read = [`${scope}:read`];
  const write = [`${scope}:write`];
  return {
    [`GET /${path}`]: read,
    [`GET /${path}/:id`]: read,
    [`POST /${path}`]: write,
    [`PATCH /${path}/:id`]: write,
    [`DELETE /${path}/:id`]: write,
  };
}

const TOKEN_ROUTES: Record<string, string[]> = {
  ...crudRoutes('accounts', 'accounts'),
  'DELETE /accounts/:id': ['accounts:write', 'transactions:write'],
  'GET /accounts/:id/transactions': ['accounts:read', 'transactions:read'],
  'GET /accounts/:id/charts': ['accounts:read'],

  ...crudRoutes('budgets', 'budgets'),
  'GET /budgets/:id/transactions': ['budgets:read', 'transactions:read'],

  ...crudRoutes('categories', 'categories'),
  ...crudRoutes('institutions', 'institutions'),
  ...crudRoutes('regular-payments', 'budgets'),
  ...crudRoutes('saving-goals', 'budgets'),

  ...crudRoutes('properties', 'properties'),
  'PUT /properties/:id/valuations/:date': ['properties:write'],
  'DELETE /properties/:id/valuations/:date': ['properties:write'],

  'GET /reports/cashflow': ['reports:read'],
  'GET /reports/money-flow': ['reports:read'],

  ...crudRoutes('rules', 'categories'),
  'GET /rules/fields': ['categories:read'],
  'GET /rules/limits': ['categories:read'],
  'GET /rules/evaluate/:id': ['categories:read', 'transactions:read'],
  'POST /rules/reorder': ['categories:write'],
  'POST /rules/:id/conditions/reorder': ['categories:write'],

  ...crudRoutes('transactions', 'transactions'),
  'GET /transactions/inbox': ['transactions:read', 'categories:read'],

  'GET /users': ['profile', 'email'],
  'GET /users/settings': ['profile'],
};

type Constructor = abstract new (...args: never[]) => object;

const joinPath = (...parts: string[]) =>
  '/' +
  parts
    .map((part) => part.replace(/^\/+|\/+$/g, ''))
    .filter(Boolean)
    .join('/');

/** Nest accepts one path or several, for controllers and for handlers. */
const toPaths = (path: string | string[]): string[] => [path].flat();

const SOURCE_ROOT = join(__dirname, '..');

/** Loads every controller module, so a new controller is checked too. */
async function loadControllerModules(): Promise<Record<string, unknown>[]> {
  const files = readdirSync(SOURCE_ROOT, { recursive: true })
    .map(String)
    .filter((file) => file.endsWith('.controller.ts'));
  return Promise.all(
    files.map(
      (file) =>
        import(join(SOURCE_ROOT, file)) as Promise<Record<string, unknown>>,
    ),
  );
}

/** Every route of every controller in the API, with its required scopes. */
function collectRoutes(
  modules: Record<string, unknown>[],
): Map<string, string[] | undefined> {
  const routes = new Map<string, string[] | undefined>();

  for (const exports of modules) {
    for (const value of Object.values(exports)) {
      if (typeof value !== 'function') continue;
      const controller = value as Constructor;
      const basePath = Reflect.getMetadata(PATH_METADATA, controller) as
        | string
        | string[]
        | undefined;
      if (basePath === undefined) continue;

      const prototype = controller.prototype as Record<string, unknown>;
      for (const name of Object.getOwnPropertyNames(prototype)) {
        const handler = prototype[name];
        if (name === 'constructor' || typeof handler !== 'function') continue;
        const path = Reflect.getMetadata(PATH_METADATA, handler) as
          | string
          | string[]
          | undefined;
        if (path === undefined) continue;
        const method = Reflect.getMetadata(METHOD_METADATA, handler) as
          | RequestMethod
          | undefined;
        const scopes = Reflect.getMetadata(API_SCOPES_KEY, handler) as
          | string[]
          | undefined;
        for (const base of toPaths(basePath)) {
          for (const alias of toPaths(path)) {
            routes.set(
              `${RequestMethod[method ?? RequestMethod.GET]} ${joinPath(base, alias)}`,
              scopes,
            );
          }
        }
      }
    }
  }
  return routes;
}

describe('API token scopes', () => {
  let routes: Map<string, string[] | undefined>;

  beforeAll(async () => {
    routes = collectRoutes(await loadControllerModules());
  });

  it('finds the controllers', () => {
    expect(routes.size).toBeGreaterThan(Object.keys(TOKEN_ROUTES).length);
    expect(routes.has('POST /personal-tokens')).toBe(true);
  });

  it('finds every alias of a controller and a handler', () => {
    @Controller(['things', 'old-things'])
    class AliasedController {
      @ApiScopes('accounts:read')
      @Get(['', 'all'])
      list() {}
    }

    expect(collectRoutes([{ AliasedController }])).toEqual(
      new Map(
        [
          'GET /things',
          'GET /things/all',
          'GET /old-things',
          'GET /old-things/all',
        ].map((route) => [route, ['accounts:read']]),
      ),
    );
  });

  it('opens exactly the reviewed routes, with their scopes', () => {
    const opened = Object.fromEntries(
      [...routes]
        .filter(([, scopes]) => scopes !== undefined)
        .map(([route, scopes]) => [route, scopes]),
    );
    expect(opened).toEqual(TOKEN_ROUTES);
  });

  it.each([
    'POST /users',
    'PATCH /users',
    'DELETE /users',
    'PATCH /users/settings',
    'GET /personal-tokens',
    'POST /personal-tokens',
    'DELETE /personal-tokens/:id',
    'GET /developer/apps',
    'POST /developer/apps',
    'PATCH /developer/apps/:clientId',
    'POST /developer/apps/:clientId/secret',
    'DELETE /developer/apps/:clientId',
    'GET /connected-apps',
    'DELETE /connected-apps',
    'POST /categories/seed',
    'GET /accounts/:id/connection',
    'POST /data/export',
    'POST /data/import',
    'GET /openbanking/connections',
    'GET /ai/provider-connections',
    'POST /ai/chat/sessions/:id/messages',
    'GET /decision-connections',
    'GET /notifications',
  ])('keeps %s session-only', (route) => {
    expect(routes.has(route)).toBe(true);
    expect(routes.get(route)).toBeUndefined();
  });
});
