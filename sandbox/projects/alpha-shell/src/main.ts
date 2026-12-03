import { initFederation } from '@angular-architects/native-federation';

// Runs only when this micro-frontend is bootstrapped alone. Inside the tree, the
// root shell loads ./routes and this file is never executed.
initFederation({}, { hostRemoteEntry: { url: './remoteEntry.json' } })
  .then((federation) => import('./bootstrap').then((m) => m.bootstrap(federation)))
  .catch((err: unknown) => console.error(err));
