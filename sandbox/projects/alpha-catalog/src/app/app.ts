import { Component } from '@angular/core';
import { lineTotal } from '@sandbox/alpha-domain';
import { Badge } from '@sandbox/shared-ui';

@Component({
  selector: 'app-catalog',
  imports: [Badge],
  template: `<ui-badge [label]="'catalog line ' + line" />`,
})
export class App {
  protected readonly line = lineTotal(2, 990);
}
