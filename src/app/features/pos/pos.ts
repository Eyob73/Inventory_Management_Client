import { Component, OnInit, OnDestroy, signal, computed, inject, effect } from '@angular/core';
import { TenantApiService } from '../../services/tenant';
import { PermissionStore } from '../../store/permission.store';
import { PERMISSIONS } from '../../constants/permissions';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

// Material Imports
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatSelectModule } from '@angular/material/select';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatTabsModule } from '@angular/material/tabs';
import { MatCardModule } from '@angular/material/card';
import { MatChipsModule } from '@angular/material/chips';
import { MatDividerModule } from '@angular/material/divider';
import { MatSnackBarModule, MatSnackBar } from '@angular/material/snack-bar';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatDialogModule, MatDialog } from '@angular/material/dialog';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';

// Services & Models
import { ProductService } from '../../services/product';
import { CategoryService, Category } from '../../services/category';
import { CustomerService, Customer } from '../../services/customer.service';
import { SaleService } from '../../services/sale.service';
import { BottleInventoryStore } from '../../store/bottle-inventory.store';
import { BottleDashboardStore } from '../../store/bottle-dashboard.store';
import { BottleTransactionsStore } from '../../store/bottle-transactions.store';
import { CustomerBottlesStore } from '../../store/customer-bottles.store';
import { Product, ProductVariant } from '../../models/products.model';
import { CreateSaleRequest, Sale } from '../../models/sale.model';
import { BarcodeScannerDialog } from '../../shared/components/barcode-scanner-dialog/barcode-scanner-dialog';
import { PosVariantSelectorDialogComponent } from './components/pos-variant-selector-dialog/pos-variant-selector-dialog';
import { SaleDetailsDialogComponent } from '../../component/sale-details-dialog/sale-details-dialog';
import { TranslocoDirective, TranslocoService } from '@jsverse/transloco';
import { ConfirmDialogService } from '../../ui/confirm-dialog/confirm-dialog.service';
import { CustomerDialogComponent } from '../customers/customer-dialog/customer-dialog';
import { environment } from '../../../environments/environment';
import {
  PosPaymentVerificationDialogComponent,
  PosPaymentVerificationDialogResult
} from './components/pos-payment-verification-dialog/pos-payment-verification-dialog';
import { setDraft, getDraft, removeDraft } from '../../utils/draft-storage';

export type PosCheckoutState =
  | 'idle'
  | 'verifyingPayment'
  | 'paymentVerified'
  | 'verificationFailed'
  | 'verificationSkipped'
  | 'confirmingSale'
  | 'saleCompleted';

export interface CartItem {
  product: Product;
  variant?: ProductVariant | null;
  quantity: number;
  discountAmount: number;
  isBottleExchange: boolean;
  bottleDepositAmount: number;
}

export interface PosDraft {
  cart: CartItem[];
  selectedCustomerId: string | null;
  manualCustomerName: string;
  paymentMethod: string;
  amountReceived: number;
  discountAmount: number;
  taxRatePercent: number;
  baseTaxRatePercent?: number;
  additionalBottleDeposit: number;
  saleNotes: string;
  showNotes: boolean;
  savedAt?: number;
}

@Component({
  selector: 'app-pos',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatIconModule,
    MatSelectModule,
      MatCheckboxModule,
    MatTabsModule,
    MatCardModule,
    MatChipsModule,
    MatDividerModule,
    MatSnackBarModule,
    MatProgressSpinnerModule,
    MatDialogModule,
    MatTooltipModule,
    MatPaginatorModule
  , TranslocoDirective],
  templateUrl: './pos.html',
  styleUrl: './pos.scss'
})
export class PosComponent implements OnInit, OnDestroy {
  private productService = inject(ProductService);
  private categoryService = inject(CategoryService);
  private customerService = inject(CustomerService);
  private saleService = inject(SaleService);
  private bottleInventoryStore = inject(BottleInventoryStore);
  private bottleDashboardStore = inject(BottleDashboardStore);
  private bottleTransactionsStore = inject(BottleTransactionsStore);
  private customerBottlesStore = inject(CustomerBottlesStore);
  private snackBar = inject(MatSnackBar);
  private dialog = inject(MatDialog);
  private confirmDialog = inject(ConfirmDialogService);
  private translocoService = inject(TranslocoService);
  private tenantService = inject(TenantApiService);
  private permissionStore = inject(PermissionStore);

  readonly canApplyDiscount = computed(() =>
    !this.permissionStore.isLoaded() || this.permissionStore.can(PERMISSIONS.SALES.APPLY_DISCOUNT)
  );

  readonly baseUrl = environment.apiUrl.replace('/api', '');

  // State Signals
  products = signal<Product[]>([]);
  isBottleManagementEnabled = this.tenantService.isBottleManagementEnabled;
  isPaymentVerificationEnabled = this.tenantService.isPaymentVerificationEnabled;
  categories = signal<Category[]>([]);
  customers = signal<Customer[]>([]);
  cart = signal<CartItem[]>([]);

  searchTerm = signal<string>('');
  selectedCategoryId = signal<string>('ALL');
  productQuantityInputs = signal<Record<string, string>>({});

