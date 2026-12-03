import { initFederation } from '@angular-architects/native-federation';
import { readRoutesManifest } from './app/routes-manifest';

// Level 1: the only place where the tree's federation runtime is created.
readRoutesManifest()
  .then((manifest) => initFederation(manifest.federation, { hostRemoteEntry: { url: './remoteEntry.json' } }).then((federation) => ({ manifest, federation })))
  .then(({ manifest, federation }) => import('./bootstrap').then((m) => m.bootstrap(federation, manifest.entries)))
  .catch((err: unknown) => console.error(err));
