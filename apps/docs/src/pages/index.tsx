import Link from '@docusaurus/Link';
import useBaseUrl from '@docusaurus/useBaseUrl';
import Heading from '@theme/Heading';
import Layout from '@theme/Layout';
import type { ReactNode } from 'react';
import styles from './index.module.css';

const SECTIONS = [
  {
    title: 'User guide',
    text: 'Accounts, bank connections, budgets, goals and reports, explained screen by screen.',
    to: '/guide/introduction',
  },
  {
    title: 'Self-hosting',
    text: 'Run Guallet on your own server, configure it, and keep it safe and up to date.',
    to: '/self-hosting/overview',
  },
  {
    title: 'API',
    text: 'Read and write your data from a script, or build an app that others can connect.',
    to: '/api/overview',
  },
  {
    title: 'Contributing',
    text: 'Set up the code, learn how it fits together, and add your own feature.',
    to: '/contributing/overview',
  },
];

export default function HomePage(): ReactNode {
  const screenshot = useBaseUrl('/img/screenshots/dashboard.webp');

  return (
    <Layout
      title="Home"
      description="Documentation for Guallet, the free and open-source personal finance manager: user guide, self-hosting, API and architecture."
    >
      <main className="container">
        <header className={styles.hero}>
          <Heading as="h1" className={styles.title}>
            Guallet documentation
          </Heading>
          <p className={styles.lead}>
            Guallet is a free, open-source personal finance manager for the web
            and mobile. Learn to use it, host it yourself, or build on it.
          </p>
          <div className={styles.actions}>
            <Link
              className="button button--primary button--lg"
              to="/guide/getting-started"
            >
              Get started
            </Link>
            <Link
              className="button button--secondary button--lg"
              to="/self-hosting/docker"
            >
              Run it with Docker
            </Link>
          </div>
        </header>
        <ul className={styles.sections}>
          {SECTIONS.map(({ title, text, to }) => (
            <li key={to}>
              <Link className={styles.card} to={to}>
                <Heading as="h2" className={styles.cardTitle}>
                  {title}
                </Heading>
                <p className={styles.cardText}>{text}</p>
              </Link>
            </li>
          ))}
        </ul>
        <img
          className={styles.screenshot}
          src={screenshot}
          alt="The Guallet dashboard with net worth, income, spending, a balance trend and budgets"
          loading="lazy"
        />
      </main>
    </Layout>
  );
}