  // Pagination Signals
  currentPage = signal<number>(0);
  pageSize = signal<number>(15);
  totalCount = signal<number>(0);

  selectedCustomerId = signal<string | null>(null);
  manualCustomerName = signal<string>('');

  paymentMethod = signal<string>('Cash');
  availableBanks = [
    { code: 'CBE', name: 'CBE' },
    { code: 'Awash Bank', name: 'Awash' },
    { code: 'Bank of Abyssinia', name: 'Abyssinia' },
    { code: 'Dashen Bank', name: 'Dashen' },
    { code: 'Cooperative Bank of Oromia', name: 'Coop' },
    { code: 'Hibret Bank', name: 'Hibret' },
    { code: 'Other Bank', name: 'Other' }
  ];
  selectedBank = signal<string>('CBE');
  amountReceived = signal<number>(0);
  discountAmount = signal<number>(0);
  readonly vatTaxRatePercent = 15;
  taxRatePercent = signal<number>(0);
  baseTaxRatePercent = signal<number>(0);
  additionalBottleDeposit = signal<number>(0);
  saleNotes = signal<string>('');
  showNotes = signal<boolean>(false);

  isLoadingProducts = signal<boolean>(false);
  isSubmitting = signal<boolean>(false);
  checkoutState = signal<PosCheckoutState>('idle');
  activeVerificationId = signal<string | null>(null);
  
  // Mobile UI toggle state
  isMobileCheckoutView = signal<boolean>(false);

  // Live terminal clock — a small, honest nod to real point-of-sale hardware
  currentTime = signal<Date>(new Date());
  private clockHandle = setInterval(() => this.currentTime.set(new Date()), 1000);

  readonly isDraftLoaded = signal<boolean>(false);
  private saveDraftTimeout: any = null;

  constructor() {
    effect(() => {
      // Guard: establish reactive signal dependency so effect re-evaluates when draft is restored
      if (!this.isDraftLoaded()) return;

      const cart = this.cart();
      const customerId = this.selectedCustomerId();
      const manualName = this.manualCustomerName();
      const paymentMethod = this.paymentMethod();
      const amountReceived = this.amountReceived();
      const discount = this.discountAmount();
      const taxRate = this.taxRatePercent();
      const baseTaxRate = this.baseTaxRatePercent();
      const addDeposit = this.additionalBottleDeposit();
      const notes = this.saleNotes();
      const showNotes = this.showNotes();

      if (this.saveDraftTimeout) {
        clearTimeout(this.saveDraftTimeout);
      }

      if (cart.length > 0 || customerId || manualName || notes) {
        this.saveDraftTimeout = setTimeout(() => {
          setDraft('posDraft', {
            cart,
            selectedCustomerId: customerId,
            manualCustomerName: manualName,
            paymentMethod,
            amountReceived,
            discountAmount: discount,
            taxRatePercent: taxRate,
            baseTaxRatePercent: baseTaxRate,
            additionalBottleDeposit: addDeposit,
            saleNotes: notes,
            showNotes,
            savedAt: Date.now()
          });
        }, 150);
      } else {
        removeDraft('posDraft');
      }
    });
  }

  // Computed Properties
  readonly filteredProducts = computed(() => this.products());

  readonly paginatedProducts = computed(() => this.products());

  readonly totalPages = computed(() =>
    Math.ceil(this.totalCount() / this.pageSize()) || 1
  );

  readonly cartItemCount = computed(() =>
    this.cart().reduce((sum, item) => sum + item.quantity, 0)
  );

  // Lets the product grid show "already in cart" quantity badges (aggregated across variants)
  readonly cartQuantities = computed(() => {
    const map = new Map<string, number>();
    for (const item of this.cart()) {
      map.set(item.product.id, (map.get(item.product.id) || 0) + item.quantity);
    }
    return map;
  });

  readonly cartSubtotal = computed(() =>
    this.cart().reduce((sum, item) => sum + this.getLineUnitPrice(item) * item.quantity, 0)
  );

  readonly totalBottleDeposit = computed(() =>
    this.isBottleManagementEnabled()
      ? this.cart().reduce((sum, item) => sum + (item.isBottleExchange ? 0 : (item.quantity * item.bottleDepositAmount)), 0)
      : 0
  );

  readonly itemDiscountsTotal = computed(() =>
    this.cart().reduce((sum, item) => sum + item.discountAmount, 0)
  );

  readonly totalDiscount = computed(() =>
    this.itemDiscountsTotal() + Math.max(0, this.discountAmount())
  );

  readonly taxableAmount = computed(() =>
    Math.max(0, this.cartSubtotal() - this.totalDiscount())
  );

  readonly isTax15Active = computed(() =>
    Number(this.taxRatePercent()) === this.vatTaxRatePercent
  );

  readonly calculatedTax = computed(() => {
    const rate = Math.max(0, this.taxRatePercent()) / 100;
    return this.taxableAmount() * rate;
  });

  readonly grandTotal = computed(() =>
    Math.max(0, this.cartSubtotal() - this.totalDiscount() + this.calculatedTax()) +
    this.totalBottleDeposit() +
    (this.isBottleManagementEnabled() ? Math.max(0, Number(this.additionalBottleDeposit()) || 0) : 0)
  );

