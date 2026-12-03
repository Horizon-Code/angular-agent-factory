import type { Routes } from '@angular/router';
import { loadRemoteRoutes } from '@sandbox/shared-ui';
import type { RemoteEntryMeta } from '../manifest-file';

/** Routes come from the manifest: adding an area is configuration, not code (routing ownership). */
export function routesFromManifest(entries: readonly RemoteEntryMeta[]): Routes {
  return entries.map((e) => ({
    path: e.path,
    title: e.label,
    loadChildren: () => loadRemoteRoutes({ remoteName: e.name, area: e.label }),
  }));
}
