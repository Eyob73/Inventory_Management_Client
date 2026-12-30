import { describe, it, expect, beforeEach, vi } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideAnimations } from '@angular/platform-browser/animations';
import { of } from 'rxjs';
import { PosComponent } from './pos';
import { TenantApiService } from '../../services/tenant';
import { ProductService } from '../../services/product';
import { CategoryService } from '../../services/category';
import { CustomerService } from '../../services/customer.service';
import { SaleService } from '../../services/sale.service';
import { provideTransloco } from '@jsverse/transloco';

describe('PosComponent - Payment Verification Toggle Integration', () => {
  let component: PosComponent;
  let fixture: ComponentFixture<PosComponent>;
  let tenantApiService: TenantApiService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PosComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideAnimations(),
        {
          provide: ProductService,
          useValue: {
            getAll: vi.fn().mockReturnValue(of({ items: [], totalCount: 0 }))
          }
        },
        {
          provide: CategoryService,
          useValue: {
            getAll: vi.fn().mockReturnValue(of([]))
          }
        },
        {
          provide: CustomerService,
          useValue: {
            getAll: vi.fn().mockReturnValue(of([]))
          }
        },
        {
          provide: SaleService,
          useValue: {
            createSale: vi.fn().mockReturnValue(of({}))
          }
        },
        provideTransloco({
          config: {
            availableLangs: ['en', 'am', 'om'],
            defaultLang: 'en',
          }
        })
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(PosComponent);
    component = fixture.componentInstance;
    tenantApiService = TestBed.inject(TenantApiService);
  });

  it('should initialize with payment verification disabled by default', () => {
    expect(component.isPaymentVerificationEnabled()).toBe(false);
  });

  it('should open payment verification modal when setting is enabled and payment is electronic', () => {
    tenantApiService.isPaymentVerificationEnabled.set(true);
    component.paymentMethod.set('Telebirr');

    // Add a dummy item to cart
    component.cart.set([
      {
        product: { id: 'p1', name: 'Product 1', price: 100, quantityInStock: 10 } as any,
        quantity: 1,
        discountAmount: 0,
        isBottleExchange: false,
        bottleDepositAmount: 0
      }
    ]);

    const openVerificationSpy = vi.spyOn(component as any, 'openPaymentVerificationModal').mockImplementation(() => {});
    const openConfirmSpy = vi.spyOn(component as any, 'openConfirmSaleModal').mockImplementation(() => {});

    component.completeSale();

    expect(openVerificationSpy).toHaveBeenCalled();
    expect(openConfirmSpy).not.toHaveBeenCalled();
  });

  it('should skip payment verification modal and go directly to confirm modal when setting is disabled', () => {
    tenantApiService.isPaymentVerificationEnabled.set(false);
    component.paymentMethod.set('Telebirr');

    // Add a dummy item to cart
    component.cart.set([
      {
        product: { id: 'p1', name: 'Product 1', price: 100, quantityInStock: 10 } as any,
        quantity: 1,
        discountAmount: 0,
        isBottleExchange: false,
        bottleDepositAmount: 0
      }
    ]);

    const openVerificationSpy = vi.spyOn(component as any, 'openPaymentVerificationModal').mockImplementation(() => {});
    const openConfirmSpy = vi.spyOn(component as any, 'openConfirmSaleModal').mockImplementation(() => {});

    component.completeSale();

    expect(openVerificationSpy).not.toHaveBeenCalled();
    expect(openConfirmSpy).toHaveBeenCalled();
  });

  it('should proceed directly to confirm sale modal for cash payment regardless of setting', () => {
    tenantApiService.isPaymentVerificationEnabled.set(true);
    component.paymentMethod.set('Cash');

    component.cart.set([
      {
        product: { id: 'p1', name: 'Product 1', price: 100, quantityInStock: 10 } as any,
        quantity: 1,
        discountAmount: 0,
        isBottleExchange: false,
        bottleDepositAmount: 0
      }
    ]);

    const openVerificationSpy = vi.spyOn(component as any, 'openPaymentVerificationModal').mockImplementation(() => {});
    const openConfirmSpy = vi.spyOn(component as any, 'openConfirmSaleModal').mockImplementation(() => {});

    component.completeSale();

    expect(openVerificationSpy).not.toHaveBeenCalled();
    expect(openConfirmSpy).toHaveBeenCalled();
  });

  it('should reset all cart and customer state when clearCart is called', () => {
    component.cart.set([
      {
        product: { id: 'p1', name: 'Product 1', price: 100, quantityInStock: 10 } as any,
        quantity: 1,
        discountAmount: 0,
        isBottleExchange: false,
        bottleDepositAmount: 0
      }
    ]);
    component.selectedCustomerId.set('cust-1');
    component.manualCustomerName.set('Test Customer');
    component.discountAmount.set(50);
    component.taxRatePercent.set(15);
    component.baseTaxRatePercent.set(10);
    component.amountReceived.set(100);

    component.clearCart();

    expect(component.cart().length).toBe(0);
    expect(component.selectedCustomerId()).toBeNull();
    expect(component.manualCustomerName()).toBe('');
    expect(component.discountAmount()).toBe(0);
    expect(component.taxRatePercent()).toBe(0);
    expect(component.baseTaxRatePercent()).toBe(0);
    expect(component.amountReceived()).toBe(0);
  });

  it('should toggle 15% tax on and off via the tax button and restore prior tax rate', () => {
    vi.spyOn(tenantApiService, 'getPosPaymentVerification').mockReturnValue(of({ enabled: false } as any));
    component.cart.set([
      {
        product: { id: 'p1', name: 'Product 1', price: 450, quantityInStock: 10, isActive: true } as any,
        quantity: 1,
        discountAmount: 0,
        isBottleExchange: true,
        bottleDepositAmount: 0
      }
    ]);
    component.checkoutState.set('paymentVerified');
    component.activeVerificationId.set('ver-1');

    fixture.detectChanges();

    const taxBtn: HTMLButtonElement | null = fixture.nativeElement.querySelector('[data-purpose="tax-15-btn"]');
    expect(taxBtn).toBeTruthy();
    expect(taxBtn!.classList.contains('tax-preset-btn--active')).toBe(false);
    expect(taxBtn!.getAttribute('aria-pressed')).toBe('false');

    // Toggle 15% tax on
    taxBtn!.click();
    fixture.detectChanges();

    expect(component.taxRatePercent()).toBe(15);
    expect(component.isTax15Active()).toBe(true);
    expect(component.calculatedTax()).toBeCloseTo(67.5, 2);
    expect(component.grandTotal()).toBeCloseTo(517.5, 2);
    expect(component.amountReceived()).toBeCloseTo(517.5, 2);
    expect(component.activeVerificationId()).toBeNull();
    expect(component.checkoutState()).toBe('idle');
    expect(taxBtn!.classList.contains('tax-preset-btn--active')).toBe(true);
    expect(taxBtn!.getAttribute('aria-pressed')).toBe('true');

    // Toggle 15% tax off -> restores 0
    taxBtn!.click();
    fixture.detectChanges();

    expect(component.taxRatePercent()).toBe(0);
    expect(component.isTax15Active()).toBe(false);
    expect(component.calculatedTax()).toBe(0);
    expect(component.grandTotal()).toBeCloseTo(450, 2);
    expect(taxBtn!.classList.contains('tax-preset-btn--active')).toBe(false);
    expect(taxBtn!.getAttribute('aria-pressed')).toBe('false');

    // Manual 10% -> toggle 15% on -> toggle off restores 10%
    component.onTaxRateChange(10);
    expect(component.baseTaxRatePercent()).toBe(10);
    component.toggleVatTax();
    expect(component.taxRatePercent()).toBe(15);
    expect(component.baseTaxRatePercent()).toBe(10);
    component.toggleVatTax();
    expect(component.taxRatePercent()).toBe(10);
    expect(component.baseTaxRatePercent()).toBe(10);

    // Manual 15% -> activates button -> toggle off resets to 0
    component.onTaxRateChange(15);
    expect(component.isTax15Active()).toBe(true);
    component.toggleVatTax();
    expect(component.taxRatePercent()).toBe(0);
    expect(component.baseTaxRatePercent()).toBe(0);

    fixture.destroy();
  });

  it('should apply 15% tax only to taxable base (subtotal minus discount), excluding bottle deposits', () => {
    tenantApiService.isBottleManagementEnabled.set(true);
    component.cart.set([
      {
        product: {
          id: 'p1',
          name: 'Ambo Water Crate',
          price: 450,
          quantityInStock: 20,
          isActive: true,
          isReturnable: true,
          bottleDepositAmount: 300
        } as any,
        quantity: 3,
        discountAmount: 0,
        isBottleExchange: false,
        bottleDepositAmount: 300
      }
    ]);
    component.discountAmount.set(50);
    component.additionalBottleDeposit.set(100);

    // Subtotal 1350 - discount 50 = 1300 taxable base
    // Deposits: 3*300 + 100 = 1000
    expect(component.grandTotal()).toBeCloseTo(2300, 2);

    component.toggleVatTax();

    // 15% of 1300 = 195 -> 1300 + 195 + 1000 = 2495
    expect(component.calculatedTax()).toBeCloseTo(195, 2);
    expect(component.grandTotal()).toBeCloseTo(2495, 2);
    expect(component.amountReceived()).toBeCloseTo(2495, 2);
  });

  it('should reconcile cart bottle deposits when fresh products load (including updated deposit to 0)', () => {
    tenantApiService.isBottleManagementEnabled.set(true);
    component.cart.set([
      {
        product: {
          id: 'p-ret-1',
          name: 'Glass Soda',
          price: 50,
          quantityInStock: 10,
          isActive: true,
          isReturnable: true,
          bottleTypeId: 'bt-1',
          bottleDepositAmount: 20
        } as any,
        quantity: 2,
        discountAmount: 0,
        isBottleExchange: false,
        bottleDepositAmount: 20
      }
    ]);
    expect(component.totalBottleDeposit()).toBe(40);

    const productService = TestBed.inject(ProductService) as any;
    productService.getAll.mockReturnValue(
      of({
        items: [
          {
            id: 'p-ret-1',
            name: 'Glass Soda',
            price: 50,
            quantityInStock: 10,
            isActive: true,
            isReturnable: true,
            bottleTypeId: 'bt-1',
            bottleDepositAmount: 35
          }
        ],
        totalCount: 1
      })
    );

    component.loadProducts();
    expect(component.cart()[0].bottleDepositAmount).toBe(35);
    expect(component.cart()[0].product.bottleDepositAmount).toBe(35);
    expect(component.totalBottleDeposit()).toBe(70);

    productService.getAll.mockReturnValue(
      of({
        items: [
          {
            id: 'p-ret-1',
            name: 'Glass Soda',
            price: 50,
            quantityInStock: 10,
            isActive: true,
            isReturnable: true,
            bottleTypeId: 'bt-1',
            bottleDepositAmount: 0
          }
        ],
        totalCount: 1
      })
    );

    component.loadProducts();
    expect(component.cart()[0].bottleDepositAmount).toBe(0);
    expect(component.totalBottleDeposit()).toBe(0);
  });

  it('should clamp manual tax rate changes to 0..100 and ignore invalid input', () => {
    component.onTaxRateChange(-5);
    expect(component.taxRatePercent()).toBe(0);

    component.onTaxRateChange(150);
    expect(component.taxRatePercent()).toBe(100);

    component.onTaxRateChange('');
    expect(component.taxRatePercent()).toBe(0);

    component.onTaxRateChange(null);
    expect(component.taxRatePercent()).toBe(0);
  });

  it('should render product cards without mobile tap-highlight and preserve surface background', () => {
    const productService = TestBed.inject(ProductService) as any;
    productService.getAll.mockReturnValue(
      of({
        items: [
          { id: 'p1', name: 'Test Water', price: 25, quantityInStock: 10, isActive: true }
        ],
        totalCount: 1
      })
    );
    vi.spyOn(tenantApiService, 'getPosPaymentVerification').mockReturnValue(of({ enabled: false } as any));

    fixture.detectChanges();

    const card: HTMLElement | null = fixture.nativeElement.querySelector('[data-purpose="product-card"]');
    expect(card).toBeTruthy();

    const cardStyle = getComputedStyle(card!);
    expect(cardStyle.touchAction).toBe('manipulation');
    expect(cardStyle.userSelect).toBe('none');
    expect(cardStyle.background || cardStyle.backgroundColor).toContain('var(--surface)');

    const componentCss = Array.from(document.querySelectorAll('style'))
      .map((s) => s.textContent ?? '')
      .join('\n');
    expect(componentCss).toMatch(/-webkit-tap-highlight-color:\s*transparent/);

    card!.click();
    expect(component.cart().length).toBe(1);
    fixture.destroy();
  });

  it('should show minus button on product cards only when in cart and decrement without bubbling to add', () => {
    const product = { id: 'p1', name: 'Test Water', price: 25, quantityInStock: 10, isActive: true } as any;
    const productService = TestBed.inject(ProductService) as any;
    productService.getAll.mockReturnValue(of({ items: [product], totalCount: 1 }));
    vi.spyOn(tenantApiService, 'getPosPaymentVerification').mockReturnValue(of({ enabled: false } as any));

    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[data-purpose="card-decrement-btn"]')).toBeNull();

    const card: HTMLElement = fixture.nativeElement.querySelector('[data-purpose="product-card"]');
    card.click();
    card.click();
    fixture.detectChanges();

    expect(component.cartQuantities().get('p1')).toBe(2);
    const minusBtn: HTMLButtonElement | null = fixture.nativeElement.querySelector('[data-purpose="card-decrement-btn"]');
    expect(minusBtn).toBeTruthy();

    minusBtn!.click();
    fixture.detectChanges();
    expect(component.cartQuantities().get('p1')).toBe(1);

    minusBtn!.click();
    fixture.detectChanges();
    expect(component.cart().length).toBe(0);
    expect(fixture.nativeElement.querySelector('[data-purpose="card-decrement-btn"]')).toBeNull();

    fixture.destroy();
  });

  it('should decrement the most recently added variant line when decreasing a variant product from its card', () => {
    const product = { id: 'pv1', name: 'Soda', price: 30, quantityInStock: 20, hasVariants: true, isActive: true } as any;
    const small = { id: 'v1', name: 'Small', sku: 'S-1', price: 30, stockQuantity: 10, isActive: true } as any;
    const large = { id: 'v2', name: 'Large', sku: 'L-1', price: 50, stockQuantity: 10, isActive: true } as any;

    component.addVariantToCart(product, small);
    component.addVariantToCart(product, large);
    component.addVariantToCart(product, large);

    expect(component.cartQuantities().get('pv1')).toBe(3);

    component.decrementFromCard(product);
    expect(component.cart()[0].quantity).toBe(1);
    expect(component.cart()[1].quantity).toBe(1);

    component.decrementFromCard(product);
    expect(component.cart().length).toBe(1);
    expect(component.cart()[0].variant?.id).toBe('v1');
  });

  describe('Manual quantity input on product cards', () => {
    const setupProduct = (overrides: Record<string, any> = {}) => {
      const product = {
        id: 'p1',
        name: 'Test Water',
        price: 25,
        quantityInStock: 10,
        isActive: true,
        ...overrides,
      } as any;
      const productService = TestBed.inject(ProductService) as any;
      productService.getAll.mockReturnValue(of({ items: [product], totalCount: 1 }));
      vi.spyOn(tenantApiService, 'getPosPaymentVerification').mockReturnValue(of({ enabled: false } as any));
      fixture.detectChanges();
      return product;
    };

    const setQtyInput = (value: string) => {
      const input: HTMLInputElement = fixture.nativeElement.querySelector('[data-purpose="card-qty-input"]');
      input.value = value;
      input.dispatchEvent(new Event('input'));
      fixture.detectChanges();
      return input;
    };

    const clickAddBtn = () => {
      const btn: HTMLButtonElement = fixture.nativeElement.querySelector('[data-purpose="card-add-btn"]');
      btn.click();
      fixture.detectChanges();
    };

    it('should default quantity input to 1 and add 1 on single click without bubbling', () => {
      setupProduct();
      const input: HTMLInputElement = fixture.nativeElement.querySelector('[data-purpose="card-qty-input"]');
      expect(input.value).toBe('1');
      expect(input.getAttribute('aria-invalid')).toBe('false');

      // Clicking the input itself must not add to cart
      input.click();
      fixture.detectChanges();
      expect(component.cart().length).toBe(0);

      clickAddBtn();
      expect(component.cart().length).toBe(1);
      expect(component.cart()[0].quantity).toBe(1);
      expect(component.cartSubtotal()).toBe(25);
      expect(component.grandTotal()).toBe(25);
      expect(input.value).toBe('1');
      fixture.destroy();
    });

    it('should add manually entered quantity and reset input to 1 after adding', () => {
      setupProduct({ price: 50, quantityInStock: 10 });
      const input = setQtyInput('4');
      expect(input.value).toBe('4');

      clickAddBtn();
      expect(component.cart().length).toBe(1);
      expect(component.cart()[0].quantity).toBe(4);
      expect(component.cartItemCount()).toBe(4);
      expect(component.cartSubtotal()).toBe(200);
      expect(component.grandTotal()).toBe(200);
      expect(input.value).toBe('1');
      fixture.destroy();
    });

    it('should support pressing Enter in the quantity input to add that quantity', () => {
      setupProduct({ price: 30, quantityInStock: 10 });
      const input = setQtyInput('3');
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', cancelable: true, bubbles: true }));
      fixture.detectChanges();

      expect(component.cart().length).toBe(1);
      expect(component.cart()[0].quantity).toBe(3);
      expect(component.cartSubtotal()).toBe(90);
      expect(input.value).toBe('1');
      fixture.destroy();
    });

    it('should update existing cart line without creating duplicates when adding same product multiple times', () => {
      setupProduct({ price: 40, quantityInStock: 10 });

      setQtyInput('3');
      clickAddBtn();
      expect(component.cart().length).toBe(1);
      expect(component.cart()[0].quantity).toBe(3);

      // Add again with default quantity 1
      clickAddBtn();
      expect(component.cart().length).toBe(1);
      expect(component.cart()[0].quantity).toBe(4);

      // Add again with manual quantity 2
      setQtyInput('2');
      clickAddBtn();
      expect(component.cart().length).toBe(1);
      expect(component.cart()[0].quantity).toBe(6);
      expect(component.cartSubtotal()).toBe(240);
      expect(component.grandTotal()).toBe(240);
      fixture.destroy();
    });

    it('should update tax and bottle deposit calculations correctly for multi-quantity adds', () => {
      tenantApiService.isBottleManagementEnabled.set(true);
      setupProduct({
        price: 100,
        quantityInStock: 10,
        isReturnable: true,
        bottleDepositAmount: 20,
      });

      setQtyInput('3');
      clickAddBtn();
      component.setBottleExchange(0, false);
      component.toggleVatTax();

      expect(component.cartSubtotal()).toBe(300);
      expect(component.calculatedTax()).toBeCloseTo(45, 2);
      expect(component.totalBottleDeposit()).toBe(60);
      expect(component.grandTotal()).toBeCloseTo(405, 2);
      fixture.destroy();
    });

    it('should prevent adding quantities exceeding available stock (initial and combined with cart)', () => {
      setupProduct({ quantityInStock: 5 });

      const snackSpy = vi.spyOn((component as any).snackBar, 'open');

      // Initial add exceeds stock
      const input = setQtyInput('6');
      expect(input.getAttribute('aria-invalid')).toBe('true');
      clickAddBtn();
      expect(component.cart().length).toBe(0);
      expect(input.value).toBe('6');
      expect(snackSpy).toHaveBeenCalledWith(
        expect.stringContaining('Available stock'),
        'Close',
        expect.any(Object)
      );

      // Add valid qty 3
      setQtyInput('3');
      clickAddBtn();
      expect(component.cart()[0].quantity).toBe(3);

      // Try adding 3 more (3 + 3 > 5)
      setQtyInput('3');
      expect(input.getAttribute('aria-invalid')).toBe('true');
      clickAddBtn();
      expect(component.cart()[0].quantity).toBe(3);
      expect(input.value).toBe('3');
      expect(snackSpy).toHaveBeenLastCalledWith(
        expect.stringContaining('Only 2 more available'),
        'Close',
        expect.any(Object)
      );

      // Add exact remaining 2
      setQtyInput('2');
      clickAddBtn();
      expect(component.cart()[0].quantity).toBe(5);
      fixture.destroy();
    });

    it('should reject empty, zero, negative, decimal, and invalid quantity values without coercing', () => {
      setupProduct({ quantityInStock: 10 });
      const snackSpy = vi.spyOn((component as any).snackBar, 'open');

      for (const badValue of ['', '0', '00', '-2', '1.5', 'abc']) {
        const input = setQtyInput(badValue);
        expect(input.getAttribute('aria-invalid')).toBe('true');
        clickAddBtn();
        expect(component.cart().length).toBe(0);
        expect(snackSpy).toHaveBeenLastCalledWith(
          'Please enter a valid positive whole number quantity.',
          'Close',
          expect.any(Object)
        );
      }

      // Direct method calls should also reject invalid quantities
      expect(component.addToCart({ id: 'p1', name: 'Test Water', price: 25, quantityInStock: 10 } as any, 0)).toBe(false);
      expect(component.addToCart({ id: 'p1', name: 'Test Water', price: 25, quantityInStock: 10 } as any, -3)).toBe(false);
      expect(component.addToCart({ id: 'p1', name: 'Test Water', price: 25, quantityInStock: 10 } as any, 1.5)).toBe(false);
      expect(component.cart().length).toBe(0);
      fixture.destroy();
    });

    it('should disable quantity input and add button for out-of-stock products', () => {
      setupProduct({ quantityInStock: 0 });
      const input: HTMLInputElement = fixture.nativeElement.querySelector('[data-purpose="card-qty-input"]');
      const btn: HTMLButtonElement = fixture.nativeElement.querySelector('[data-purpose="card-add-btn"]');
      expect(input.disabled).toBe(true);
      expect(btn.disabled).toBe(true);
      fixture.destroy();
    });

    it('should pass manual quantity through variant selector and validate variant stock', () => {
      const small = { id: 'v1', name: 'Small', sku: 'S-1', price: 30, stockQuantity: 4, isActive: true } as any;
      const product = setupProduct({
        id: 'pv1',
        name: 'Soda',
        price: 30,
        quantityInStock: 4,
        hasVariants: true,
        variants: [small],
      });

      const dialogSpy = vi.spyOn((component as any).dialog, 'open').mockReturnValue({
        afterClosed: () => of(small),
      });

      setQtyInput('3');
      clickAddBtn();
      expect(dialogSpy).toHaveBeenCalled();
      expect(component.cart().length).toBe(1);
      expect(component.cart()[0].variant?.id).toBe('v1');
      expect(component.cart()[0].quantity).toBe(3);
      expect(component.getQuantityInput(product.id)).toBe('1');

      // Exceeding variant stock (3 + 2 > 4)
      setQtyInput('2');
      clickAddBtn();
      expect(component.cart()[0].quantity).toBe(3);
      expect(component.getQuantityInput(product.id)).toBe('2');
      fixture.destroy();
    });

    it('should still add quantity 1 on barcode scan even when card input has a different number', () => {
      const product = setupProduct({ barcode: '123456', quantityInStock: 10 });
      const productService = TestBed.inject(ProductService) as any;
      productService.getByBarcode = vi.fn().mockReturnValue(of(product));

      setQtyInput('5');
      component.onBarcodeScanned('123456');

      expect(component.cart().length).toBe(1);
      expect(component.cart()[0].quantity).toBe(1);
      expect(component.getQuantityInput('p1')).toBe('5');
      fixture.destroy();
    });

    it('should reset card quantity inputs when clearCart is called', () => {
      setupProduct({ quantityInStock: 10 });
      const input = setQtyInput('4');
      expect(component.getQuantityInput('p1')).toBe('4');

      component.clearCart();
      fixture.detectChanges();

      expect(component.getQuantityInput('p1')).toBe('1');
      expect(input.value).toBe('1');
      fixture.destroy();
    });
  });
});

