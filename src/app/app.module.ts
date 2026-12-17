import { NgModule, provideBrowserGlobalErrorListeners, provideZoneChangeDetection } from '@angular/core';
import { BrowserModule } from '@angular/platform-browser';
import { provideAnimationsAsync } from '@angular/platform-browser/animations/async';
import Aura from '@primeuix/themes/aura';
import { definePreset } from '@primeuix/themes';
import { providePrimeNG } from 'primeng/config';
import { AppComponent } from './app.component';
import { AppRoutingModule } from './app-routing.module';

const karaokeTheme = definePreset(Aura, {
  semantic: {
    primary: {
      50: '#fff1f2', 100: '#ffe4e6', 200: '#fecdd3', 300: '#fda4af',
      400: '#fb7185', 500: '#ff2446', 600: '#e60028', 700: '#be123c',
      800: '#9f1239', 900: '#881337', 950: '#4c0519'
    }
  }
});

@NgModule({
  declarations: [AppComponent],
  imports: [BrowserModule, AppRoutingModule],
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideZoneChangeDetection({ eventCoalescing: true }),
    provideAnimationsAsync(),
    providePrimeNG({ theme: { preset: karaokeTheme, options: { darkModeSelector: '.app-dark' } }, ripple: true })
  ],
  bootstrap: [AppComponent]
})
export class AppModule {}
