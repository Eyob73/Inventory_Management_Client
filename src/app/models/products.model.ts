export interface VariantAttributeValueSelection {
    attributeId: string;
    valueId: string;
    attributeName: string;
    value: string;
    displayOrder: number;
}

export interface VariantAttributeOption {
    valueId: string;
    value: string;
    displayOrder: number;
}

export interface ProductVariantAttributeGroup {
    attributeId: string;
    attributeName: string;
    displayOrder: number;
    values: VariantAttributeOption[];
}

export interface VariantAttribute {
    id: string;
    name: string;
    displayOrder: number;
    values: VariantAttributeOption[];
}

export interface ProductVariant {
    id: string;
    tenantId?: string | null;
    productId: string;
    productName?: string;
    name: string;
    sku: string;
    barcode?: string | null;
    combinationKey: string;
    price: number;
    cost: number;
    purchasePrice: number;
    stockQuantity: number;
    minimumStockLevel: number;
    maximumStockLevel?: number | null;
    reorderLevel: number;
    imageUrl?: string | null;
    isActive: boolean;
    isLowStock?: boolean;
    hasTransactionHistory?: boolean;
    createdAt: string;
    updatedAt?: string | null;
    attributes: VariantAttributeValueSelection[];
}

export interface VariantAttributeInput {
    attributeName: string;
    value: string;
    attributeDisplayOrder?: number;
    valueDisplayOrder?: number;
}

export interface UpsertProductVariantItem {
    id?: string | null;
    name?: string;
    sku: string;
    barcode?: string | null;
    price: number;
    cost: number;
    purchasePrice?: number | null;
    stockQuantity: number;
    minimumStockLevel: number;
    maximumStockLevel?: number | null;
    reorderLevel: number;
    imageUrl?: string | null;
    removeImage?: boolean;
    imageFieldKey?: string | null;
    isActive: boolean;
    attributes: VariantAttributeInput[];
}

export interface ProductVariantSearchFilter {
    productId?: string;
    search?: string;
    isActive?: boolean;
    lowStockOnly?: boolean;
    outOfStockOnly?: boolean;
    pageNumber?: number;
    pageSize?: number;
}

export interface DeleteVariantResult {
    variantId: string;
    productId: string;
    variantName: string;
    sku: string;
    softDeleted: boolean;
    permanentlyDeleted: boolean;
    message: string;
}

export interface Product {
    id: string;
    name: string;
    sku: string;
    barcode?: string | null;
    description: string;
    price: number;
    cost: number;
    quantityInStock: number;
    minimumStock?: number;
    reorderLevel?: number;
    maximumStockLevel?: number | null;
    hasVariants?: boolean;
    isActive?: boolean;
    categoryId: string;
    supplierId: string | null;
    createdAt: string;
    updatedAt: string | null;
    imageUrl?: string | null;
    minimumStockLevel?: number | null;
    isReturnable?: boolean;
    bottleDepositAmount?: number;
    bottleTypeId?: string | null;
    variantCount?: number;
    activeVariantCount?: number;
    totalVariantStock?: number;
    minVariantPrice?: number | null;
    maxVariantPrice?: number | null;
    matchedVariantId?: string | null;
    matchedVariant?: ProductVariant | null;
    variantAttributes?: ProductVariantAttributeGroup[];
    variants?: ProductVariant[];
    variantsJson?: string;
}

export interface PagedResult<T> {
    items: T[];
    totalCount: number;
    pageIndex: number;
    pageSize: number;
    totalPages: number;
    hasPreviousPage: boolean;
    hasNextPage: boolean;
    lowStockCount?: number;
    outOfStockCount?: number;
    totalInventoryValue?: number;
}

export type PagedProductResponse = PagedResult<Product>;

export interface ProductQueryFilter {
    search?: string;
    categoryId?: string;
    supplierId?: string;
    pageIndex?: number;
    pageSize?: number;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
}