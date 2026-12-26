import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { provideTransloco } from '@jsverse/transloco';
import { MatSnackBar } from '@angular/material/snack-bar';
import { of, throwError } from 'rxjs';
import { BottleTypesComponent } from './bottle-types';
import { BottleTypesService } from '../../../core/services/bottle-types';
import { BottleInventoryService } from '../../../core/services/bottle-inventory';
import { BottleReportsService } from '../../../core/services/bottle-reports';
import { ConfirmDialogService } from '../../../ui/confirm-dialog/confirm-dialog.service';
import { ProductStore } from '../../../store/products.store';

describe('BottleTypesComponent', () => {
  let component: BottleTypesComponent;
  let fixture: ComponentFixture<BottleTypesComponent>;
  let bottleTypesApi: { getPagedBottleTypes: any; deleteBottleType: any };
  let invApi: { getPagedInventory: any };
  let reportsApi: { getDashboardStats: any };
  let productStoreMock: { entities: any; loadProducts: any };
  let snackSpy: any;

  const sampleType = {
    id: 'bt-1',
    name: 'Glass 330ml',
    description: '',
    depositAmount: 20,
    capacity: '330ml',
    material: 'Glass',
    isActive: true,
    createdAt: new Date('2026-01-01T00:00:00Z')
  };

  beforeEach(async () => {
    snackSpy = vi.fn();
    bottleTypesApi = {
      getPagedBottleTypes: vi.fn().mockReturnValue(
        of({ items: [sampleType], totalCount: 1, page: 1, pageSize: 10 })
      ),
      deleteBottleType: vi.fn().mockReturnValue(of(void 0))
    };
    invApi = {
      getPagedInventory: vi.fn().mockReturnValue(of({ items: [], totalCount: 0, page: 1, pageSize: 10 }))
    };
    reportsApi = {
      getDashboardStats: vi.fn().mockReturnValue(
        of({ totalFullBottles: 0, totalEmptyBottles: 0, totalBottles: 0, totalBottlesWithCustomers: 0, totalPendingDepositLiability: 0 })
      )
    };
    productStoreMock = {
      entities: vi.fn().mockReturnValue([{ id: 'p-1', name: 'Beer 330ml', bottleDepositAmount: 20 }]),
      loadProducts: vi.fn()
    };

    await TestBed.configureTestingModule({
      imports: [BottleTypesComponent],
      providers: [
        provideNoopAnimations(),
        provideTransloco({
          config: { availableLangs: ['en'], defaultLang: 'en', missingHandler: { logMissingKey: false } }
        }),
        { provide: BottleTypesService, useValue: bottleTypesApi },
        { provide: BottleInventoryService, useValue: invApi },
        { provide: BottleReportsService, useValue: reportsApi },
        { provide: ProductStore, useValue: productStoreMock },
        { provide: ConfirmDialogService, useValue: { confirmDelete: vi.fn().mockReturnValue(of(true)) } },
        { provide: MatSnackBar, useValue: { open: snackSpy } }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(BottleTypesComponent);
    component = fixture.componentInstance;
    vi.spyOn((component as any).snackBar, 'open').mockImplementation(snackSpy);
    fixture.detectChanges();
  });

  it('deletes bottle type, refreshes inventory & stats, and shows success snackbar', () => {
    component.deleteType(sampleType);
    expect(bottleTypesApi.deleteBottleType).toHaveBeenCalledWith('bt-1');
    expect(invApi.getPagedInventory).toHaveBeenCalled();
    expect(reportsApi.getDashboardStats).toHaveBeenCalled();
    expect(snackSpy).toHaveBeenCalledWith(expect.stringContaining('deleted'), 'Close', { duration: 3000 });
  });

  it('surfaces backend error message when delete fails', () => {
    bottleTypesApi.deleteBottleType.mockReturnValue(
      throwError(() => ({ error: { detail: 'Cannot delete bottle type assigned to 2 active product(s).' } }))
    );

    component.deleteType(sampleType);
    expect(snackSpy).toHaveBeenCalledWith(
      'Cannot delete bottle type assigned to 2 active product(s).',
      'Close',
      { duration: 5000 }
    );
  });

  it('refreshes cached ProductStore when bottle type update saves', () => {
    (component as any).refreshAll();
    expect(productStoreMock.loadProducts).toHaveBeenCalled();
  });
});
