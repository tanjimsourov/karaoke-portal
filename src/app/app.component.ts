import { Component } from '@angular/core';

@Component({
  selector: 'app-root',
  standalone: false,
  template: '<router-outlet />',
  styles: [':host { display: block; min-height: 100dvh; }']
})
export class AppComponent {}
