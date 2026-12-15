import { PLATFORM_ID, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { provideTransloco } from '@jsverse/transloco';
import { of } from 'rxjs';

import { ProductDetailsPage } from '../products/product-details-page/product-details-page';
import { AddProducts } from './add-products';
import { PosComponent } from '../pos/pos';
import { ProductService } from '../../services/product';
import { CategoryService } from '../../services/category';
import { SupplierService } from '../../services/supplier';
import { CustomerService } from '../../services/customer.service';
import { SaleService } from '../../services/sale.service';
import { BottleTypesService } from '../../core/services/bottle-types';
import { TenantApiService } from '../../services/tenant';
import { ProductStore } from '../../store/products.store';
import { AuthStore } from '../../store/auth.store';
import { ConfirmDialogService } from '../../ui/confirm-dialog/confirm-dialog.service';
import { Product, ProductVariant } from '../../models/products.model';
import { environment } from '../../../environments/environment';

describe('Product Variants Angular Integration', () => {
  describe('ProductService variant API & FormData serialization', () => {
    let service: ProductService;
    let httpMock: HttpTestingController;

    beforeEach(() => {
      TestBed.configureTestingModule({
        providers: [ProductService, provideHttpClient(), provideHttpClientTesting()],
      });
      service = TestBed.inject(ProductService);
      httpMock = TestBed.inject(HttpTestingController);
    });

    afterEach(() => {
      httpMock.verify();
    });

    it('appends variantsJson, variantImages, and variantImageKeys when creating a variant product', () => {
      const file = new File(['img'], 'red-s.png', { type: 'image/png' });
      const payload: Partial<Product> = {
        name: 'T-Shirt',
        sku: 'TSH-BASE',
        hasVariants: true,
        categoryId: 'cat-1',
        variantsJson: JSON.stringify([{ sku: 'TSH-S-BLK', price: 25, cost: 12, stockQuantity: 10, minimumStockLevel: 2, reorderLevel: 4, isActive: true, attributes: [] }]),
      };

      service.create(payload, undefined, { key_1: file }).subscribe();

      const req = httpMock.expectOne(`${environment.apiUrl}/Products`);
      expect(req.request.method).toBe('POST');
      const body = req.request.body as FormData;
      expect(body.get('hasVariants')).toBe('true');
      expect(body.get('variantsJson')).toContain('TSH-S-BLK');
      expect(body.getAll('variantImageKeys')).toEqual(['key_1']);
      expect(body.getAll('variantImages').length).toBe(1);
      req.flush({ id: 'p-1', name: 'T-Shirt' });
    });

    it('queries variants search, status toggle, delete, and tenant attributes', () => {
      service.getTenantVariantAttributes().subscribe();
      const attrReq = httpMock.expectOne(`${environment.apiUrl}/variants/attributes`);
      expect(attrReq.request.method).toBe('GET');
      attrReq.flush([]);

      service.searchVariants({ productId: 'p-1', lowStockOnly: true, pageNumber: 2, pageSize: 25 }).subscribe();
      const searchReq = httpMock.expectOne((r) =>
        r.url === `${environment.apiUrl}/variants` &&
        r.params.get('productId') === 'p-1' &&
        r.params.get('lowStockOnly') === 'true' &&
        r.params.get('pageNumber') === '2'
      );
      expect(searchReq.request.method).toBe('GET');
      searchReq.flush({ items: [], totalCount: 0, pageNumber: 2, pageSize: 25, totalPages: 0 });

      service.setVariantStatus('v-1', false).subscribe();
      const patchReq = httpMock.expectOne(`${environment.apiUrl}/variants/v-1/status`);
      expect(patchReq.request.method).toBe('PATCH');
      expect(patchReq.request.body).toEqual({ isActive: false });
      patchReq.flush({ id: 'v-1', isActive: false });

      service.deleteVariant('v-1').subscribe((res) => {
        expect(res.softDeleted).toBe(true);
      });
      const delReq = httpMock.expectOne(`${environment.apiUrl}/variants/v-1`);
      expect(delReq.request.method).toBe('DELETE');
      delReq.flush({ variantId: 'v-1', productId: 'p-1', variantName: 'S', sku: 'FS001-S', softDeleted: true, permanentlyDeleted: false, message: 'Archived' });
    });
  });

  describe('AddProducts variant builder & validation', () => {
    let fixture: ComponentFixture<AddProducts>;
    let component: AddProducts;
    let createProductSpy: ReturnType<typeof vi.fn>;
    let updateProductSpy: ReturnType<typeof vi.fn>;

    let confirmWarningSpy: ReturnType<typeof vi.fn>;

    beforeEach(async () => {
      createProductSpy = vi.fn();
      updateProductSpy = vi.fn();
      confirmWarningSpy = vi.fn().mockReturnValue(of(true));

      await TestBed.configureTestingModule({
        imports: [AddProducts],
        providers: [
          provideNoopAnimations(),
          provideRouter([]),
          provideTransloco({ config: { availableLangs: ['en'], defaultLang: 'en' } }),
          { provide: PLATFORM_ID, useValue: 'server' },
          { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({}) } } },
          {
            provide: ProductService,
            useValue: {
              getTenantVariantAttributes: vi.fn().mockReturnValue(of([])),
              getById: vi.fn(),
            },
          },
          {
            provide: ProductStore,
            useValue: {
              isLoading: signal(false).asReadonly(),
              error: signal<string | null>(null).asReadonly(),
              createProduct: createProductSpy,
              updateProduct: updateProductSpy,
            },
          },
          { provide: CategoryService, useValue: { getAll: vi.fn().mockReturnValue(of([{ id: 'cat-1', name: 'Apparel' }])) } },
          { provide: SupplierService, useValue: { getAll: vi.fn().mockReturnValue(of([])) } },
          { provide: BottleTypesService, useValue: { getBottleTypes: vi.fn().mockReturnValue(of([])) } },
          { provide: TenantApiService, useValue: { isBottleManagementEnabled: signal(false) } },
          { provide: MatDialog, useValue: { open: vi.fn() } },
          {
            provide: ConfirmDialogService,
            useValue: {
              confirmWarning: confirmWarningSpy,
              confirmDelete: vi.fn().mockReturnValue(of(true)),
            },
          },
        ],
      }).compileComponents();

      fixture = TestBed.createComponent(AddProducts);
      component = fixture.componentInstance;
      fixture.detectChanges();
    });

    afterEach(() => {
      fixture.destroy();
    });

    it('generates multi-attribute Cartesian combinations and preserves customized rows on regenerate', () => {
      component.productForm.patchValue({
        name: 'T-Shirt',
        sku: 'TSH',
        price: 300,
        cost: 150,
        category: 'cat-1',
        hasVariants: true,
      });
      component.onHasVariantsToggle(true);

      // Attribute 0 defaults to 'Size'; add Color as attribute 1
      component.applySuggestedValues(0, ['S', 'M']);
      component.addAttributeRow('Color');
      component.applySuggestedValues(1, ['Black', 'White']);

      component.generateCombinations();

      expect(component.variantRows().length).toBe(4);
      const first = component.variantRows()[0];
      expect(first.name).toBe('S / Black');
      expect(first.sku).toBeTruthy();
      expect(first.price).toBe(300);
      expect(first.cost).toBe(150);

      // Customize first row ID/price and add L size -> regenerated matrix must preserve S / Black
      component.variantRows.update((rows) =>
        rows.map((r, i) => (i === 0 ? { ...r, id: 'existing-id-1', price: 350, barcode: 'BC-S-BLK' } : r))
      );
      component.applySuggestedValues(0, ['L']);
      component.generateCombinations();

      expect(component.variantRows().length).toBe(6);
      const preserved = component.variantRows().find((r) => r.name === 'S / Black');
      expect(preserved?.id).toBe('existing-id-1');
      expect(preserved?.price).toBe(350);
      expect(preserved?.barcode).toBe('BC-S-BLK');
    });

    it('allows removing persisted variants with transaction history via archive confirmation and rejects duplicate SKUs before submit', () => {
      component.productForm.patchValue({
        name: 'Sneakers',
        sku: 'SNK',
        price: 1200,
        cost: 700,
        category: 'cat-1',
        hasVariants: true,
      });
      component.onHasVariantsToggle(true);
      component.applySuggestedValues(0, ['40', '41']);
      component.generateCombinations();

      // Mark first persisted variant as having transaction history and remove it
      const firstKey = component.variantRows()[0].tempKey;
      component.variantRows.update((rows) =>
        rows.map((r) => (r.tempKey === firstKey ? { ...r, id: 'var-40', hasTransactionHistory: true } : r))
      );

      component.removeVariantRow(firstKey);
      expect(confirmWarningSpy).toHaveBeenCalledTimes(1);
      expect(component.variantRows().length).toBe(1);
      expect(component.variantValidationError()).toBeNull();

      // Add a second row with a duplicate SKU and verify duplicate SKU guard still blocks submit
      component.applySuggestedValues(0, ['42']);
      component.generateCombinations();
      component.variantRows.update((rows) => rows.map((r) => ({ ...r, sku: 'DUP-SKU' })));
      component.onSubmit();
      expect(createProductSpy).not.toHaveBeenCalled();
      expect(component.variantValidationError()).toContain('Duplicate variant SKU');
    });

    it('tracks persisted variants to archive when disabling hasVariants', () => {
      component.isEditMode.set(true);
      component.productId.set('prod-edit-1');
      component.productForm.patchValue({
        name: 'Polo Shirt',
        sku: 'FS001',
        price: 500,
        cost: 250,
        category: 'cat-1',
        hasVariants: true,
      });
      component.onHasVariantsToggle(true);
      component.variantRows.set([
        {
          tempKey: 'var-s',
          id: 'var-s',
          name: 'S',
          sku: 'FS001-S',
          barcode: '',
          price: 500,
          cost: 250,
          purchasePrice: 250,
          stockQuantity: 4,
          minimumStockLevel: 1,
          maximumStockLevel: null,
          reorderLevel: 1,
          isActive: true,
          hasTransactionHistory: true,
          removeImage: false,
          attributes: [{ attributeName: 'Size', value: 'S' }],
        },
      ]);

      component.productForm.patchValue({ hasVariants: false });
      component.onHasVariantsToggle(false);
      fixture.detectChanges();

      expect(component.persistedVariantsToRemoveCount()).toBe(1);
      expect(component.archivedOnDisableCount()).toBe(1);

      component.onSubmit();
      expect(updateProductSpy).toHaveBeenCalledTimes(1);
      const arg = updateProductSpy.mock.calls[0][0];
      expect(arg.payload.hasVariants).toBe(false);
      expect(arg.payload.variantsJson).toBe('[]');
    });

    it('submits valid variantsJson payload on create', () => {
      component.productForm.patchValue({
        name: 'Cola',
        sku: 'COLA',
        price: 50,
        cost: 25,
        category: 'cat-1',
        hasVariants: true,
      });
      component.onHasVariantsToggle(true);
      component.onAttributeNameChange(0, 'Volume');
      component.applySuggestedValues(0, ['300ml', '1L']);
      component.generateCombinations();

      component.onSubmit();

      expect(createProductSpy).toHaveBeenCalledTimes(1);
      const arg = createProductSpy.mock.calls[0][0];
      expect(arg.payload.hasVariants).toBe(true);
      const parsed = JSON.parse(arg.payload.variantsJson);
      expect(parsed.length).toBe(2);
      expect(parsed.map((v: any) => v.name)).toEqual(['300ml', '1L']);
    });

    it('renders quick attribute buttons without RAM or Storage', () => {
      component.productForm.patchValue({ hasVariants: true });
      component.onHasVariantsToggle(true);
      fixture.detectChanges();

      const chips = Array.from<HTMLButtonElement>(
        fixture.nativeElement.querySelectorAll('.attribute-presets .preset-chip')
      ).map((btn) => btn.textContent?.trim());

      expect(chips).toEqual(['+ Size', '+ Color', '+ Volume', '+ Material']);
      expect(chips.some((c) => /RAM|Storage/i.test(c ?? ''))).toBe(false);
    });
  });

  describe('PosComponent variant selection & barcode resolution', () => {
    let fixture: ComponentFixture<PosComponent>;
    let component: PosComponent;
    let dialogSpy: { open: ReturnType<typeof vi.fn> };
    let getByBarcodeSpy: ReturnType<typeof vi.fn>;

    const variantSmall: ProductVariant = {
      id: 'var-s',
      productId: 'prod-1',
      name: 'S / Black',
      sku: 'TSH-S-BLK',
      barcode: '111222333',
      combinationKey: 'color=black|size=s',
      price: 250,
      cost: 120,
      purchasePrice: 120,
      stockQuantity: 3,
      minimumStockLevel: 1,
      reorderLevel: 2,
      isActive: true,
      createdAt: '2026-12-11T00:00:00Z',
      attributes: [],
    };

    const variantLarge: ProductVariant = {
      ...variantSmall,
      id: 'var-l',
      name: 'L / White',
      sku: 'TSH-L-WHT',
      barcode: '444555666',
      combinationKey: 'color=white|size=l',
      price: 300,
      stockQuantity: 5,
    };

    const variantProduct: Product = {
      id: 'prod-1',
      name: 'T-Shirt',
      sku: 'TSH',
      description: 'Cotton Tee',
      price: 250,
      cost: 120,
      quantityInStock: 8,
      minimumStock: 2,
      isActive: true,
      hasVariants: true,
      categoryId: 'cat-1',
      supplierId: null,
      createdAt: '2026-12-11T00:00:00Z',
      updatedAt: null,
      variants: [variantSmall, variantLarge],
    };

    beforeEach(async () => {
      dialogSpy = {
        open: vi.fn().mockReturnValue({ afterClosed: () => of(variantSmall) }),
      };
      getByBarcodeSpy = vi.fn().mockReturnValue(
        of({ ...variantProduct, matchedVariantId: variantLarge.id, matchedVariant: variantLarge })
      );

      await TestBed.configureTestingModule({
        imports: [PosComponent],
        providers: [
          provideNoopAnimations(),
          provideTransloco({ config: { availableLangs: ['en'], defaultLang: 'en' } }),
          {
            provide: ProductService,
            useValue: {
              getAll: vi.fn().mockReturnValue(of({ items: [variantProduct], totalCount: 1 })),
              getProductVariants: vi.fn().mockReturnValue(of([variantSmall, variantLarge])),
              getByBarcode: getByBarcodeSpy,
            },
          },
          { provide: CategoryService, useValue: { getAll: vi.fn().mockReturnValue(of([])) } },
          { provide: CustomerService, useValue: { getAll: vi.fn().mockReturnValue(of([])) } },
          { provide: SaleService, useValue: { createSale: vi.fn() } },
          {
            provide: TenantApiService,
            useValue: {
              isBottleManagementEnabled: signal(false),
              isPaymentVerificationEnabled: signal(false),
              getPosPaymentVerification: vi.fn().mockReturnValue(of({ enabled: false })),
            },
          },
          { provide: MatDialog, useValue: dialogSpy },
          { provide: MatSnackBar, useValue: { open: vi.fn() } },
          { provide: ConfirmDialogService, useValue: { confirmDelete: vi.fn().mockReturnValue(of(false)) } },
        ],
      }).compileComponents();

      fixture = TestBed.createComponent(PosComponent);
      component = fixture.componentInstance;
      fixture.detectChanges();
    });

    afterEach(() => {
      fixture.destroy();
    });

    it('opens variant selector for variant products and keeps distinct cart lines per variant', () => {
      const openSpy = vi
        .spyOn((component as any).dialog, 'open')
        .mockReturnValue({ afterClosed: () => of(variantSmall) });

      component.addToCart(variantProduct);
      expect(openSpy).toHaveBeenCalledTimes(1);

      // Add second distinct variant directly via barcode scan
      component.onBarcodeScanned('444555666');

      expect(component.cart().length).toBe(2);
      expect(component.cart()[0].variant?.id).toBe('var-s');
      expect(component.cart()[1].variant?.id).toBe('var-l');
      expect(component.cartSubtotal()).toBe(550);
    });

    it('rejects inactive variant returned by barcode scan', () => {
      getByBarcodeSpy.mockReturnValueOnce(
        of({
          ...variantProduct,
          matchedVariantId: 'var-inactive',
          matchedVariant: { ...variantLarge, id: 'var-inactive', isActive: false },
        })
      );

      component.onBarcodeScanned('INACTIVE-BC');
      expect(component.cart().length).toBe(0);
    });
  });

  describe('ProductDetailsPage variant removal with transaction history', () => {
    it('enables deleting history-linked variant using archive confirmation and calls deleteVariant API', async () => {
      const deleteVariantSpy = vi.fn().mockReturnValue(
        of({
          variantId: 'var-s',
          productId: 'prod-1',
          variantName: 'S',
          sku: 'FS001-S',
          softDeleted: true,
          permanentlyDeleted: false,
          message: 'Variant archived safely.',
        })
      );
      const confirmWarningSpy = vi.fn().mockReturnValue(of(true));
      const historyVariant: ProductVariant = {
        id: 'var-s',
        productId: 'prod-1',
        name: 'S',
        sku: 'FS001-S',
        combinationKey: 'size=s',
        price: 500,
        cost: 250,
        purchasePrice: 250,
        stockQuantity: 3,
        minimumStockLevel: 1,
        reorderLevel: 1,
        isActive: true,
        hasTransactionHistory: true,
        createdAt: '2026-12-11T00:00:00Z',
        attributes: [{ attributeId: 'a-1', valueId: 'v-1', attributeName: 'Size', value: 'S', displayOrder: 0 }],
      };

      await TestBed.configureTestingModule({
        imports: [ProductDetailsPage],
        providers: [
          provideNoopAnimations(),
          provideRouter([]),
          provideTransloco({ config: { availableLangs: ['en'], defaultLang: 'en' } }),
          { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({ id: 'prod-1' }) } } },
          {
            provide: ProductService,
            useValue: {
              getById: vi.fn().mockReturnValue(
                of({
                  id: 'prod-1',
                  name: 'Fashion Shirt',
                  sku: 'FS001',
                  description: '',
                  price: 500,
                  cost: 250,
                  quantityInStock: 3,
                  hasVariants: true,
                  isActive: true,
                  categoryId: 'cat-1',
                  supplierId: null,
                  createdAt: '2026-12-11T00:00:00Z',
                  updatedAt: null,
                  variants: [historyVariant],
                })
              ),
              deleteVariant: deleteVariantSpy,
              setVariantStatus: vi.fn(),
            },
          },
          { provide: CategoryService, useValue: { getAll: vi.fn().mockReturnValue(of([])) } },
          { provide: SupplierService, useValue: { getAll: vi.fn().mockReturnValue(of([])) } },
          { provide: AuthStore, useValue: { userRole: signal('Admin') } },
          { provide: MatSnackBar, useValue: { open: vi.fn() } },
          {
            provide: ConfirmDialogService,
            useValue: {
              confirmWarning: confirmWarningSpy,
              confirmDelete: vi.fn().mockReturnValue(of(true)),
            },
          },
        ],
      }).compileComponents();

      const fixture = TestBed.createComponent(ProductDetailsPage);
      fixture.detectChanges();

      const deleteButtons = fixture.nativeElement.querySelectorAll('.pv-actions button[color="warn"]');
      expect(deleteButtons.length).toBe(1);
      expect(deleteButtons[0].disabled).toBe(false);

      deleteButtons[0].click();
      expect(confirmWarningSpy).toHaveBeenCalledTimes(1);
      expect(deleteVariantSpy).toHaveBeenCalledWith('var-s');
      fixture.destroy();
    });
  });
});
