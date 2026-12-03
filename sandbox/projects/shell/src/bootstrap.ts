import type { NativeFederationResult } from '@angular-architects/native-federation';
import { provideRouter } from '@angular/router';
import { bootstrapApplication } from '@angular/platform-browser';
import { provideZonelessChangeDetection } from '@angular/core';
import { FEDERATION } from '@sandbox/shared-contracts';
import { App } from './app/app';
import type { RemoteEntryMeta } from './manifest-file';
import { routesFromManifest } from './app/routes-manifest';

export function bootstrap(federation: NativeFederationResult, entries: readonly RemoteEntryMeta[]) {
  return bootstrapApplication(App, {
    providers: [
      provideZonelessChangeDetection(),
      provideRouter([...routesFromManifest(entries), { path: '**', redirectTo: '' }]),
      { provide: FEDERATION, useValue: federation },
    ],
  });
}
