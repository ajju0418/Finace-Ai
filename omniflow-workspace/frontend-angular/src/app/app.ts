import { Component, signal, OnInit } from '@angular/core';
import { CashFlowSankeyComponent } from './components/cash-flow-sankey.component';
import { CsvUploadMapperComponent } from './components/csv-upload-mapper.component';
import { FinancialCoreComponent } from './components/financial-core.component';
import { ApiService, DashboardSummary, Account, AccountCashback } from './api.service';

@Component({
  selector: 'app-root',
  imports: [CashFlowSankeyComponent, CsvUploadMapperComponent, FinancialCoreComponent],
  templateUrl: './app.html',
  styleUrls: ['./app.css', './vanta.css']
})
export class App implements OnInit {
  metrics = signal([
    { label: 'TOTAL NET WORTH', prefix: '₹', value: '—', suffix: '', change: '—', note: 'loading…', negative: false },
    { label: 'MONTHLY SPEND',   prefix: '₹', value: '—', suffix: '', change: '—', note: 'loading…', negative: false },
    { label: 'CASHBACK EARNED', prefix: '₹', value: '—', suffix: '', change: '—', note: 'loading…', negative: false },
  ]);

  cards = signal([
    { name: 'HDFC Infinia',   tier: 'INFINITE',  number: '9014', due: '18 AUG', points: '18,420', color: '#7C5CFC', totalDue: 0, cashback: 0 },
    { name: 'Amex Platinum',  tier: 'PLATINUM',  number: '7702', due: '24 AUG', points: '9,240',  color: '#FF4D8D', totalDue: 0, cashback: 0 },
    { name: 'ICICI Sapphiro', tier: 'SIGNATURE', number: '3308', due: '12 SEP', points: '6,180',  color: '#4FACFE', totalDue: 0, cashback: 0 },
  ]);

  constructor(private api: ApiService) {}

  ngOnInit() {
    this.api.getSummary().subscribe({
      next: (s) => {
        this.metrics.set([
          { label: 'TOTAL NET WORTH', prefix: '₹', value: this.fmt(s.netWorth),     suffix: '', change: `${s.savingsRate}% savings`, note: 'from all accounts',  negative: false },
          { label: 'MONTHLY SPEND',   prefix: '₹', value: this.fmt(s.totalSpend),   suffix: '', change: '↓ tracked',                 note: 'debit transactions', negative: false },
          { label: 'CASHBACK EARNED', prefix: '₹', value: this.fmt(s.totalCashback),suffix: '', change: '↑ extracted',               note: 'from statements',    negative: false },
        ]);
      },
      error: () => {} // backend offline — keep placeholder values
    });

    this.api.getAccounts().subscribe({
      next: (accs) => {
        const cc = accs.filter(a => a.type === 'CREDIT_CARD');
        if (cc.length > 0) {
          this.api.getCashbackByAccount().subscribe(cashbacks => {
            this.cards.set(cc.map(c => {
              const cb = cashbacks.find(x => x.accountId === c.id);
              return {
                name:     c.name || 'Credit Card',
                tier:     'CREDIT',
                number:   c.maskedNumber?.slice(-4) || '••••',
                due:      c.billingDay ? `${c.billingDay} AUG` : '—',
                points:   (c.rewardPoints ?? 0).toLocaleString(),
                color:    c.color || '#7C5CFC',
                totalDue: (c as any).totalDue ?? 0,
                cashback: cb?.cashback ?? 0,
              };
            }));
          });
        }
      },
      error: () => {}
    });
  }

  private fmt(n: number): string {
    if (!n) return '0';
    if (n >= 100000) return `${(n / 100000).toFixed(1)}L`;
    if (n >= 1000)   return `${(n / 1000).toFixed(1)}K`;
    return n.toFixed(0);
  }
}
