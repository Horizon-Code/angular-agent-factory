import { Component } from '@angular/core';
import { isWithinLimit } from '@sandbox/beta-domain';
import { Badge } from '@sandbox/shared-ui';

@Component({
  selector: 'app-root',
  imports: [Badge],
  template: `<ui-badge [label]="ok ? 'within limit' : 'over limit'" />`,
})
export class App {
  protected readonly ok = isWithinLimit(500, 1000);
}
