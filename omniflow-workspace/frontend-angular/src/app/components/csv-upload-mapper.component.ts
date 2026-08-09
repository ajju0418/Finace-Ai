import { Component, signal, computed } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService, Account, CsvPreview } from '../api.service';

const VAULT_FIELDS = ['date', 'description', 'debit', 'credit', 'amount', 'type'];

@Component({
  selector: 'app-csv-upload-mapper',
  standalone: true,
  imports: [FormsModule],
  template: `
    <section class="mapper">
      <header>
        <div><span class="eyebrow">SMART INGESTION</span><h2>Map your statement</h2></div>
        <span class="secure">● LOCAL ONLY</span>
      </header>

      <!-- Step 1: Drop file -->
      @if (!preview()) {
        <label class="dropzone" [class.loaded]="fileName()"
               (dragover)="$event.preventDefault()" (drop)="drop($event)">
          <input type="file" accept=".csv,text/csv" (change)="choose($event)" />
          <span class="upload-icon">↥</span>
          <strong>{{ fileName() || 'Drop any bank CSV here' }}</strong>
          <small>{{ fileName() && !importError() ? 'Detecting headers…' : (importError() || 'Axis, HDFC, Amex, ICICI supported') }}</small>
        </label>
        @if (importError()) {
          <div class="import-error">✗ {{ importError() }}</div>
        }
      }

      <!-- Step 2: Account selector + column mapping -->
      @if (preview()) {
        <div class="mapping-section">
          <!-- Account picker -->
          <div class="account-row">
            <label>Account</label>
            <select [(ngModel)]="selectedAccountId">
              <option value="">— select account —</option>
              @for (acc of accounts(); track acc.id) {
                <option [value]="acc.id">{{ acc.name }} ({{ acc.maskedNumber }})</option>
              }
            </select>
            <button class="new-acc-btn" (click)="showNewAccount = !showNewAccount">+ New</button>
          </div>

          @if (showNewAccount) {
            <div class="new-account-form">
              <input [(ngModel)]="newAcc.name" placeholder="Account name" />
              <select [(ngModel)]="newAcc.type">
                <option value="BANK">Bank</option>
                <option value="CREDIT_CARD">Credit Card</option>
              </select>
              <input [(ngModel)]="newAcc.maskedNumber" placeholder="•••• 1234" />
              <button (click)="createAccount()">Save</button>
            </div>
          }

          <!-- Column mapping -->
          <div class="mapping-head">
            <span>CSV COLUMN</span><span>VAULT FIELD</span><span>STATUS</span>
          </div>
          @for (header of preview()!.headers; track header) {
            <div class="mapping-row">
              <code>{{ header }}</code>
              <span class="arrow">→</span>
              <select [(ngModel)]="mapping[header]">
                <option value="">— skip —</option>
                @for (f of vaultFields; track f) {
                  <option [value]="f">{{ f }}</option>
                }
              </select>
              <span class="check" [class.mapped]="mapping[header]">
                {{ mapping[header] ? '✓' : '·' }}
              </span>
            </div>
          }

          <!-- Sample rows -->
          <div class="sample-label">PREVIEW (first 3 rows)</div>
          <div class="sample-table">
            @for (row of preview()!.sample.slice(0, 3); track $index) {
              <div class="sample-row">
                @for (h of preview()!.headers; track h) {
                  <span>{{ row[h] }}</span>
                }
              </div>
            }
          </div>

          <div class="import-actions">
            <button class="reset-btn" (click)="reset()">← Change file</button>
            <button type="button" [disabled]="!canImport()" (click)="doImport()">
              <span>{{ importing() ? 'Importing…' : 'Import ' + fileName() }}</span>
              <b>→</b>
            </button>
          </div>

          @if (importResult()) {
            <div class="import-result">
              ✓ Imported {{ importResult()!.rowCount }} transactions · duplicates auto-removed
            </div>
          }
          @if (importError()) {
            <div class="import-error">✗ {{ importError() }}</div>
          }
        </div>
      }
    </section>
  `,
  styleUrl: './csv-upload-mapper.component.css'
})
export class CsvUploadMapperComponent {
  readonly fileName = signal('');
  readonly preview = signal<CsvPreview | null>(null);
  readonly accounts = signal<Account[]>([]);
  readonly importing = signal(false);
  readonly importResult = signal<any>(null);
  readonly importError = signal('');

  selectedAccountId = '';
  mapping: Record<string, string> = {};
  vaultFields = VAULT_FIELDS;
  showNewAccount = false;
  newAcc = { name: '', type: 'BANK', maskedNumber: '' };

  private pendingFile: File | null = null;

  constructor(private api: ApiService) {
    this.api.getAccounts().subscribe(accs => this.accounts.set(accs));
  }

  canImport = computed(() =>
    !!this.preview() && !!this.selectedAccountId &&
    Object.values(this.mapping).includes('date') &&
    Object.values(this.mapping).includes('description')
  );

  choose(event: Event) {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (file) this.loadFile(file);
  }

  drop(event: DragEvent) {
    event.preventDefault();
    const file = event.dataTransfer?.files?.[0];
    if (file) this.loadFile(file);
  }

  private loadFile(file: File) {
    this.pendingFile = file;
    this.fileName.set(file.name);
    this.api.previewCsv(file).subscribe({
      next: (p) => {
        this.preview.set(p);
        this.autoMap(p.headers);
      },
      error: (e) => this.importError.set(e.error?.message || 'Could not parse CSV')
    });
  }

  private autoMap(headers: string[]) {
    const rules: Record<string, string[]> = {
      date: ['date', 'transaction date', 'value date', 'txn date'],
      description: ['description', 'narration', 'details', 'particulars', 'remarks'],
      debit: ['debit', 'withdrawal', 'withdrawal amt', 'dr'],
      credit: ['credit', 'deposit', 'deposit amt', 'cr'],
      amount: ['amount', 'txn amount', 'amt', 'net amount'],
      type: ['type', 'dr/cr', 'transaction type', 'debit /credit'],
    };
    this.mapping = {};
    headers.forEach(h => {
      const lower = h.toLowerCase().trim();
      for (const [field, signals] of Object.entries(rules)) {
        if (signals.some(s => lower === s || lower.includes(s))) {
          if (!Object.values(this.mapping).includes(field)) {
            this.mapping[h] = field;
            break;
          }
        }
      }
    });
  }

  createAccount() {
    this.api.createAccount(this.newAcc as any).subscribe(acc => {
      this.accounts.update(list => [...list, acc]);
      this.selectedAccountId = acc.id;
      this.showNewAccount = false;
      this.newAcc = { name: '', type: 'BANK', maskedNumber: '' };
    });
  }

  doImport() {
    if (!this.pendingFile || !this.selectedAccountId) return;
    this.importing.set(true);
    this.importError.set('');
    // Build mapping: vaultField -> csvColumn
    const invertedMapping: Record<string, string> = {};
    for (const [col, field] of Object.entries(this.mapping)) {
      if (field) invertedMapping[field] = col;
    }
    this.api.importCsv(this.pendingFile, this.selectedAccountId, invertedMapping).subscribe({
      next: (result) => {
        this.importing.set(false);
        this.importResult.set(result);
      },
      error: (e) => {
        this.importing.set(false);
        this.importError.set(e.error?.message || 'Import failed');
      }
    });
  }

  reset() {
    this.preview.set(null);
    this.fileName.set('');
    this.pendingFile = null;
    this.mapping = {};
    this.importResult.set(null);
    this.importError.set('');
  }
}
