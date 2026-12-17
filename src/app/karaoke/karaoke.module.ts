import { CommonModule } from '@angular/common';
import { NgModule } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterModule, Routes } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';

import { KaraokeComponent } from './karaoke.component';
import { KaraokeSongListComponent } from './karaoke-song-list.component';
import { KaraokeHeaderComponent } from './karaoke-header.component';
import { KaraokeSongDetailsComponent } from './karaoke-song-details.component';

import { KaraokeFlowComponent } from './karaoke-flow.component';

const routes: Routes = [{ path: '', component: KaraokeComponent }];

@NgModule({
  declarations: [
    KaraokeComponent,
    KaraokeFlowComponent,
    KaraokeSongListComponent,
    KaraokeHeaderComponent,
    KaraokeSongDetailsComponent,
  ],
  imports: [CommonModule, FormsModule, ButtonModule, DialogModule, InputTextModule, SelectModule, RouterModule.forChild(routes)],
})
export class KaraokeModule {}
