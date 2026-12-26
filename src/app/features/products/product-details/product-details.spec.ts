import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { provideTransloco } from '@jsverse/transloco';

import { ProductDetails } from './product-details';
import { Product } from '../../../models/products.model';
import { ProductStockBatchesSummary, StockBatch } from '../../../models/inventory.model';

describe('ProductDetails stock cost batches pagination', () => {
  let fixture: ComponentFixture<ProductDetails>;

  const sampleProduct: Product = {
    id: 'prod-1',
    name: 'Ambo Sparkling Water',
    sku: 'AMBO-500',
    description: 'Sparkling mineral water',
    price: 35,
    cost: 22.5,
    quantityInStock: 120,
    minimumStock: 5,
    isActive: true,
    categoryId: 'cat-1',
    supplierId: null,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: null,
  };

  function makeSummary(count: number): ProductStockBatchesSummary {
    const batches: StockBatch[] = Array.from({ length: count }, (_, i) => ({
      id: `batch-${i + 1}`,
      productId: sampleProduct.id,
      productName: sampleProduct.name,
      sku: sampleProduct.sku,
      sourceType: 'Purchase',
      batchNumber: `BCH-${String(i + 1).padStart(2, '0')}`,
      initialQuantity: 10,
      remainingQuantity: 10,
      unitCost: 20 + i,
      totalCost: (20 + i) * 10,
      remainingValue: (20 + i) * 10,
      receivedAt: `2026-01-${String(i + 1).padStart(2, '0')}T00:00:00Z`,
      createdAt: `2026-01-${String(i + 1).padStart(2, '0')}T00:00:00Z`,
    }));
    return {
      productId: sampleProduct.id,
      productName: sampleProduct.name,
      sku: sampleProduct.sku,
      defaultCost: 22.5,
      totalQuantity: count * 10,
      totalValue: batches.reduce((s, b) => s + b.remainingValue, 0),
      averageUnitCost: 22.5,
      batches,
    };
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ProductDetails],
      providers: [
        provideNoopAnimations(),
        provideTransloco({
          config: {
            availableLangs: ['en'],
            defaultLang: 'en',
          },
        }),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ProductDetails);
    fixture.componentRef.setInput('product', sampleProduct);
    fixture.componentRef.setInput('showCost', true);
  });

  it('shows 5 batches initially and reveals 5 more per More click until exhausted', () => {
    fixture.componentRef.setInput('batchSummary', makeSummary(12));
    fixture.detectChanges();

    const text = () => fixture.nativeElement.textContent as string;
    const moreBtn = () =>
      fixture.nativeElement.querySelector('.pd-batches-more button') as HTMLButtonElement | null;

    expect(text()).toContain('Stock Cost Batches (12)');
    expect(text()).toContain('BCH-01');
    expect(text()).toContain('BCH-05');
    expect(text()).not.toContain('BCH-06');
    expect(moreBtn()?.textContent?.trim()).toBe('More');

    moreBtn()!.click();
    fixture.detectChanges();
    expect(text()).toContain('BCH-10');
    expect(text()).not.toContain('BCH-11');
    expect(moreBtn()).toBeTruthy();

    moreBtn()!.click();
    fixture.detectChanges();
    expect(text()).toContain('BCH-12');
    expect(moreBtn()).toBeNull();
  });

  it('hides More button when 5 or fewer batches exist and resets to 5 on depleted toggle', () => {
    fixture.componentRef.setInput('batchSummary', makeSummary(5));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.pd-batches-more button')).toBeNull();

    fixture.componentRef.setInput('batchSummary', makeSummary(12));
    fixture.detectChanges();
    fixture.componentInstance.showMoreBatches();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('BCH-10');

    fixture.componentRef.setInput('includeDepletedBatches', true);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('BCH-05');
    expect(fixture.nativeElement.textContent).not.toContain('BCH-06');
  });

  it('displays bottle deposit only for returnable products', () => {
    fixture.componentRef.setInput('product', { ...sampleProduct, isReturnable: false, bottleDepositAmount: 0 });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).not.toContain('Bottle Deposit');

    fixture.componentRef.setInput('product', { ...sampleProduct, isReturnable: true, bottleDepositAmount: 35.5 });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Bottle Deposit');
    expect(fixture.nativeElement.textContent).toContain('35.50 ETB');
  });
});

