import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { RequestMethod } from '@nestjs/common';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { API_SCOPES_KEY } from './api-scopes.decorator';

/**
 * Every route that accepts tokens, with the scopes it requires. Any route not
 * listed here must stay session-only. Change this table only together with
 * the scope table in docs/external-apps.md, and never add routes that manage
 * authentication, OAuth apps, consents, personal tokens, credentials or the
 * account itself.
 */
const TOKEN_ROUTES: Record<string, string[]> = {
  'GET /accounts': ['accounts:read'],
  'POST /accounts': ['accounts:write'],
  'GET /accounts/:id': ['accounts:read'],
  'GET /accounts/:id/transactions': ['accounts:read', 'transactions:read'],
  'GET /accounts/:id/charts': ['accounts:read'],
  'PATCH /accounts/:id': ['accounts:write'],
  'DELETE /accounts/:id': ['accounts:write'],

  'GET /budgets': ['budgets:read'],
  'GET /budgets/:id': ['budgets:read'],
  'GET /budgets/:id/transactions': ['budgets:read', 'transactions:read'],
  'POST /budgets': ['budgets:write'],
  'PATCH /budgets/:id': ['budgets:write'],
  'DELETE /budgets/:id': ['budgets:write'],

  'GET /categories': ['categories:read'],
  'GET /categories/:id': ['categories:read'],
  'POST /categories': ['categories:write'],
  'PATCH /categories/:id': ['categories:write'],
  'DELETE /categories/:id': ['categories:write'],

  'GET /institutions': ['institutions:read'],
  'GET /institutions/:id': ['institutions:read'],
  'POST /institutions': ['institutions:write'],
  'PATCH /institutions/:id': ['institutions:write'],
  'DELETE /institutions/:id': ['institutions:write'],

  'GET /regular-payments': ['budgets:read'],
  'GET /regular-payments/:id': ['budgets:read'],
  'POST /regular-payments': ['budgets:write'],
  'PATCH /regular-payments/:id': ['budgets:write'],
  'DELETE /regular-payments/:id': ['budgets:write'],

  'GET /saving-goals': ['budgets:read'],
  'GET /saving-goals/:id': ['budgets:read'],
  'POST /saving-goals': ['budgets:write'],
  'PATCH /saving-goals/:id': ['budgets:write'],
  'DELETE /saving-goals/:id': ['budgets:write'],

  'GET /reports/cashflow': ['reports:read'],
  'GET /reports/money-flow': ['reports:read'],

  'GET /rules': ['categories:read'],
  'GET /rules/fields': ['categories:read'],
  'GET /rules/limits': ['categories:read'],
  'GET /rules/:id': ['categories:read'],
  'GET /rules/evaluate/:id': ['categories:read', 'transactions:read'],
  'POST /rules': ['categories:write'],
  'PATCH /rules/:id': ['categories:write'],
  'DELETE /rules/:id': ['categories:write'],
  'POST /rules/reorder': ['categories:write'],
  'POST /rules/:id/conditions/reorder': ['categories:write'],

  'GET /transactions': ['transactions:read'],
  'GET /transactions/inbox': ['transactions:read'],
  'GET /transactions/:id': ['transactions:read'],
  'POST /transactions': ['transactions:write'],
  'PATCH /transactions/:id': ['transactions:write'],
  'DELETE /transactions/:id': ['transactions:write'],

  'GET /users': ['profile', 'email'],
  'GET /users/settings': ['profile'],
};

type Constructor = abstract new (...args: never[]) => object;

const joinPath = (...parts: (string | string[] | undefined)[]) =>
  '/' +
  parts
    .map((part) => (Array.isArray(part) ? part[0] : part) ?? '')
    .map((part) => part.replace(/^\/+|\/+$/g, ''))
    .filter(Boolean)
    .join('/');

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
        const route = `${RequestMethod[method ?? RequestMethod.GET]} ${joinPath(basePath, path)}`;
        routes.set(
          route,
          Reflect.getMetadata(API_SCOPES_KEY, handler) as string[] | undefined,
        );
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
