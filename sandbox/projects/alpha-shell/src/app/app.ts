import { Component } from '@angular/core';
import { lineTotal } from '@sandbox/alpha-domain';
import { Badge } from '@sandbox/shared-ui';

@Component({
  selector: 'app-root',
  imports: [Badge],
  template: `<ui-badge [label]="'total ' + total" />`,
})
export class App {
  protected readonly total = lineTotal(3, 250);
}
