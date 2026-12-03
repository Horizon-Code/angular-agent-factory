import { Component, inject } from '@angular/core';
import { ActivatedRoute } from '@angular/router';

/** Fail-soft page for a micro-frontend that could not be loaded. */
@Component({
  selector: 'ui-remote-error',
  template: `<p role="alert">{{ area }} could not be loaded. <button type="button" (click)="retry()">Retry</button></p>`,
})
export class RemoteError {
  protected readonly area = inject(ActivatedRoute).snapshot.data['area'] ?? 'This area';
  protected retry(): void {
    location.reload();
  }
}
