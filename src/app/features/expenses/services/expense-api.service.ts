import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import {
  Expense,
  ExpenseAttachment,
  ExpenseAuditLog,
  ExpenseBudget,
  ExpenseBudgetSummary,
  ExpenseCategory,
  ExpenseDashboard,
  ExpensePaymentMethod,
  ExpensePermissions,
  ExpenseQuery,
  ExpenseReport,
  ExpenseReportQuery,
  ExpenseSettings,
  PagedExpenseResult,
  RecurringExpense,
  RecurringGenerationResult,
  SaveExpenseBudgetRequest,
  SaveExpenseCategoryRequest,
  SaveExpensePaymentMethodRequest,
  SaveExpenseRequest,
  SaveRecurringExpenseRequest,
} from '../models/expense.model';

@Injectable({ providedIn: 'root' })
export class ExpenseApiService {
  private http = inject(HttpClient);
  private readonly api = environment.apiUrl;

  // ── Permissions & Settings ─────────────────────────────────
  getPermissions(): Observable<ExpensePermissions> {
    return this.http.get<ExpensePermissions>(`${this.api}/expenses/permissions`);
  }

  getSettings(): Observable<ExpenseSettings> {
    return this.http.get<ExpenseSettings>(`${this.api}/expenses/settings`);
  }

  updateSettings(payload: Partial<ExpenseSettings>): Observable<ExpenseSettings> {
    return this.http.put<ExpenseSettings>(`${this.api}/expenses/settings`, payload);
  }

  // ── Dashboard ──────────────────────────────────────────────
  getDashboard(dateRange = 'this_month', startDate?: string | null, endDate?: string | null): Observable<ExpenseDashboard> {
    let params = new HttpParams().set('dateRange', dateRange);
    if (startDate) params = params.set('startDate', startDate);
    if (endDate) params = params.set('endDate', endDate);
    return this.http.get<ExpenseDashboard>(`${this.api}/expenses/dashboard`, { params });
  }

