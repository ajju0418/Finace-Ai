import { Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { CashFlowSankeyComponent } from '../components/cash-flow-sankey.component';
import { CsvUploadMapperComponent } from '../components/csv-upload-mapper.component';
import { FinancialCoreComponent } from '../components/financial-core.component';
import { AuthService } from '../services/auth.service';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CashFlowSankeyComponent, CsvUploadMapperComponent, FinancialCoreComponent],
  templateUrl: './dashboard.component.html',
  styleUrls: ['../app.css', '../vanta.css', './dashboard-theme.css'],
})
export class DashboardComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  get userName(): string {
    return this.auth.currentUser()?.name ?? 'PRIVATE NODE';
  }

  readonly metrics = [
    { icon: '◇', label: 'TOTAL NET WORTH', prefix: '₹', value: '24,87,500', suffix: '', change: '↑ 6.4%', note: 'from last month', negative: false },
    { icon: '↘', label: 'MONTHLY SPEND', prefix: '₹', value: '86,420', suffix: '', change: '↓ 8.2%', note: 'under your average', negative: false },
    { icon: '✦', label: 'CASHBACK EARNED', prefix: '₹', value: '4,830', suffix: '', change: '↑ 18.2%', note: 'across 3 cards', negative: false }
  ];
  readonly cards = [
    { name: 'HDFC Infinia', tier: 'INFINITE', number: '9014', due: '18 AUG', points: '18,420', color: '#7C5CFC' },
    { name: 'Amex Platinum', tier: 'PLATINUM', number: '7702', due: '24 AUG', points: '9,240', color: '#FF4D8D' },
    { name: 'ICICI Sapphiro', tier: 'SIGNATURE', number: '3308', due: '12 SEP', points: '6,180', color: '#4FACFE' }
  ];

  logout(): void {
    this.auth.logout();
    this.router.navigate(['/login']);
  }
}
