import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';

/** Root component for an app bootstrapped alone: just the router outlet. */
@Component({ selector: 'app-root', imports: [RouterOutlet], template: '<router-outlet />' })
export class Outlet {}
