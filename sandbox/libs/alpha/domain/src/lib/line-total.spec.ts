import { lineTotal } from './line-total';

// Specs may use test tooling: the domain-purity lint ignores them.
export const fixture = { quantity: 2, unitPriceMinor: 100 };
export const expected = lineTotal(fixture.quantity, fixture.unitPriceMinor);
import { signal } from '@angular/core';
export const allowedInSpecs = signal(0);
