export interface InventoryTransaction {
  id: string;
  productId: string;
  productName: string;
  productVariantId?: string | null;
  variantName?: string | null;
  sku: string;
  type: string;
  quantity: number;
  previousQuantity: number;
  newQuantity: number;
  referenceId?: string | null;
  referenceType?: string | null;
  notes?: string | null;
  createdAt: string;
  createdBy?: string | null;
}

export interface InventoryTransactionFilter {
  productId?: string;
  productVariantId?: string;
  type?: string;
  dateRange?: string;
  startDate?: string;
  endDate?: string;
  searchTerm?: string;
  pageIndex?: number;
  pageSize?: number;
}

export interface PagedInventoryTransactions {
  items: InventoryTransaction[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
  hasPrevious: boolean;
  hasNext: boolean;
}

export interface CreateStockAdjustmentDto {
  productId: string;
  productVariantId?: string | null;
  quantity: number;
  notes?: string;
}

export interface VariantStockItem {
  variantId: string;
  variantName: string;
  sku: string;
  barcode?: string | null;
  stockQuantity: number;
  minimumStockLevel: number;
  maximumStockLevel?: number | null;
  reorderLevel: number;
  isActive: boolean;
  isLowStock: boolean;
}

export interface ProductStock {
  productId: string;
  productName: string;
  sku: string;
  hasVariants?: boolean;
  quantityInStock: number;
  minimumStock: number;
  variants?: VariantStockItem[];
  recentTransactions: InventoryTransaction[];
}
