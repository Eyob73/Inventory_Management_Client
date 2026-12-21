import { TestBed } from '@angular/core/testing';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideHttpClient } from '@angular/common/http';
import { ExpenseApiService } from './services/expense-api.service';

describe('ExpenseApiService', () => {
  let service: ExpenseApiService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(ExpenseApiService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
  });

  it('requests dashboard summary with dateRange query parameter', () => {
    service.getDashboard('last_month').subscribe();
    const req = http.expectOne((r) => r.url === '/api/expenses/dashboard' && r.params.get('dateRange') === 'last_month');
    expect(req.request.method).toBe('GET');
    req.flush({ currencyCode: 'ETB', totalForSelectedRange: 1200 });
  });

  it('sends Idempotency-Key header when creating an expense', () => {
    service.createExpense({
      title: 'Office Rent',
      amount: 5000,
      expenseDate: '2026-12-20T00:00:00Z',
      status: 'Paid',
    }, 'idem-123').subscribe();

    const req = http.expectOne('/api/expenses');
    expect(req.request.method).toBe('POST');
    expect(req.request.headers.get('Idempotency-Key')).toBe('idem-123');
    req.flush({ id: 'exp-1', title: 'Office Rent', amount: 5000, status: 'Paid' });
  });

  it('downloads exported report as blob', () => {
    service.exportReport({ reportType: 'monthly' }, 'pdf').subscribe();
    const req = http.expectOne((r) => r.url === '/api/expenses/reports/export' && r.params.get('format') === 'pdf');
    expect(req.request.responseType).toBe('blob');
    req.flush(new Blob(['pdf']));
  });
});

