import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

const BASE = 'http://localhost:8080/api';

export interface Account {
  id: string;
  name: string;
  type: 'BANK' | 'CREDIT_CARD';
  maskedNumber: string;
  balance: number;
  rewardPoints: number;
  color: string;
}

export interface Transaction {
  id: string;
  accountId: string;
  occurredAt: string;
  amount: number;
  type: 'DEBIT' | 'CREDIT';
  description: string;
  category: string;
  cashback: number;
  duplicate: boolean;
}

export interface CsvPreview {
  headerRow: number;
  headers: string[];
  sample: Record<string, string>[];
}

export interface DashboardSummary {
  netWorth: number;
  totalSpend: number;
  totalIncome: number;
  totalCashback: number;
  savingsRate: number;
}

export interface CategorySpend {
  category: string;
  amount: number;
}

export interface AccountCashback {
  accountId: string;
  accountName: string;
  type: string;
  cashback: number;
  totalSpend: number;
  color: string;
}

@Injectable({ providedIn: 'root' })
export class ApiService {
  constructor(private http: HttpClient) {}

  // Accounts
  getAccounts(): Observable<Account[]> {
    return this.http.get<Account[]>(`${BASE}/accounts`);
  }
  createAccount(account: Partial<Account>): Observable<Account> {
    return this.http.post<Account>(`${BASE}/accounts`, account);
  }

  // Transactions
  getTransactions(accountId?: string): Observable<Transaction[]> {
    const url = accountId ? `${BASE}/transactions?accountId=${accountId}` : `${BASE}/transactions`;
    return this.http.get<Transaction[]>(url);
  }

  // Imports
  previewCsv(file: File): Observable<CsvPreview> {
    const form = new FormData();
    form.append('file', file);
    return this.http.post<CsvPreview>(`${BASE}/imports/preview`, form);
  }

  importCsv(file: File, accountId: string, mapping: Record<string, string>): Observable<any> {
    const form = new FormData();
    form.append('file', file);
    form.append('accountId', accountId);
    form.append('mapping', JSON.stringify(mapping));
    return this.http.post(`${BASE}/imports`, form);
  }

  // Dashboard
  getSummary(): Observable<DashboardSummary> {
    return this.http.get<DashboardSummary>(`${BASE}/dashboard/summary`);
  }

  getSpendByCategory(): Observable<CategorySpend[]> {
    return this.http.get<CategorySpend[]>(`${BASE}/dashboard/spend-by-category`);
  }

  getCashbackByAccount(): Observable<AccountCashback[]> {
    return this.http.get<AccountCashback[]>(`${BASE}/dashboard/cashback-by-account`);
  }
}