  readonly changeAmount = computed(() => {
    if (this.paymentMethod() !== 'Cash') return 0;
    return Math.max(0, this.amountReceived() - this.grandTotal());
  });

  readonly selectedCustomer = computed(() =>
    this.customers().find((c) => c.id === this.selectedCustomerId()) ?? null
  );

  ngOnInit(): void {
    this.loadProducts();
    this.loadCategories();
    this.loadCustomers();
    this.loadPaymentVerificationSetting();
    this.restoreDraft();
  }

  private async restoreDraft(): Promise<void> {
    try {
      const draft = await getDraft<PosDraft>('posDraft');
      if (draft) {
        if (Array.isArray(draft.cart) && draft.cart.length > 0) {
          this.cart.set(draft.cart);
          this.reconcileCartDeposits(this.products());
          this.refreshMissingCartProductsFromServer();
        }
        if (draft.selectedCustomerId !== undefined) this.selectedCustomerId.set(draft.selectedCustomerId);
        if (draft.manualCustomerName !== undefined) this.manualCustomerName.set(draft.manualCustomerName);
        if (draft.paymentMethod !== undefined) this.paymentMethod.set(draft.paymentMethod);
        if (draft.amountReceived !== undefined) this.amountReceived.set(draft.amountReceived);
        if (draft.discountAmount !== undefined) this.discountAmount.set(draft.discountAmount);
        if (draft.taxRatePercent !== undefined) this.taxRatePercent.set(draft.taxRatePercent);
        if (draft.baseTaxRatePercent !== undefined) {
          this.baseTaxRatePercent.set(draft.baseTaxRatePercent);
        } else if (draft.taxRatePercent !== undefined && Number(draft.taxRatePercent) !== this.vatTaxRatePercent) {
          this.baseTaxRatePercent.set(Number(draft.taxRatePercent));
        }
        if (draft.additionalBottleDeposit !== undefined) this.additionalBottleDeposit.set(draft.additionalBottleDeposit);
        if (draft.saleNotes !== undefined) this.saleNotes.set(draft.saleNotes);
        if (draft.showNotes !== undefined) this.showNotes.set(draft.showNotes);
      }
    } catch (e) {
      console.error('Failed to restore POS draft from IndexedDB', e);
    } finally {
      this.isDraftLoaded.set(true);
    }
  }

  loadPaymentVerificationSetting(): void {
    this.tenantService.getPosPaymentVerification().subscribe({
      next: (setting) => {
        if (setting && typeof setting.enabled === 'boolean') {
          this.tenantService.isPaymentVerificationEnabled.set(setting.enabled);
        }
      },
      error: (err) => {
        console.warn('Could not fetch POS payment verification setting, using cached state', err);
      }
    });
  }

  ngOnDestroy(): void {
    clearInterval(this.clockHandle);
    if (this.saveDraftTimeout) {
      clearTimeout(this.saveDraftTimeout);
      this.saveDraftTimeout = null;
    }
  }

  loadProducts(): void {
    this.isLoadingProducts.set(true);
    const pageIndex = this.currentPage() + 1;
    const size = this.pageSize();
    const search = this.searchTerm().trim() || undefined;
    const catId = this.selectedCategoryId() === 'ALL' ? undefined : this.selectedCategoryId();

    this.productService.getAll(pageIndex, size, search, catId).subscribe({
      next: (res: any) => {
        const items: Product[] = Array.isArray(res) ? res : (res.items || []);
        this.products.set(items);
        this.totalCount.set(Array.isArray(res) ? res.length : (res.totalCount || 0));
        this.reconcileCartDeposits(items);
        this.isLoadingProducts.set(false);
      },
      error: () => {
        this.snackBar.open('Failed to load products.', 'Close', { duration: 3000 });
        this.isLoadingProducts.set(false);
      }
    });
  }

  onPageChange(event: PageEvent): void {
    this.currentPage.set(event.pageIndex);
    this.pageSize.set(event.pageSize);
    this.loadProducts();
  }

  onSearchChange(term: string): void {
    this.searchTerm.set(term);
    this.currentPage.set(0);
    this.loadProducts();
  }

  onBarcodeScanned(barcode: string): void {
    const trimmed = barcode?.trim();
    if (!trimmed) return;

    this.productService.getByBarcode(trimmed).subscribe({
      next: (product: Product) => {
        if (!product.isActive) {
          this.snackBar.open(
            this.translocoService.translate('pos.productInactive'),
            this.translocoService.translate('pos.close'),
            { duration: 3000 }
          );
          return;
        }
        if (product.matchedVariant) {
          if (!product.matchedVariant.isActive) {
            this.snackBar.open(
              `Variant "${product.matchedVariant.name}" is inactive and cannot be sold.`,
              this.translocoService.translate('pos.close'),
              { duration: 3000 }
            );
            return;
          }
          this.addVariantToCart(product, product.matchedVariant);
        } else {
          this.addToCart(product);
        }
      },
      error: (err) => {
        if (err.status === 404) {
          this.snackBar.open(
            this.translocoService.translate('pos.barcodeNotFound', { barcode: trimmed }),
            this.translocoService.translate('pos.close'),
            { duration: 3000 }
          );
        } else {
          this.snackBar.open(
            this.translocoService.translate('pos.barcodeError'),
            this.translocoService.translate('pos.close'),
            { duration: 3000 }
          );
        }
      }
    });
  }

