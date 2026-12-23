import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { provideTransloco } from '@jsverse/transloco';
import { of, throwError } from 'rxjs';
import { BottleInventoryComponent } from './bottle-inventory';
import { BottleInventoryService } from '../../../core/services/bottle-inventory';
import { BottleReportsService } from '../../../core/services/bottle-reports';
import { BottleTransactionsService } from '../../../core/services/bottle-transactions';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { AddFullBottlesDialogComponent } from './add-full-bottles-dialog/add-full-bottles-dialog';
import { DecreaseFullBottlesDialogComponent } from './decrease-full-bottles-dialog/decrease-full-bottles-dialog';
import { ProductService } from '../../../services/product';

describe('BottleInventoryComponent', () => {
  let component: BottleInventoryComponent;
  let fixture: ComponentFixture<BottleInventoryComponent>;

  beforeEach(async () => {
    const mockInventoryService = {
      getPagedInventory: vi.fn().mockReturnValue(
        of({
          items: [
            {
              id: 'inv-1',
              bottleTypeId: 'bt-1',
              bottleTypeName: 'Glass 330ml',
              fullBottles: 100,
              emptyBottles: 40,
              totalBottles: 140,
              requiredFullBottles: 70,
              removableFullBottles: 30,
              linkedProductsCount: 2,
              linkedProducts: [
                { productId: 'p-1', name: 'Product A', sku: 'PA', quantityInStock: 40 },
                { productId: 'p-2', name: 'Product B', sku: 'PB', quantityInStock: 30 }
              ],
              damagedBottles: 2,
              lostBottles: 1,
              withCustomers: 10,
              lastUpdatedAt: new Date('2026-12-01T10:00:00Z')
            }
          ],
          totalCount: 1,
          page: 1,
          pageSize: 10
        })
      ),
      getInventory: vi.fn().mockReturnValue(of([]))
    };

    const mockReportsService = {
      getDashboardStats: vi.fn().mockReturnValue(
        of({
          totalBottleTypes: 1,
          totalFullBottles: 100,
          totalEmptyBottles: 40,
          totalBottles: 140,
          totalBottlesWithCustomers: 10,
          totalDamagedBottles: 2,
          totalLostBottles: 1,
          totalPendingDepositLiability: 200
        })
      )
    };

    const mockTransactionsService = {
      getPagedTransactions: vi.fn().mockReturnValue(
        of({ items: [], totalCount: 0, page: 1, pageSize: 10 })
      )
    };

    await TestBed.configureTestingModule({
      imports: [BottleInventoryComponent],
      providers: [
        provideNoopAnimations(),
        provideTransloco({
          config: {
            availableLangs: ['en'],
            defaultLang: 'en',
            missingHandler: { logMissingKey: false }
          }
        }),
        { provide: BottleInventoryService, useValue: mockInventoryService },
        { provide: BottleReportsService, useValue: mockReportsService },
        { provide: BottleTransactionsService, useValue: mockTransactionsService }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(BottleInventoryComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create and display All Bottles summary cards', () => {
    expect(component).toBeTruthy();
    const summary: HTMLElement | null = fixture.nativeElement.querySelector('.summary-section');
    expect(summary).toBeTruthy();

    const values = Array.from(summary!.querySelectorAll('.stat-value')).map((el: any) => el.textContent?.trim());
    expect(values).toEqual(['100', '40', '140']);
  });

  it('should compute removable full bottles accurately', () => {
    expect(
      component.getRemovable({
        id: 'inv-1',
        bottleTypeId: 'bt-1',
        bottleTypeName: 'Glass 330ml',
        fullBottles: 100,
        emptyBottles: 40,
        requiredFullBottles: 70,
        damagedBottles: 0,
        lostBottles: 0,
        withCustomers: 0,
        lastUpdatedAt: new Date()
      })
    ).toBe(30);
  });
});

describe('AddFullBottlesDialogComponent', () => {
  it('filters products to bottle-managed only, validates positive quantity, and submits with idempotency key', async () => {
    const closeSpy = vi.fn();
    const addFullSpy = vi.fn().mockReturnValue(of({ fullBottles: 120 }));

    await TestBed.configureTestingModule({
      imports: [AddFullBottlesDialogComponent],
      providers: [
        provideNoopAnimations(),
        provideTransloco({
          config: {
            availableLangs: ['en'],
            defaultLang: 'en',
            missingHandler: { logMissingKey: false }
          }
        }),
        { provide: MatDialogRef, useValue: { close: closeSpy } },
        { provide: MAT_DIALOG_DATA, useValue: { bottleTypeId: 'bt-1' } },
        {
          provide: ProductService,
          useValue: {
            getCatalog: vi.fn().mockReturnValue(
              of([
                { id: 'p-1', name: 'Beer 330ml', sku: 'B-330', isReturnable: true, bottleTypeId: 'bt-1', isActive: true },
                { id: 'p-2', name: 'Water Can', sku: 'W-1', isReturnable: false, bottleTypeId: null, isActive: true }
              ])
            )
          }
        },
        {
          provide: BottleInventoryService,
          useValue: {
            getInventory: vi.fn().mockReturnValue(
              of([{ id: 'inv-1', bottleTypeId: 'bt-1', bottleTypeName: 'Glass 330ml', fullBottles: 100, emptyBottles: 40 }])
            ),
            addFullBottles: addFullSpy
          }
        }
      ]
    }).compileComponents();

    const fixture = TestBed.createComponent(AddFullBottlesDialogComponent);
    const comp = fixture.componentInstance;
    fixture.detectChanges();

    expect(comp.bottleProducts().length).toBe(1);
    expect(comp.bottleProducts()[0].id).toBe('p-1');
    expect(comp.selectedProductId).toBe('p-1');

    comp.quantity = 0;
    expect(comp.isValid()).toBe(false);
    comp.quantity = -5;
    expect(comp.isValid()).toBe(false);

    comp.quantity = 20;
    comp.notes = 'Added crate';
    expect(comp.isValid()).toBe(true);
    expect(comp.previewNewFull()).toBe(120);

    comp.onSave();
    expect(addFullSpy).toHaveBeenCalledTimes(1);
    const payload = addFullSpy.mock.calls[0][0];
    expect(payload.productId).toBe('p-1');
    expect(payload.quantity).toBe(20);
    expect(payload.idempotencyKey).toContain('bfulladd-');
    expect(closeSpy).toHaveBeenCalled();
  });
});

describe('DecreaseFullBottlesDialogComponent', () => {
  it('warns when exceeding removable quantity and surfaces backend validation error clearly', async () => {
    const closeSpy = vi.fn();
    const decreaseSpy = vi.fn().mockReturnValue(
      throwError(() => ({
        error: { detail: 'Cannot decrease 40 full bottle(s). Maximum removable: 30.' }
      }))
    );

    await TestBed.configureTestingModule({
      imports: [DecreaseFullBottlesDialogComponent],
      providers: [
        provideNoopAnimations(),
        provideTransloco({
          config: {
            availableLangs: ['en'],
            defaultLang: 'en',
            missingHandler: { logMissingKey: false }
          }
        }),
        { provide: MatDialogRef, useValue: { close: closeSpy } },
        { provide: MAT_DIALOG_DATA, useValue: { bottleTypeId: 'bt-1' } },
        {
          provide: BottleInventoryService,
          useValue: {
            getInventory: vi.fn().mockReturnValue(
              of([
                {
                  id: 'inv-1',
                  bottleTypeId: 'bt-1',
                  bottleTypeName: 'Glass 330ml',
                  fullBottles: 100,
                  emptyBottles: 40,
                  requiredFullBottles: 70,
                  removableFullBottles: 30,
                  linkedProducts: [
                    { productId: 'p-1', name: 'Product A', sku: 'PA', quantityInStock: 40 },
                    { productId: 'p-2', name: 'Product B', sku: 'PB', quantityInStock: 30 }
                  ]
                }
              ])
            ),
            decreaseFullBottles: decreaseSpy
          }
        }
      ]
    }).compileComponents();

    const fixture = TestBed.createComponent(DecreaseFullBottlesDialogComponent);
    const comp = fixture.componentInstance;
    fixture.detectChanges();

    expect(comp.requiredFull()).toBe(70);
    expect(comp.maxRemovable()).toBe(30);

    comp.quantity = 40;
    expect(comp.exceedsConstraintWarning()).toContain('Only 30 full bottle(s)');

    comp.onSave();
    expect(decreaseSpy).toHaveBeenCalledTimes(1);
    expect(comp.errorMessage()).toBe('Cannot decrease 40 full bottle(s). Maximum removable: 30.');
    expect(closeSpy).not.toHaveBeenCalled();
  });
});
