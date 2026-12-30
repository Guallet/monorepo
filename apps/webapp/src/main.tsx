import './utils/sentry';
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import * as Sentry from '@sentry/react';
import { router } from './router';
import './index.css';
import { captureSignedOAuthQuery } from './features/oauth/models/signedOAuthQuery';

// Before the router can normalise the URL: the signed OAuth query must be
// returned to the authorization server byte for byte.
captureSignedOAuthQuery(globalThis.location);

Sentry.addIntegration(Sentry.tanstackRouterBrowserTracingIntegration(router));

// Original implementation
// ReactDOM.createRoot(document.getElementById("root")!).render(
//   <React.StrictMode>
//     <App />
//   </React.StrictMode>
// );
// End Original implementation

const container = document.getElementById('root');
const root = ReactDOM.createRoot(container!, {
  // Callback called when an error is thrown and not caught by an ErrorBoundary.
  onUncaughtError: Sentry.reactErrorHandler((error, errorInfo) => {
    console.warn('Uncaught error', error, errorInfo.componentStack);
  }),
  // Callback called when React catches an error in an ErrorBoundary.
  onCaughtError: Sentry.reactErrorHandler(),
  // Callback called when React automatically recovers from errors.
  onRecoverableError: Sentry.reactErrorHandler(),
});
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