  openCameraScanner(): void {
    const dialogRef = this.dialog.open(BarcodeScannerDialog, {
      width: '100%',
      maxWidth: '500px'
    });

    dialogRef.afterClosed().subscribe((barcode: string | undefined) => {
      if (barcode) {
        this.snackBar.open(
          this.translocoService.translate('pos.barcodeDetected'),
          this.translocoService.translate('pos.close'),
          { duration: 1500 }
        );
        this.onBarcodeScanned(barcode);
      }
    });
  }

  getCategoryName(categoryId?: string): string {
    if (!categoryId) return '';
    const cat = this.categories().find((c) => c.id === categoryId);
    return cat ? cat.name : '';
  }

  getRangeStart(): number {
    if (this.totalCount() === 0) return 0;
    return this.currentPage() * this.pageSize() + 1;
  }

  getRangeEnd(): number {
    return Math.min((this.currentPage() + 1) * this.pageSize(), this.totalCount());
  }

  onPageSizeChange(newSize: number): void {
    if (newSize === this.pageSize()) return;
    this.pageSize.set(newSize);
    this.currentPage.set(0);
    this.loadProducts();
  }

  goToPage(pageIndex: number): void {
    if (pageIndex < 0 || pageIndex >= this.totalPages()) return;
    this.currentPage.set(pageIndex);
    this.loadProducts();
  }

  onSearchOrBarcodeEnter(value: string): void {
    const trimmed = value?.trim();
    if (!trimmed) return;
    if (/^\d{4,18}$/.test(trimmed)) {
      this.onBarcodeScanned(trimmed);
    }
  }

  onCategorySelect(catId: string): void {
    this.selectedCategoryId.set(catId);
    this.currentPage.set(0);
    this.loadProducts();
  }

  loadCategories(): void {
    this.categoryService.getAll().subscribe({
      next: (res) => this.categories.set(res || []),
      error: () => console.error('Failed to load categories')
    });
  }

  loadCustomers(): void {
    this.customerService.getAll().subscribe({
      next: (res) => this.customers.set(res || []),
      error: () => console.error('Failed to load customers')
    });
  }

  // Deterministic accent color per category, so the same category always
  // reads the same hue across sessions without needing a color field in the model.
  categoryColor(id: string): string {
    let hash = 0;
    for (let i = 0; i < id.length; i++) {
      hash = id.charCodeAt(i) + ((hash << 5) - hash);
    }
    const hue = Math.abs(hash) % 360;
    return `hsl(${hue}, 46%, 45%)`;
  }

  isElectronicPayment(method: string): boolean {
    if (!method) return false;
    const m = method.trim().toLowerCase();
    return m === 'mobile banking' || m === 'telebirr' || m === 'card' || m.includes('bank') || m.includes('transfer');
  }

  private resetVerificationState(): void {
    this.activeVerificationId.set(null);
    if (this.checkoutState() !== 'idle' && this.checkoutState() !== 'verifyingPayment') {
      this.checkoutState.set('idle');
    }
  }

  getLineUnitPrice(item: CartItem): number {
    return item.variant ? item.variant.price : item.product.price;
  }

  getLineAvailableStock(item: CartItem): number {
    return item.variant ? item.variant.stockQuantity : item.product.quantityInStock;
  }

  getCardPriceLabel(product: Product): string {
    if (product.hasVariants && product.minVariantPrice != null && product.maxVariantPrice != null && product.minVariantPrice !== product.maxVariantPrice) {
      return `${product.minVariantPrice.toFixed(2)} - ${product.maxVariantPrice.toFixed(2)}`;
    }
    const price = product.hasVariants && product.minVariantPrice != null ? product.minVariantPrice : product.price;
    return (price ?? 0).toFixed(2);
  }

  getQuantityInput(productId: string): string {
    return this.productQuantityInputs()[productId] ?? '1';
  }

  onQuantityInputChange(productId: string, event: Event): void {
    const input = event.target as HTMLInputElement | null;
    const rawValue = input ? input.value : '';
    this.productQuantityInputs.update((current) => ({
      ...current,
      [productId]: rawValue,
    }));
  }

  private parsePositiveIntegerQuantity(raw: string): number | null {
    const trimmed = (raw ?? '').trim();
    if (!/^\d+$/.test(trimmed)) return null;
    const parsed = Number(trimmed);
    if (!Number.isSafeInteger(parsed) || parsed < 1) return null;
    return parsed;
  }

  private resetQuantityInput(productId: string): void {
    if (!(productId in this.productQuantityInputs())) return;
    this.productQuantityInputs.update((current) => {
      const next = { ...current };
      delete next[productId];
      return next;
    });
  }

  private formatStockError(label: string, requestedQty: number, availableStock: number, inCartQty: number): string {
    if (inCartQty > 0) {
      const remaining = Math.max(0, availableStock - inCartQty);
      if (remaining > 0) {
        return `Cannot add ${requestedQty}. Only ${remaining} more available for "${label}" (${availableStock} in stock, ${inCartQty} in cart).`;
      }
      return `Cannot add more. Available stock for "${label}" is ${availableStock} (${inCartQty} in cart).`;
    }
    return `Cannot add ${requestedQty}. Available stock for "${label}" is ${availableStock}.`;
  }

