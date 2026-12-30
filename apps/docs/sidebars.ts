import type { SidebarsConfig } from '@docusaurus/plugin-content-docs';

const sidebars: SidebarsConfig = {
  guide: [
    'guide/introduction',
    'guide/getting-started',
    'guide/dashboard',
    {
      type: 'category',
      label: 'Your money',
      collapsed: false,
      items: [
        'guide/accounts',
        'guide/bank-connections',
        'guide/transactions',
        'guide/categories-and-rules',
        'guide/category-suggestions',
        'guide/properties',
      ],
    },
    {
      type: 'category',
      label: 'Planning',
      collapsed: false,
      items: ['guide/budgets', 'guide/saving-goals', 'guide/subscriptions'],
    },
    {
      type: 'category',
      label: 'Insights',
      collapsed: false,
      items: ['guide/reports', 'guide/ai-assistant', 'guide/calculators'],
    },
    'guide/ai-clients',
    'guide/import-and-export',
    'guide/mobile-app',
    'guide/settings',
    'guide/privacy',
  ],
  selfHosting: [
    'self-hosting/overview',
    'self-hosting/docker',
    'self-hosting/configuration',
    'self-hosting/production',
    'self-hosting/mcp-server',
    'self-hosting/maintenance',
    'self-hosting/troubleshooting',
  ],
  api: [
    'api/overview',
    'api/personal-tokens',
    'api/oauth-apps',
    'api/scopes',
    'api/rate-limits',
    'api/idempotency',
    'api/errors',
    'api/examples',
  ],
  contributing: [
    {
      type: 'category',
      label: 'Contributing',
      collapsed: false,
      items: [
        'contributing/overview',
        'contributing/local-development',
        'contributing/adding-a-feature',
        'contributing/testing',
        'contributing/continuous-integration',
        'contributing/documentation',
      ],
    },
    {
      type: 'category',
      label: 'Architecture',
      collapsed: false,
      items: [
        'architecture/overview',
        'architecture/api',
        'architecture/data-model',
        'architecture/authentication',
        'architecture/background-jobs',
        'architecture/webapp',
        'architecture/mobile',
        'architecture/packages',
        'architecture/security',
      ],
    },
    { type: 'link', label: 'Design documents', href: '/design/external-apps' },
  ],
};

export default sidebars;
