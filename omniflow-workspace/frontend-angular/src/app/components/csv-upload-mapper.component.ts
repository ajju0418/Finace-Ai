import { Component, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-csv-upload-mapper',
  standalone: true,
  imports: [FormsModule],
  template: `
    <section class="mapper">
      <header><div><span class="eyebrow">SMART INGESTION</span><h2>Map your statement</h2></div><span class="secure">● LOCAL ONLY</span></header>
      <label class="dropzone" [class.loaded]="fileName()" (dragover)="$event.preventDefault()" (drop)="drop($event)">
        <input type="file" accept=".csv,text/csv" (change)="choose($event)" />
        <span class="upload-icon">↥</span>
        <strong>{{ fileName() || 'Drop any bank CSV here' }}</strong>
        <small>{{ fileName() ? 'Headers detected automatically' : 'Metadata rows are safely skipped' }}</small>
      </label>
      <div class="mapping-head"><span>SOURCE COLUMN</span><span>VAULT FIELD</span><span>STATUS</span></div>
      @for (row of mappings; track row.source) {
        <div class="mapping-row"><code>{{ row.source }}</code><span class="arrow">→</span><select [(ngModel)]="row.target"><option>Date</option><option>Description</option><option>Debit</option><option>Credit</option><option>Amount</option><option>Type</option></select><span class="check">✓</span></div>
      }
      <button type="button"><span>Normalize 247 transactions</span><b>→</b></button>
    </section>
  `,
  styleUrl: './csv-upload-mapper.component.css'
})
export class CsvUploadMapperComponent {
  readonly fileName = signal('axis-august-2026.csv');
  mappings = [
    { source: 'Transaction Date', target: 'Date' }, { source: 'Narration', target: 'Description' },
    { source: 'Withdrawal Amt.', target: 'Debit' }, { source: 'Deposit Amt.', target: 'Credit' }
  ];
  choose(event: Event): void { const file = (event.target as HTMLInputElement).files?.[0]; if (file) this.fileName.set(file.name); }
  drop(event: DragEvent): void { event.preventDefault(); const file = event.dataTransfer?.files?.[0]; if (file) this.fileName.set(file.name); }
}