  getMaxInputQuantity(product: Product): number | null {
    if (product.hasVariants) return null;
    const remaining = product.quantityInStock - (this.cartQuantities().get(product.id) ?? 0);
    return remaining > 0 ? remaining : null;
  }

  getQuantityValidationError(product: Product): string | null {
    const qty = this.parsePositiveIntegerQuantity(this.getQuantityInput(product.id));
    if (qty === null) {
      return 'Please enter a valid positive whole number quantity.';
    }
    if (product.hasVariants) {
      return null;
    }
    if (product.quantityInStock <= 0) {
      return `"${product.name}" is out of stock!`;
    }
    const existingQty = this.cartQuantities().get(product.id) ?? 0;
    if (existingQty + qty > product.quantityInStock) {
      return this.formatStockError(product.name, qty, product.quantityInStock, existingQty);
    }
    return null;
  }

  isQuantityInputInvalid(product: Product): boolean {
    return product.quantityInStock > 0 && this.getQuantityValidationError(product) !== null;
  }

  addFromCard(product: Product): void {
    if (!product.hasVariants && product.quantityInStock <= 0) {
      this.snackBar.open(`"${product.name}" is out of stock!`, 'Close', { duration: 2500 });
      return;
    }
    const qty = this.parsePositiveIntegerQuantity(this.getQuantityInput(product.id));
    if (qty === null) {
      this.snackBar.open('Please enter a valid positive whole number quantity.', 'Close', { duration: 2500 });
      return;
    }
    if (product.hasVariants) {
      this.openVariantSelector(product, qty, () => this.resetQuantityInput(product.id));
      return;
    }
    if (this.addToCart(product, qty)) {
      this.resetQuantityInput(product.id);
    }
  }

  addToCart(product: Product, quantity: number = 1): boolean {
    if (!Number.isSafeInteger(quantity) || quantity < 1) {
      this.snackBar.open('Please enter a valid positive whole number quantity.', 'Close', { duration: 2500 });
      return false;
    }

    if (product.hasVariants) {
      this.openVariantSelector(product, quantity);
      return false;
    }

    if (product.quantityInStock <= 0) {
      this.snackBar.open(`"${product.name}" is out of stock!`, 'Close', { duration: 2500 });
      return false;
    }

    return this.addLineToCart(product, null, quantity);
  }

  private openVariantSelector(product: Product, quantity: number = 1, onAdded?: () => void): void {
    const loadAndOpen = (variants: ProductVariant[]) => {
      if (!variants || variants.length === 0) {
        this.snackBar.open(`"${product.name}" has no available variants.`, 'Close', { duration: 2500 });
        return;
      }

      const byVariant: Record<string, number> = {};
      for (const item of this.cart()) {
        if (item.variant?.id) {
          byVariant[item.variant.id] = (byVariant[item.variant.id] || 0) + item.quantity;
        }
      }

      const ref = this.dialog.open(PosVariantSelectorDialogComponent, {
        width: '520px',
        maxWidth: '95vw',
        data: { product, variants, cartQuantitiesByVariant: byVariant },
      });

      ref.afterClosed().subscribe((selected?: ProductVariant) => {
        if (selected && this.addVariantToCart(product, selected, quantity)) {
          onAdded?.();
        }
      });
    };

    if (product.variants && product.variants.length > 0) {
      loadAndOpen(product.variants);
    } else {
      this.productService.getProductVariants(product.id).subscribe({
        next: (variants) => loadAndOpen(variants),
        error: () => this.snackBar.open('Failed to load variants.', 'Close', { duration: 2500 }),
      });
    }
  }

  addVariantToCart(product: Product, variant: ProductVariant, quantity: number = 1): boolean {
    if (!Number.isSafeInteger(quantity) || quantity < 1) {
      this.snackBar.open('Please enter a valid positive whole number quantity.', 'Close', { duration: 2500 });
      return false;
    }
    if (!variant.isActive) {
      this.snackBar.open(`"${product.name} - ${variant.name}" is inactive!`, 'Close', { duration: 2500 });
      return false;
    }
    if (variant.stockQuantity <= 0) {
      this.snackBar.open(`"${product.name} - ${variant.name}" is out of stock!`, 'Close', { duration: 2500 });
      return false;
    }
    return this.addLineToCart(product, variant, quantity);
  }

