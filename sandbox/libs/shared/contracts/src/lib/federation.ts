import { InjectionToken } from '@angular/core';
import type { NativeFederationResult } from '@angular-architects/native-federation';

/** The one federation runtime, created by the bootstrapped app and handed to every level through DI. */
export const FEDERATION = new InjectionToken<NativeFederationResult>('FEDERATION');
