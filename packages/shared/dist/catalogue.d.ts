import type { ProductCategory, RepaymentStructure } from './enums';
export interface ProductTypeDef {
    code: string;
    name: string;
    category: ProductCategory;
    borrower: 'INDIVIDUAL' | 'BUSINESS' | 'BOTH';
    secured: boolean;
    structure: RepaymentStructure;
    collateralTypes?: string[];
    needsPropertyModule?: boolean;
    lawfulOnlyWhereAllowed?: boolean;
}
/** Central lending catalogue — the six divisions in the blueprint. Actual availability/pricing is configuration, never code. */
export declare const PRODUCT_TYPES: ProductTypeDef[];
export declare const PRODUCT_TYPE_BY_CODE: Record<string, ProductTypeDef>;
