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
  unitCost?: number | null;
  totalCost?: number | null;
  stockBatchId?: string | null;
  batchNumber?: string | null;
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
  unitCost?: number | null;
  stockBatchId?: string | null;
  batchNumber?: string | null;
  notes?: string;
  idempotencyKey?: string;
}

export interface StockBatch {
  id: string;
  tenantId?: string | null;
  productId: string;
  productName: string;
  productVariantId?: string | null;
  variantName?: string | null;
  sku: string;
  purchaseItemId?: string | null;
  purchaseId?: string | null;
  purchaseNumber?: string | null;
  sourceType: string;
  sourceReferenceId?: string | null;
  batchNumber: string;
  initialQuantity: number;
  remainingQuantity: number;
  unitCost: number;
  totalCost: number;
  remainingValue: number;
  receivedAt: string;
  notes?: string | null;
  createdBy?: string | null;
  createdAt: string;
}

export interface StockBatchFilter {
  productId?: string;
  productVariantId?: string;
  includeDepleted?: boolean;
  searchTerm?: string;
  pageIndex?: number;
  pageSize?: number;
}

export interface PagedStockBatches {
  items: StockBatch[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
  hasPrevious: boolean;
  hasNext: boolean;
}

export interface ProductStockBatchesSummary {
  productId: string;
  productName: string;
  productVariantId?: string | null;
  variantName?: string | null;
  sku: string;
  defaultCost: number;
  totalQuantity: number;
  totalValue: number;
  averageUnitCost: number;
  batches: StockBatch[];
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
  defaultCost?: number;
  purchasePrice?: number;
  averageUnitCost?: number;
  inventoryValue?: number;
}

export interface ProductStock {
  productId: string;
  productName: string;
  sku: string;
  hasVariants?: boolean;
  quantityInStock: number;
  minimumStock: number;
  defaultCost?: number;
  averageUnitCost?: number;
  inventoryValue?: number;
  isReturnable?: boolean;
  bottleTypeId?: string | null;
  bottleTypeName?: string | null;
  fullBottles?: number | null;
  emptyBottles?: number | null;
  variants?: VariantStockItem[];
  openBatches?: StockBatch[];
  recentTransactions: InventoryTransaction[];
}