  private addLineToCart(product: Product, variant: ProductVariant | null, quantity: number = 1): boolean {
    if (!Number.isSafeInteger(quantity) || quantity < 1) {
      this.snackBar.open('Please enter a valid positive whole number quantity.', 'Close', { duration: 2500 });
      return false;
    }

    const currentCart = this.cart();
    const availableStock = variant ? variant.stockQuantity : product.quantityInStock;
    const label = variant ? `${product.name} (${variant.name})` : product.name;

    const existingIndex = currentCart.findIndex(
      (i) => i.product.id === product.id && (i.variant?.id ?? null) === (variant?.id ?? null)
    );

    if (existingIndex > -1) {
      const item = currentCart[existingIndex];
      if (item.quantity + quantity > availableStock) {
        this.snackBar.open(
          this.formatStockError(label, quantity, availableStock, item.quantity),
          'Close',
          { duration: 2500 }
        );
        return false;
      }
      const updatedCart = [...currentCart];
      const latestDeposit = product.isReturnable ? product.bottleDepositAmount || 0 : 0;
      updatedCart[existingIndex] = {
        ...item,
        product: {
          ...item.product,
          isReturnable: product.isReturnable,
          bottleTypeId: product.bottleTypeId,
          bottleDepositAmount: latestDeposit,
        },
        bottleDepositAmount: latestDeposit,
        quantity: item.quantity + quantity,
      };
      this.cart.set(updatedCart);
    } else {
      if (quantity > availableStock) {
        this.snackBar.open(
          this.formatStockError(label, quantity, availableStock, 0),
          'Close',
          { duration: 2500 }
        );
        return false;
      }
      this.cart.set([
        ...currentCart,
        {
          product,
          variant,
          quantity,
          discountAmount: 0,
          isBottleExchange: true,
          bottleDepositAmount: product.isReturnable ? product.bottleDepositAmount || 0 : 0,
        },
      ]);
    }
    this.resetVerificationState();
    return true;
  }

  private reconcileCartDeposits(latestProducts: Product[]): void {
    const currentCart = this.cart();
    if (currentCart.length === 0 || latestProducts.length === 0) return;

    const byId = new Map<string, Product>(latestProducts.map((p) => [p.id, p]));
    let changed = false;

    const updatedCart = currentCart.map((item) => {
      const fresh = byId.get(item.product.id);
      if (!fresh) return item;

      const freshIsReturnable = !!fresh.isReturnable;
      const freshBottleTypeId = fresh.bottleTypeId ?? null;
      const freshDeposit = freshIsReturnable ? (fresh.bottleDepositAmount ?? 0) : 0;

      const itemChanged =
        item.bottleDepositAmount !== freshDeposit
        || (item.product.bottleDepositAmount ?? 0) !== freshDeposit
        || !!item.product.isReturnable !== freshIsReturnable
        || (item.product.bottleTypeId ?? null) !== freshBottleTypeId;

      if (!itemChanged) return item;

      changed = true;
      return {
        ...item,
        product: {
          ...item.product,
          isReturnable: freshIsReturnable,
          bottleTypeId: freshBottleTypeId,
          bottleDepositAmount: freshDeposit,
        },
        bottleDepositAmount: freshDeposit,
      };
    });

    if (changed) {
      this.cart.set(updatedCart);
      this.resetVerificationState();
    }
  }

  private refreshMissingCartProductsFromServer(): void {
    const loadedIds = new Set(this.products().map((p) => p.id));
    const missingReturnableIds = Array.from(
      new Set(
        this.cart()
          .filter((item) => item.product.isReturnable && !loadedIds.has(item.product.id))
          .map((item) => item.product.id)
      )
    );

    for (const productId of missingReturnableIds) {
      this.productService.getById(productId).subscribe({
        next: (fresh) => {
          if (fresh) {
            this.reconcileCartDeposits([fresh]);
          }
        },
        error: () => {
          // Keep existing draft item; backend still enforces authoritative deposit on checkout
        },
      });
    }
  }

  toggleBottleExchange(index: number): void {
    if (!this.isBottleManagementEnabled()) return;
    const currentCart = [...this.cart()];
    if (index < 0 || index >= currentCart.length) return;
    currentCart[index].isBottleExchange = !currentCart[index].isBottleExchange;
    this.cart.set(currentCart);
    this.resetVerificationState();
  }

  setBottleExchange(index: number, value: boolean): void {
    if (!this.isBottleManagementEnabled()) return;
    const currentCart = [...this.cart()];
    if (index < 0 || index >= currentCart.length) return;
    currentCart[index].isBottleExchange = value;
    this.cart.set(currentCart);
    this.resetVerificationState();
  }

  decrementFromCard(product: Product): void {
    const currentCart = this.cart();
    let targetIndex = -1;
    for (let i = currentCart.length - 1; i >= 0; i--) {
      if (currentCart[i].product.id === product.id) {
        targetIndex = i;
        break;
      }
    }
    if (targetIndex === -1) return;
    this.updateQuantity(targetIndex, currentCart[targetIndex].quantity - 1);
  }

  updateQuantity(index: number, newQty: number): void {
    const currentCart = [...this.cart()];
    if (index < 0 || index >= currentCart.length) return;
    if (!Number.isInteger(newQty)) return;

    const item = currentCart[index];
    if (newQty <= 0) {
      this.removeItem(index);
      return;
    }

    const availableStock = this.getLineAvailableStock(item);
    if (newQty > availableStock) {
      this.snackBar.open(
        `Quantity cannot exceed available stock (${availableStock}).`,
        'Close',
        { duration: 2500 }
      );
      return;
    }

    currentCart[index] = { ...item, quantity: newQty };
    this.cart.set(currentCart);
    this.resetVerificationState();
  }

