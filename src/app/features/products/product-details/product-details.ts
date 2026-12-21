import { Component, input, output, computed, signal, linkedSignal, inject } from '@angular/core';
import { TranslocoDirective } from '@jsverse/transloco';
import { CommonModule, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatTooltipModule } from '@angular/material/tooltip';
import { Product, ProductVariant } from '../../../models/products.model';
import { ProductStockBatchesSummary } from '../../../models/inventory.model';
import { getStockStatus } from '../../../utils/product-permissions';
import { environment } from '../../../../environments/environment';
import { ImagePreviewDialogComponent } from '../../../ui/image-preview-dialog/image-preview-dialog.component';

@Component({
  selector: 'app-product-details',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    DatePipe,
    MatIconModule,
    MatDialogModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatTooltipModule,
    TranslocoDirective,
  ],
  templateUrl: './product-details.html',
  styleUrl: './product-details.scss',
})
export class ProductDetails {
  private dialog = inject(MatDialog);

  readonly product = input.required<Product>();
  readonly categoryName = input<string | null>(null);
  readonly supplierName = input<string | null>(null);
  readonly showCost = input(true);
  readonly canEdit = input(false);
  readonly batchSummary = input<ProductStockBatchesSummary | null>(null);
  readonly includeDepletedBatches = input(false);

  readonly toggleVariantStatus = output<ProductVariant>();
  readonly deleteVariant = output<ProductVariant>();
  readonly toggleDepletedBatches = output<boolean>();

  private readonly batchPageSize = 5;

  readonly variantSearch = signal('');
  readonly variantStatusFilter = signal<'all' | 'active' | 'inactive' | 'low'>('all');
  readonly visibleBatchCount = linkedSignal(() => {
    this.product().id;
    this.includeDepletedBatches();
    return this.batchPageSize;
  });
  readonly visibleBatches = computed(() =>
    (this.batchSummary()?.batches ?? []).slice(0, this.visibleBatchCount()),
  );
  readonly hasMoreBatches = computed(
    () => (this.batchSummary()?.batches.length ?? 0) > this.visibleBatches().length,
  );

  readonly stockStatus = computed(() => getStockStatus(this.product().quantityInStock ?? 0));
  readonly imageUrl = computed(() => {
    const url = this.product().imageUrl;
    const baseUrl = environment.apiUrl.replace('/api', '');
    return url ? (url.startsWith('http') ? url : `${baseUrl}${url}`) : null;
  });
  readonly minStock = computed(() => this.product().minimumStock ?? this.product().minimumStockLevel ?? null);
  readonly variantsList = computed(() => this.product().variants ?? []);

  readonly filteredVariants = computed(() => {
    const search = this.variantSearch().trim().toLowerCase();
    const status = this.variantStatusFilter();
    return this.variantsList().filter((v) => {
      if (status === 'active' && !v.isActive) return false;
      if (status === 'inactive' && v.isActive) return false;
      if (status === 'low' && !v.isLowStock && v.stockQuantity > 0) return false;

      if (!search) return true;
      return (
        v.name.toLowerCase().includes(search) ||
        v.sku.toLowerCase().includes(search) ||
        (v.barcode || '').toLowerCase().includes(search) ||
        (v.attributes || []).some((a) => `${a.attributeName} ${a.value}`.toLowerCase().includes(search))
      );
    });
  });

  resolveVariantImage(url?: string | null): string | null {
    if (!url) return null;
    if (url.startsWith('http') || url.startsWith('blob:') || url.startsWith('data:')) return url;
    const baseUrl = environment.apiUrl.replace('/api', '');
    return `${baseUrl}${url}`;
  }

  getVariantStockStatus(variant: ProductVariant): { label: string; class: string } {
    if (variant.stockQuantity <= 0) return { label: 'Out of stock', class: 'status--out' };
    const threshold = Math.max(variant.minimumStockLevel || 0, variant.reorderLevel || 0);
    if (variant.isLowStock || (threshold > 0 && variant.stockQuantity <= threshold) || (threshold === 0 && variant.stockQuantity <= 15)) {
      return { label: 'Low stock', class: 'status--low' };
    }
    return { label: 'In stock', class: 'status--in' };
  }

  showMoreBatches(): void {
    this.visibleBatchCount.update((count) => count + this.batchPageSize);
  }

  toggleFullscreen() {
    if (!this.imageUrl()) return;
    this.dialog.open(ImagePreviewDialogComponent, {
      data: { imageUrl: this.imageUrl(), altText: this.product().name },
      panelClass: 'fullscreen-image-dialog',
      backdropClass: 'fullscreen-image-backdrop',
      maxWidth: '100vw',
      maxHeight: '100vh',
      height: '100%',
      width: '100%',
    });
  }
}
