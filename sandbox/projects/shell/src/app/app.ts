import { Component } from '@angular/core';
import { Badge } from '@sandbox/shared-ui';

@Component({
  selector: 'app-root',
  imports: [Badge],
  template: `<ui-badge label="shell" />`,
})
export class App {}