  // ── Expenses CRUD ──────────────────────────────────────────
  getExpenses(query: ExpenseQuery = {}): Observable<PagedExpenseResult<Expense>> {
    let params = new HttpParams();
    Object.entries(query).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') {
        params = params.set(k, String(v));
      }
    });
    return this.http.get<PagedExpenseResult<Expense>>(`${this.api}/expenses`, { params });
  }

  getExpenseById(id: string): Observable<Expense> {
    return this.http.get<Expense>(`${this.api}/expenses/${id}`);
  }

  createExpense(payload: SaveExpenseRequest, idempotencyKey?: string): Observable<Expense> {
    const headers = idempotencyKey ? new HttpHeaders({ 'Idempotency-Key': idempotencyKey }) : undefined;
    return this.http.post<Expense>(`${this.api}/expenses`, payload, { headers });
  }

  updateExpense(id: string, payload: SaveExpenseRequest): Observable<Expense> {
    return this.http.put<Expense>(`${this.api}/expenses/${id}`, payload);
  }

  deleteExpense(id: string): Observable<void> {
    return this.http.delete<void>(`${this.api}/expenses/${id}`);
  }

  markPaid(id: string, payload: { paidAt?: string; paymentMethodId?: string | null; paymentReference?: string | null; notes?: string | null } = {}): Observable<Expense> {
    return this.http.post<Expense>(`${this.api}/expenses/${id}/mark-paid`, payload);
  }

  // ── Attachments ────────────────────────────────────────────
  uploadAttachment(expenseId: string, file: File): Observable<ExpenseAttachment> {
    const form = new FormData();
    form.append('file', file, file.name);
    return this.http.post<ExpenseAttachment>(`${this.api}/expenses/${expenseId}/attachments`, form);
  }

  downloadAttachment(expenseId: string, attachmentId: string): Observable<Blob> {
    return this.http.get(`${this.api}/expenses/${expenseId}/attachments/${attachmentId}/download`, { responseType: 'blob' });
  }

  deleteAttachment(expenseId: string, attachmentId: string): Observable<void> {
    return this.http.delete<void>(`${this.api}/expenses/${expenseId}/attachments/${attachmentId}`);
  }

  // ── Audit History ──────────────────────────────────────────
  getExpenseHistory(expenseId: string, page = 1, pageSize = 25): Observable<PagedExpenseResult<ExpenseAuditLog>> {
    const params = new HttpParams().set('page', page).set('pageSize', pageSize);
    return this.http.get<PagedExpenseResult<ExpenseAuditLog>>(`${this.api}/expenses/${expenseId}/history`, { params });
  }

  getAllHistory(page = 1, pageSize = 25): Observable<PagedExpenseResult<ExpenseAuditLog>> {
    const params = new HttpParams().set('page', page).set('pageSize', pageSize);
    return this.http.get<PagedExpenseResult<ExpenseAuditLog>>(`${this.api}/expenses/history`, { params });
  }

  // ── Categories ─────────────────────────────────────────────
  getCategories(includeInactive = true): Observable<ExpenseCategory[]> {
    const params = new HttpParams().set('includeInactive', String(includeInactive));
    return this.http.get<ExpenseCategory[]>(`${this.api}/expense-categories`, { params });
  }

  createCategory(payload: SaveExpenseCategoryRequest): Observable<ExpenseCategory> {
    return this.http.post<ExpenseCategory>(`${this.api}/expense-categories`, payload);
  }

  updateCategory(id: string, payload: SaveExpenseCategoryRequest): Observable<ExpenseCategory> {
    return this.http.put<ExpenseCategory>(`${this.api}/expense-categories/${id}`, payload);
  }

  toggleCategoryActive(id: string): Observable<ExpenseCategory> {
    return this.http.post<ExpenseCategory>(`${this.api}/expense-categories/${id}/toggle-active`, {});
  }

  deleteCategory(id: string): Observable<void> {
    return this.http.delete<void>(`${this.api}/expense-categories/${id}`);
  }

  // ── Payment Methods ────────────────────────────────────────
  getPaymentMethods(includeInactive = true): Observable<ExpensePaymentMethod[]> {
    const params = new HttpParams().set('includeInactive', String(includeInactive));
    return this.http.get<ExpensePaymentMethod[]>(`${this.api}/expense-payment-methods`, { params });
  }

  createPaymentMethod(payload: SaveExpensePaymentMethodRequest): Observable<ExpensePaymentMethod> {
    return this.http.post<ExpensePaymentMethod>(`${this.api}/expense-payment-methods`, payload);
  }

  updatePaymentMethod(id: string, payload: SaveExpensePaymentMethodRequest): Observable<ExpensePaymentMethod> {
    return this.http.put<ExpensePaymentMethod>(`${this.api}/expense-payment-methods/${id}`, payload);
  }

  togglePaymentMethodActive(id: string): Observable<ExpensePaymentMethod> {
    return this.http.post<ExpensePaymentMethod>(`${this.api}/expense-payment-methods/${id}/toggle-active`, {});
  }

  deletePaymentMethod(id: string): Observable<void> {
    return this.http.delete<void>(`${this.api}/expense-payment-methods/${id}`);
  }

  // ── Recurring Expenses ─────────────────────────────────────
  getRecurringExpenses(filters: { status?: string; categoryId?: string; frequency?: string; search?: string; page?: number; pageSize?: number } = {}): Observable<PagedExpenseResult<RecurringExpense>> {
    let params = new HttpParams();
    Object.entries(filters).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') params = params.set(k, String(v));
    });
    return this.http.get<PagedExpenseResult<RecurringExpense>>(`${this.api}/recurring-expenses`, { params });
  }

  createRecurring(payload: SaveRecurringExpenseRequest): Observable<RecurringExpense> {
    return this.http.post<RecurringExpense>(`${this.api}/recurring-expenses`, payload);
  }

  updateRecurring(id: string, payload: SaveRecurringExpenseRequest): Observable<RecurringExpense> {
    return this.http.put<RecurringExpense>(`${this.api}/recurring-expenses/${id}`, payload);
  }

  deleteRecurring(id: string): Observable<void> {
    return this.http.delete<void>(`${this.api}/recurring-expenses/${id}`);
  }

  pauseRecurring(id: string): Observable<RecurringExpense> {
    return this.http.post<RecurringExpense>(`${this.api}/recurring-expenses/${id}/pause`, {});
  }

  resumeRecurring(id: string): Observable<RecurringExpense> {
    return this.http.post<RecurringExpense>(`${this.api}/recurring-expenses/${id}/resume`, {});
  }

  terminateRecurring(id: string): Observable<RecurringExpense> {
    return this.http.post<RecurringExpense>(`${this.api}/recurring-expenses/${id}/terminate`, {});
  }

  generateRecurringNow(id: string): Observable<RecurringGenerationResult> {
    return this.http.post<RecurringGenerationResult>(`${this.api}/recurring-expenses/${id}/generate`, {});
  }

  processDueRecurring(): Observable<RecurringGenerationResult> {
    return this.http.post<RecurringGenerationResult>(`${this.api}/recurring-expenses/process-due`, {});
  }

  // ── Budgets ────────────────────────────────────────────────
  getBudgets(filters: { categoryId?: string; periodType?: string; activeOnly?: boolean } = {}): Observable<ExpenseBudget[]> {
    let params = new HttpParams();
    Object.entries(filters).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') params = params.set(k, String(v));
    });
    return this.http.get<ExpenseBudget[]>(`${this.api}/expense-budgets`, { params });
  }

  getBudgetSummary(): Observable<ExpenseBudgetSummary> {
    return this.http.get<ExpenseBudgetSummary>(`${this.api}/expense-budgets/summary`);
  }

  createBudget(payload: SaveExpenseBudgetRequest): Observable<ExpenseBudget> {
    return this.http.post<ExpenseBudget>(`${this.api}/expense-budgets`, payload);
  }

  updateBudget(id: string, payload: SaveExpenseBudgetRequest): Observable<ExpenseBudget> {
    return this.http.put<ExpenseBudget>(`${this.api}/expense-budgets/${id}`, payload);
  }

  deleteBudget(id: string): Observable<void> {
    return this.http.delete<void>(`${this.api}/expense-budgets/${id}`);
  }

  // ── Reports & Export ───────────────────────────────────────
  getReport(query: ExpenseReportQuery): Observable<ExpenseReport> {
    let params = new HttpParams();
    Object.entries(query).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') params = params.set(k, String(v));
    });
    return this.http.get<ExpenseReport>(`${this.api}/expenses/reports`, { params });
  }

  exportReport(query: ExpenseReportQuery, format: 'csv' | 'xlsx' | 'pdf'): Observable<Blob> {
    let params = new HttpParams().set('format', format);
    Object.entries(query).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') params = params.set(k, String(v));
    });
    return this.http.get(`${this.api}/expenses/reports/export`, { params, responseType: 'blob' });
  }
}

