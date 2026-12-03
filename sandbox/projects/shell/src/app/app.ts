import { Component, signal } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';
import { PLATFORM_CONTEXT } from '@sandbox/shared-contracts';
import { on } from '@sandbox/shared-util';
import { Badge } from '@sandbox/shared-ui';

@Component({
  selector: 'app-root',
  imports: [Badge, RouterLink, RouterOutlet],
  // The shell owns the platform context; micro-frontends only read it.
  providers: [{ provide: PLATFORM_CONTEXT, useValue: { language: signal('en').asReadonly() } }],
  template: `
    <header><ui-badge label="shell" /> <a routerLink="/alpha">Alpha</a></header>
    <main><router-outlet /></main>
  `,
})
export class App {
  // The shell handles platform requests only.
  private readonly stop = on('shell:toast', () => undefined);
}
