import { inject } from '@angular/core';
import type { Routes } from '@angular/router';
import { FEDERATION } from '@sandbox/shared-contracts';
import { RemoteError } from './remote-error';

/** The one helper every host uses to load a remote's `./routes`; a failure becomes an error route. */
export async function loadRemoteRoutes(options: {
  remoteName: string;
  area: string;
  remoteEntry?: () => Promise<string | undefined>;
}): Promise<Routes> {
  const federation = inject(FEDERATION);
  try {
    const entry = options.remoteEntry ? await options.remoteEntry() : undefined;
    const runtime = entry ? await federation.initRemoteEntry(entry, options.remoteName) : federation;
    const module = await runtime.loadRemoteModule<{ routes: Routes }>(options.remoteName, './routes');
    return module.routes;
  } catch (error) {
    console.error(`Remote "${options.remoteName}" failed to load`, error);
    return [{ path: '**', component: RemoteError, data: { area: options.area } }];
  }
}