  removeItem(index: number): void {
    const currentCart = [...this.cart()];
    currentCart.splice(index, 1);
    this.cart.set(currentCart);
    if (this.cart().length === 0) {
      this.isMobileCheckoutView.set(false);
    }
    this.resetVerificationState();
  }

  clearCart(): void {
    if (this.saveDraftTimeout) {
      clearTimeout(this.saveDraftTimeout);
      this.saveDraftTimeout = null;
    }
    this.cart.set([]);
    this.productQuantityInputs.set({});
    this.discountAmount.set(0);
    this.taxRatePercent.set(0);
    this.baseTaxRatePercent.set(0);
    this.additionalBottleDeposit.set(0);
    this.amountReceived.set(0);
    this.manualCustomerName.set('');
    this.selectedCustomerId.set(null);
    this.saleNotes.set('');
    this.showNotes.set(false);
    this.isMobileCheckoutView.set(false);
    this.resetVerificationState();
    removeDraft('posDraft');
  }

  clearCustomer(): void {
    this.selectedCustomerId.set(null);
    this.manualCustomerName.set('');
    this.resetVerificationState();
  }

  openAddCustomerDialog(): void {
    const dialogRef = this.dialog.open(CustomerDialogComponent, {
      width: '500px',
      data: {},
    });

    dialogRef.afterClosed().subscribe((result) => {
      if (result && typeof result === 'object' && result.id) {
        this.loadCustomers();
        this.selectedCustomerId.set(result.id);
        this.snackBar.open(`Customer "${result.name}" added and selected.`, 'Close', { duration: 3000 });
        this.resetVerificationState();
      } else if (result) {
        this.loadCustomers();
      }
    });
  }

  onTaxRateChange(value: number | string | null): void {
    const parsed = value === null || value === undefined || value === '' ? 0 : Number(value);
    const clamped = Number.isFinite(parsed) ? Math.min(100, Math.max(0, parsed)) : 0;
    this.taxRatePercent.set(clamped);
    this.baseTaxRatePercent.set(clamped);
    this.amountReceived.set(parseFloat(this.grandTotal().toFixed(2)));
    this.resetVerificationState();
  }

  toggleVatTax(): void {
    if (this.isTax15Active()) {
      const previous = this.baseTaxRatePercent();
      const restored = previous === this.vatTaxRatePercent ? 0 : previous;
      this.taxRatePercent.set(restored);
      this.baseTaxRatePercent.set(restored);
    } else {
      this.taxRatePercent.set(this.vatTaxRatePercent);
    }
    this.amountReceived.set(parseFloat(this.grandTotal().toFixed(2)));
    this.resetVerificationState();
  }

  setPaymentMethod(method: string): void {
    this.paymentMethod.set(method);
    // Always sync amount received to grand total for non-manual payment modes
    this.amountReceived.set(parseFloat(this.grandTotal().toFixed(2)));
    this.resetVerificationState();
  }

  completeSale(): void {
    // Prevent duplicate checkout actions
    if (this.isSubmitting() || this.checkoutState() === 'verifyingPayment' || this.checkoutState() === 'confirmingSale') {
      return;
    }

    if (this.cart().length === 0) {
      this.snackBar.open('Cannot complete sale with an empty shopping cart.', 'Close', { duration: 3000 });
      return;
    }

    const hasPendingDeposits = this.isBottleManagementEnabled() && this.cart().some(item => item.product.isReturnable && !item.isBottleExchange);
    if (hasPendingDeposits && !this.selectedCustomerId()) {
      this.snackBar.open('A registered customer must be selected to track bottle deposits.', 'Close', { duration: 4500 });
      return;
    }

    let customerName = this.manualCustomerName().trim();
    if (this.selectedCustomerId()) {
      const found = this.customers().find((c) => c.id === this.selectedCustomerId());
      if (found) customerName = found.name;
    }

    const grandTotalVal = parseFloat(this.grandTotal().toFixed(2));

    const payload: CreateSaleRequest = {
      customerId: this.selectedCustomerId() || undefined,
      customerName: customerName || undefined,
      paymentMethod: this.paymentMethod(),
      bankName: this.paymentMethod() === 'Mobile Banking' ? this.selectedBank() : (this.paymentMethod() === 'Telebirr' ? 'Telebirr' : undefined),
      amountReceived: grandTotalVal,
      discountAmount: this.discountAmount(),
      taxAmount: parseFloat(this.calculatedTax().toFixed(2)),
      additionalBottleDeposit: this.isBottleManagementEnabled() ? Math.max(0, Number(this.additionalBottleDeposit()) || 0) : 0,
      notes: this.saleNotes().trim() || undefined,
      items: this.cart().map((item) => ({
        productId: item.product.id,
        productVariantId: item.variant?.id ?? null,
        quantity: item.quantity,
        unitPrice: this.getLineUnitPrice(item),
        discountAmount: item.discountAmount,
        isBottleExchange: item.isBottleExchange,
        bottleDepositAmount: item.bottleDepositAmount
      }))
    };

    // If electronic payment method AND POS payment verification is enabled, open verification modal before confirmation modal
    if (this.isPaymentVerificationEnabled() && this.isElectronicPayment(this.paymentMethod())) {
      this.openPaymentVerificationModal(payload, customerName);
    } else {
      this.openConfirmSaleModal(payload, customerName);
    }
  }

