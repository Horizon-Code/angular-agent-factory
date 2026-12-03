import type { NativeFederationResult } from '@angular-architects/native-federation';
import { provideZonelessChangeDetection } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { FEDERATION } from '@sandbox/shared-contracts';
import { Outlet } from '@sandbox/shared-ui';
import { routes } from './app/remote.routes';

export function bootstrap(federation: NativeFederationResult) {
  return bootstrapApplication(Outlet, {
    providers: [provideZonelessChangeDetection(), provideRouter(routes), { provide: FEDERATION, useValue: federation }],
  });
}
