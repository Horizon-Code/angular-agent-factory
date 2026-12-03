import type { Routes } from '@angular/router';
import { loadRemoteRoutes } from '@sandbox/shared-ui';
import { App } from './app';
import { resolveProductEntry } from './product-manifest';

/** Level 2 — exposed to the root as ./routes, and a host for its products (level 3). */
export const routes: Routes = [
  {
    path: '',
    component: App,
    children: [
      {
        path: 'catalog',
        loadChildren: () => loadRemoteRoutes({ remoteName: 'alpha-catalog', area: 'Catalog', remoteEntry: () => resolveProductEntry('alpha-catalog') }),
      },
    ],
  },
];
