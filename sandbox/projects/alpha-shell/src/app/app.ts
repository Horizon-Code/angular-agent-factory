import { Component } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';
import { lineTotal } from '@sandbox/alpha-domain';
import { Badge } from '@sandbox/shared-ui';

/** Level 2 layout: the area's own navigation, and the outlet for its products. */
@Component({
  selector: 'app-alpha',
  imports: [Badge, RouterLink, RouterOutlet],
  template: `<ui-badge [label]="'total ' + total" /> <a routerLink="catalog">Catalog</a> <router-outlet />`,
})
export class App {
  protected readonly total = lineTotal(3, 250);
}
