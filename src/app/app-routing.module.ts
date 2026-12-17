import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { previewGuard } from './core/preview.guard';

const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'login' },
  { path: 'login', loadChildren: () => import('./login/login.module').then((module) => module.LoginModule) },
  {
    path: 'karaoke',
    canActivate: [previewGuard],
    loadChildren: () => import('./karaoke/karaoke.module').then((module) => module.KaraokeModule)
  },
  { path: '**', redirectTo: 'login' }
];

@NgModule({
  imports: [RouterModule.forRoot(routes, { useHash: true, scrollPositionRestoration: 'enabled' })],
  exports: [RouterModule]
})
export class AppRoutingModule {}
