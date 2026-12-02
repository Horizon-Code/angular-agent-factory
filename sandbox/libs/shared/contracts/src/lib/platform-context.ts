import { InjectionToken, type Signal } from '@angular/core';

/** Written only by the shell; micro-frontends read. No domain data. */
export interface PlatformContext {
  readonly language: Signal<string>;
}

export const PLATFORM_CONTEXT = new InjectionToken<PlatformContext>('PLATFORM_CONTEXT');
