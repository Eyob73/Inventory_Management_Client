import { VariantAttributeValueSelection } from './products.model';

export interface PurchaseLine {
  id?: string;
  purchaseId?: string;
  productId: string;
  productName?: string;
  productVariantId?: string | null;
  variantName?: string | null;
  sku?: string;
  variantAttributes?: VariantAttributeValueSelection[];
  quantity: number;
  returnedQuantity?: number;
  unitCost: number;
  totalCost?: number;
  stockBatchId?: string | null;
  batchNumber?: string | null;
  batchRemainingQuantity?: number | null;
  isReturnable?: boolean;
  bottleTypeId?: string | null;
  bottleTypeName?: string | null;
}

export interface PurchaseReturnLine {
  purchaseItemId: string;
  quantity: number;
}

export interface PurchaseReturnRequest {
  notes?: string;
  items: PurchaseReturnLine[];
}

export interface Purchase {
  id: string;
  purchaseNumber: string;
  supplierId: string | null;
  supplierName?: string | null;
  purchaseDate: string;
  totalAmount: number;
  status: string;
  notes?: string | null;
  createdBy?: string | null;
  createdAt: string;
  updatedAt?: string | null;
  items: PurchaseLine[];
}

export interface PurchaseLineInput {
  productId: string;
  productVariantId?: string | null;
  quantity: number;
  unitCost?: number | null;
}

export interface CreatePurchaseDto {
  supplierId?: string | null;
  purchaseDate?: string;
  notes?: string;
  items: PurchaseLineInput[];
}

export interface UpdatePurchaseDto extends CreatePurchaseDto {
  id: string;
}
