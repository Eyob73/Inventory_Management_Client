import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { TranslocoDirective } from '@jsverse/transloco';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { MatIconModule } from '@angular/material/icon';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Product, ProductVariant } from '../../../models/products.model';
import { ProductStockBatchesSummary } from '../../../models/inventory.model';
import { ProductService } from '../../../services/product';
import { InventoryApiService } from '../../../services/inventory';
import { CategoryService } from '../../../services/category';
import { SupplierService } from '../../../services/supplier';
import { AuthStore } from '../../../store/auth.store';
import { PermissionStore } from '../../../store/permission.store';
import { PERMISSIONS } from '../../../constants/permissions';
import { canEditProduct, canViewProductCost } from '../../../utils/product-permissions';
import { ConfirmDialogService } from '../../../ui/confirm-dialog/confirm-dialog.service';
import { ProductDetails } from '../product-details/product-details';

@Component({
  selector: 'app-product-details-page',
  standalone: true,
  imports: [CommonModule, RouterLink, MatIconModule, ProductDetails,
    TranslocoDirective],
  templateUrl: './product-details-page.html',
  styleUrl: './product-details-page.scss',
})
export class ProductDetailsPage implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private productService = inject(ProductService);
  private inventoryApi = inject(InventoryApiService);
  private categoryService = inject(CategoryService);
  private supplierService = inject(SupplierService);
  private authStore = inject(AuthStore);
  private permissionStore = inject(PermissionStore);
  private snackBar = inject(MatSnackBar);
  private confirmDialog = inject(ConfirmDialogService);

  readonly product = signal<Product | null>(null);
  readonly batchSummary = signal<ProductStockBatchesSummary | null>(null);
  readonly includeDepletedBatches = signal(false);
  readonly categoryName = signal<string | null>(null);
  readonly supplierName = signal<string | null>(null);
  readonly isLoading = signal(true);
  readonly error = signal<string | null>(null);

  readonly canEdit = computed(() =>
    this.permissionStore.isLoaded()
      ? this.permissionStore.can(PERMISSIONS.PRODUCTS.EDIT)
      : canEditProduct(this.authStore.userRole())
  );
  readonly showCost = computed(() =>
    this.permissionStore.isLoaded()
      ? this.permissionStore.can(PERMISSIONS.PRODUCTS.MANAGE_PRICING)
      : canViewProductCost(this.authStore.userRole())
  );

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (!id) {
      this.error.set('No product ID provided.');
      this.isLoading.set(false);
      return;
    }
    this.load(id);
  }

  editProduct(): void {
    const id = this.product()?.id;
    if (!id || !this.canEdit()) return;
    this.router.navigate(['/products', id, 'edit']);
  }

  onToggleVariantStatus(variant: ProductVariant): void {
    if (!this.canEdit()) return;
    const nextState = !variant.isActive;
    this.productService.setVariantStatus(variant.id, nextState).subscribe({
      next: () => {
        this.snackBar.open(
          `Variant "${variant.name}" ${nextState ? 'activated' : 'deactivated'}.`,
          'Close',
          { duration: 3000 }
        );
        if (this.product()?.id) this.load(this.product()!.id);
      },
      error: (err) => {
        this.snackBar.open(err?.error || 'Failed to update variant status.', 'Close', { duration: 4000 });
      },
    });
  }

  onDeleteVariant(variant: ProductVariant): void {
    if (!this.canEdit()) return;
    const confirm$ = variant.hasTransactionHistory
      ? this.confirmDialog.confirmWarning(
          'Archive Variant',
          `Variant "${variant.name}" (${variant.sku}) has sales, purchase, or inventory history. Removing it will archive it so it cannot be used in new transactions while keeping all historical records intact.`,
          'Remove & Archive'
        )
      : this.confirmDialog.confirmDelete('Variant', `${variant.name} (${variant.sku})`);

    confirm$.subscribe((confirmed) => {
      if (!confirmed) return;
      this.productService.deleteVariant(variant.id).subscribe({
        next: (res) => {
          const defaultMsg = variant.hasTransactionHistory
            ? `Variant "${variant.name}" archived safely; historical transactions preserved.`
            : `Variant "${variant.name}" permanently deleted.`;
          this.snackBar.open(res?.message || defaultMsg, 'Close', { duration: 4000 });
          if (this.product()?.id) this.load(this.product()!.id);
        },
        error: (err) => {
          this.snackBar.open(err?.error || 'Failed to remove variant.', 'Close', { duration: 5000 });
        },
      });
    });
  }

  onToggleDepletedBatches(includeDepleted: boolean): void {
    this.includeDepletedBatches.set(includeDepleted);
    const id = this.product()?.id;
    if (id && this.showCost()) {
      this.loadBatches(id);
    }
  }

  private loadBatches(id: string): void {
    this.inventoryApi.getProductBatches(id, null, this.includeDepletedBatches()).subscribe({
      next: (res) => this.batchSummary.set(res),
      error: () => this.batchSummary.set(null),
    });
  }

  private load(id: string): void {
    this.isLoading.set(true);
    this.error.set(null);

    forkJoin({
      product: this.productService.getById(id),
      categories: this.categoryService.getAll().pipe(catchError(() => of([]))),
      suppliers: this.supplierService.getAll().pipe(catchError(() => of([]))),
    }).subscribe({
      next: ({ product, categories, suppliers }) => {
        this.product.set(product);
        this.categoryName.set(categories.find((c) => c.id === product.categoryId)?.name ?? null);
        this.supplierName.set(
          product.supplierId
            ? (suppliers.find((s) => s.id === product.supplierId)?.name ?? null)
            : null
        );
        if (this.showCost()) {
          this.loadBatches(id);
        }
        this.isLoading.set(false);
      },
      error: (err) => {
        this.error.set(err?.error?.detail || err?.message || 'Failed to load product details.');
        this.isLoading.set(false);
      },
    });
  }
}
