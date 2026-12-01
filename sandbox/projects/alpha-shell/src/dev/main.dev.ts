// Development bootstrap: the only production-side file allowed to use test support.
import { bootstrapApplication } from '@angular/platform-browser';
import { fakeUnitPriceMinor } from '@sandbox/alpha-testing';
import { App } from '../app/app';

console.info(`dev bootstrap with a fake price of ${fakeUnitPriceMinor}`);
bootstrapApplication(App).catch((err: unknown) => console.error(err));
