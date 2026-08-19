export type CartProduct = Readonly<{
  id: string;
  name: string;
  unitPriceMinor: number;
  sku?: string;
}>;

export type CartLine = Readonly<{
  product: CartProduct;
  quantity: number;
}>;

export type CartState = Readonly<{
  currency: string;
  lines: readonly CartLine[];
}>;

export type CartPolicy = Readonly<{
  maxDistinctItems: number;
  maxQuantityPerLine: number;
}>;

export type CartAction =
  | Readonly<{
      type: "item/add";
      product: CartProduct;
      quantity?: number;
    }>
  | Readonly<{
      type: "item/set-quantity";
      productId: string;
      quantity: number;
    }>
  | Readonly<{
      type: "item/remove";
      productId: string;
    }>
  | Readonly<{
      type: "cart/clear";
    }>;

export type CartTotals = Readonly<{
  distinctItems: number;
  subtotalMinor: number;
  totalQuantity: number;
}>;
