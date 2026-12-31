import path from 'node:path';
import { themes as prismThemes } from 'prism-react-renderer';
import type { Config } from '@docusaurus/types';
import type * as Preset from '@docusaurus/preset-classic';
import type { Options as DocsOptions } from '@docusaurus/plugin-content-docs';

const REPOSITORY_URL = 'https://github.com/Guallet/monorepo';
const REPOSITORY_ROOT = path.resolve(__dirname, '../..');
const SITE_DOCS = path.join(__dirname, 'docs');
const DESIGN_DOCS = path.join(REPOSITORY_ROOT, 'docs');

const toPosix = (file: string) => file.split(path.sep).join('/');

const isInside = (parent: string, file: string) =>
  file.startsWith(parent + path.sep);

/**
 * The design documents in `/docs` are rendered here without a copy, so their
 * links are relative to the repository. A link to a page of this site becomes
 * its route, and any other file becomes a link to GitHub. A broken link in the
 * site's own pages still fails the build.
 */
const resolveRepositoryLink = (sourceFile: string, url: string): string => {
  const source = path.resolve(__dirname, sourceFile);
  if (!isInside(DESIGN_DOCS, source)) {
    throw new Error(`Broken Markdown link "${url}" in ${sourceFile}`);
  }

  const [file, hash] = url.split('#');
  const suffix = hash ? `#${hash}` : '';
  const target = path.resolve(path.dirname(source), file);
  if (isInside(SITE_DOCS, target)) {
    const route = toPosix(path.relative(SITE_DOCS, target));
    return `/${route.replace(/\.mdx?$/, '')}${suffix}`;
  }
  const repositoryPath = toPosix(path.relative(REPOSITORY_ROOT, target));
  return `${REPOSITORY_URL}/blob/develop/${repositoryPath}${suffix}`;
};

const config: Config = {
  title: 'Guallet docs',
  tagline: 'Guides for using, hosting and building on Guallet',
  favicon: 'img/guallet.svg',
  url: 'https://docs.guallet.io',
  baseUrl: '/',
  trailingSlash: false,
  organizationName: 'Guallet',
  projectName: 'monorepo',
  onBrokenLinks: 'throw',
  onBrokenAnchors: 'throw',
  onDuplicateRoutes: 'throw',
  future: {
    v4: true,
    faster: true,
  },
  i18n: {
    defaultLocale: 'en',
    locales: ['en'],
  },
  markdown: {
    format: 'detect',
    mermaid: true,
    hooks: {
      onBrokenMarkdownLinks: ({ sourceFilePath, url }) =>
        resolveRepositoryLink(sourceFilePath, url),
      onBrokenMarkdownImages: 'throw',
    },
  },
  customFields: {
    // Public: it is part of the site's files.
    sentryDsn: process.env.SENTRY_DSN,
  },
  clientModules: ['./src/clientModules/sentry.ts'],
  presets: [
    [
      'classic',
      {
        docs: {
          path: 'docs',
          routeBasePath: '/',
          sidebarPath: './sidebars.ts',
          editUrl: `${REPOSITORY_URL}/edit/develop/apps/docs/`,
        },
        blog: false,
        theme: {
          customCss: './src/css/custom.css',
        },
      } satisfies Preset.Options,
    ],
  ],
  plugins: [
    [
      '@docusaurus/plugin-content-docs',
      {
        id: 'design',
        path: '../../docs',
        routeBasePath: 'design',
        sidebarPath: './sidebarsDesign.ts',
        editUrl: ({ docPath }) =>
          `${REPOSITORY_URL}/edit/develop/docs/${docPath}`,
      } satisfies DocsOptions,
    ],
  ],
  themes: [
    '@docusaurus/theme-mermaid',
    [
      '@easyops-cn/docusaurus-search-local',
      {
        hashed: true,
        indexBlog: false,
        docsRouteBasePath: ['/', 'design'],
        docsDir: ['docs', '../../docs'],
        highlightSearchTermsOnTargetPage: true,
      },
    ],
  ],
  themeConfig: {
    image: 'img/screenshots/dashboard.png',
    colorMode: {
      respectPrefersColorScheme: true,
    },
    docs: {
      sidebar: { hideable: true, autoCollapseCategories: true },
    },
    navbar: {
      title: 'Guallet docs',
      logo: { alt: '', src: 'img/guallet.svg' },
      items: [
        { type: 'docSidebar', sidebarId: 'guide', label: 'User guide' },
        {
          type: 'docSidebar',
          sidebarId: 'selfHosting',
          label: 'Self-hosting',
        },
        { type: 'docSidebar', sidebarId: 'api', label: 'API' },
        {
          type: 'docSidebar',
          sidebarId: 'contributing',
          label: 'Contributing',
        },
        { href: REPOSITORY_URL, label: 'GitHub', position: 'right' },
      ],
    },
    footer: {
      links: [
        {
          title: 'Docs',
          items: [
            { label: 'User guide', to: '/guide/introduction' },
            { label: 'Self-hosting', to: '/self-hosting/overview' },
            { label: 'API', to: '/api/overview' },
            { label: 'Architecture', to: '/architecture/overview' },
          ],
        },
        {
          title: 'Project',
          items: [
            { label: 'Guallet', href: 'https://guallet.io' },
            { label: 'Source code', href: REPOSITORY_URL },
            { label: 'Report a problem', href: `${REPOSITORY_URL}/issues` },
            {
              label: 'Security policy',
              href: `${REPOSITORY_URL}/blob/develop/SECURITY.md`,
            },
          ],
        },
      ],
      copyright: 'Guallet is open source under the Apache 2.0 licence.',
    },
    mermaid: {
      theme: { light: 'neutral', dark: 'neutral' },
    },
    prism: {
      theme: prismThemes.github,
      darkTheme: prismThemes.dracula,
      additionalLanguages: ['bash', 'json', 'ini', 'nginx', 'docker'],
    },
  } satisfies Preset.ThemeConfig,
};

export default config;
