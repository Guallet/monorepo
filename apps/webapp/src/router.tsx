// Import the generated route tree
import { createRouter } from '@tanstack/react-router';
import { routeTree } from './routeTree.gen';
import React from 'react';
import PageNotFound from './components/PageNotFound/PageNotFound';
import { RouteError } from './components/RouteError/RouteError';

// Register the router instance for type safety
declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router;
  }
}

// Create a new router instance
export const router = createRouter({
  routeTree,
  // The router's own screens are only in English.
  defaultNotFoundComponent: PageNotFound,
  defaultErrorComponent: RouteError,
});

export const TanStackRouterDevtools = import.meta.env.PROD
  ? () => null // Render nothing in production
  : React.lazy(() =>
      // Lazy load in development
      import('@tanstack/react-router-devtools').then((res) => ({
        default: res.TanStackRouterDevtools,
        // For Embedded Mode
        // default: res.TanStackRouterDevtoolsPanel
      })),
    );
