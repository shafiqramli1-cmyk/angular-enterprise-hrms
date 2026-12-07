import { ChangeDetectionStrategy, Component } from '@angular/core';
@Component({
  selector: 'eco-soon',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="card p-4 text-center text-muted-eco">Laporan jualan &amp; sasaran akan datang tidak lama lagi.</div>`,
})
export class SoonPage {}