  private openPaymentVerificationModal(payload: CreateSaleRequest, customerName: string): void {
    this.checkoutState.set('verifyingPayment');

    const dialogRef = this.dialog.open(PosPaymentVerificationDialogComponent, {
      width: '560px',
      maxWidth: '95vw',
      maxHeight: '90vh',
      panelClass: 'payment-verification-dialog-panel',
      disableClose: true,
      autoFocus: false,
      data: {
        totalAmount: parseFloat(this.grandTotal().toFixed(2)),
        customerName: customerName || undefined,
        paymentMethod: this.paymentMethod(),
        cartPayload: payload,
        saleReference: 'POS Checkout'
      }
    });

    dialogRef.afterClosed().subscribe((result?: PosPaymentVerificationDialogResult) => {
      if (result?.action === 'verified') {
        this.checkoutState.set('paymentVerified');
        this.activeVerificationId.set(result.verification.verificationId);
        // Seamlessly open confirm sale modal after successful verification
        this.openConfirmSaleModal(payload, customerName);
      } else if (result?.action === 'skipped') {
        this.checkoutState.set('verificationSkipped');
        this.activeVerificationId.set(null);
        this.snackBar.open(
          'Payment verification skipped. Continue to confirm this sale?',
          'OK',
          { duration: 3500 }
        );
        // Seamlessly open confirm sale modal after skip
        this.openConfirmSaleModal(payload, customerName);
      } else {
        // Cancelled: preserve cart and customer, reset to idle
        this.checkoutState.set('idle');
      }
    });
  }

  private openConfirmSaleModal(payload: CreateSaleRequest, customerName: string): void {
    this.checkoutState.set('confirmingSale');

    const totalFormatted = `${this.grandTotal().toFixed(2)} ETB`;
    const itemCount = this.cartItemCount();
    const itemText = this.translocoService.translate(itemCount === 1 ? 'posDialog.item' : 'posDialog.items', { count: itemCount });
    const customerInfo = customerName ? this.translocoService.translate('posDialog.forCustomer', { name: customerName }) : '';

    let paymentMethodKey = 'pos.cash';
    if (this.paymentMethod() === 'Card') paymentMethodKey = 'pos.card';
    else if (this.paymentMethod() === 'Mobile Banking') paymentMethodKey = 'pos.mobileBanking';
    else if (this.paymentMethod() === 'Telebirr') paymentMethodKey = 'pos.telebirr';
    let translatedPaymentMethod = this.translocoService.translate(paymentMethodKey);
    if (this.paymentMethod() === 'Mobile Banking' && this.selectedBank()) {
      translatedPaymentMethod += ` (${this.selectedBank()})`;
    }

    this.confirmDialog.confirm({
      title: this.translocoService.translate('posDialog.title'),
      message: this.translocoService.translate('posDialog.message', { itemText, customerInfo, totalFormatted, paymentMethod: translatedPaymentMethod }),
      type: 'info',
      confirmText: this.translocoService.translate('posDialog.submit'),
      cancelText: this.translocoService.translate('posDialog.cancel'),
      icon: 'point_of_sale'
    }).subscribe((confirmed) => {
      if (!confirmed) {
        if (this.checkoutState() === 'confirmingSale') {
          this.checkoutState.set('idle');
        }
        return;
      }

      this.isSubmitting.set(true);

      // Attach verification result or skipped indicator to payload
      if (this.activeVerificationId()) {
        payload.paymentVerificationId = this.activeVerificationId();
        payload.verificationSkipped = false;
      } else if (this.checkoutState() === 'verificationSkipped') {
        payload.paymentVerificationId = undefined;
        payload.verificationSkipped = true;
      } else {
        payload.paymentVerificationId = undefined;
        payload.verificationSkipped = false;
      }

      this.saleService.createSale(payload).subscribe({
        next: (completedSale: Sale) => {
          this.isSubmitting.set(false);
          this.checkoutState.set('saleCompleted');

          this.snackBar.open(`Sale #${completedSale.saleNumber} completed successfully!`, 'Success', {
            duration: 3500,
            panelClass: ['snackbar-success']
          });

          // Open Receipt Modal
          this.dialog.open(SaleDetailsDialogComponent, {
            data: { sale: completedSale },
            width: '680px',
            panelClass: 'pos-receipt-modal'
          });

          // Reset cart & refresh product inventory stock levels
          this.clearCart();
          this.loadProducts();
          if (this.isBottleManagementEnabled()) {
            this.bottleInventoryStore.loadInventory();
            this.bottleDashboardStore.loadDashboardStats();
            this.bottleTransactionsStore.loadTransactions();
            this.customerBottlesStore.loadBalances();
          }
          this.isMobileCheckoutView.set(false);
          this.checkoutState.set('idle');
        },
        error: (err) => {
          this.isSubmitting.set(false);
          this.checkoutState.set('idle');
          const msg = err?.error?.detail || err?.message || 'Failed to complete sale transaction.';
          this.snackBar.open(msg, 'Close', { duration: 4500 });
        }
      });
    });
  }
}


