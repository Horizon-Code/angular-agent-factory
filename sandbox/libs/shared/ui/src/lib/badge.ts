import { Component, input } from '@angular/core';

@Component({
  selector: 'ui-badge',
  template: `<span class="badge">{{ label() }}</span>`,
})
export class Badge {
  readonly label = input.required<string>();
}
