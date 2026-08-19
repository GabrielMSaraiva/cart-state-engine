import type {
  CartAction,
  CartPolicy,
  CartProduct,
  CartState,
  CartTotals,
} from "./types.js";

export const DEFAULT_CART_POLICY: CartPolicy = Object.freeze({
  maxDistinctItems: 250,
  maxQuantityPerLine: 99,
});

const CURRENCY_PATTERN = /^[A-Z]{3}$/;

export function createEmptyCart(currency: string): CartState {
  return {
    currency: normalizeCurrency(currency),
    lines: [],
  };
}

export function reduceCart(
  state: CartState,
  action: CartAction,
  policy: CartPolicy = DEFAULT_CART_POLICY,
): CartState {
  const normalizedPolicy = normalizePolicy(policy);

  switch (action.type) {
    case "item/add":
      return addItem(
        state,
        normalizeProduct(action.product),
        normalizePositiveQuantity(action.quantity ?? 1),
        normalizedPolicy,
      );
    case "item/set-quantity":
      return setItemQuantity(
        state,
        action.productId,
        normalizeNonNegativeQuantity(action.quantity),
        normalizedPolicy,
      );
    case "item/remove":
      return removeItem(state, action.productId);
    case "cart/clear":
      return state.lines.length === 0 ? state : { ...state, lines: [] };
  }
}

export function getCartTotals(state: CartState): CartTotals {
  let subtotalMinor = 0;
  let totalQuantity = 0;

  for (const line of state.lines) {
    const lineTotal = line.product.unitPriceMinor * line.quantity;

    if (!Number.isSafeInteger(lineTotal)) {
      throw new RangeError("Cart line total exceeds the safe integer range.");
    }

    subtotalMinor += lineTotal;
    totalQuantity += line.quantity;

    if (!Number.isSafeInteger(subtotalMinor)) {
      throw new RangeError("Cart subtotal exceeds the safe integer range.");
    }

    if (!Number.isSafeInteger(totalQuantity)) {
      throw new RangeError("Cart quantity exceeds the safe integer range.");
    }
  }

  return {
    distinctItems: state.lines.length,
    subtotalMinor,
    totalQuantity,
  };
}

export function formatMinorUnits(
  valueMinor: number,
  currency: string,
  locale?: string,
): string {
  if (!Number.isSafeInteger(valueMinor)) {
    throw new RangeError("Money must be represented as safe integer minor units.");
  }

  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: normalizeCurrency(currency),
  }).format(valueMinor / 100);
}

export function normalizeCurrency(currency: string): string {
  const normalized = currency.trim().toUpperCase();

  if (!CURRENCY_PATTERN.test(normalized)) {
    throw new TypeError("Currency must be a three-letter ISO 4217 code.");
  }

  return normalized;
}

export function normalizePolicy(policy: CartPolicy): CartPolicy {
  return {
    maxDistinctItems: normalizePolicyLimit(
      policy.maxDistinctItems,
      "maxDistinctItems",
    ),
    maxQuantityPerLine: normalizePolicyLimit(
      policy.maxQuantityPerLine,
      "maxQuantityPerLine",
    ),
  };
}

function addItem(
  state: CartState,
  product: CartProduct,
  quantity: number,
  policy: CartPolicy,
): CartState {
  const lineIndex = state.lines.findIndex(
    (line) => line.product.id === product.id,
  );

  if (lineIndex === -1) {
    if (state.lines.length >= policy.maxDistinctItems) {
      return state;
    }

    return {
      ...state,
      lines: [
        ...state.lines,
        {
          product,
          quantity: Math.min(quantity, policy.maxQuantityPerLine),
        },
      ],
    };
  }

  const currentLine = state.lines[lineIndex];
  if (!currentLine) {
    return state;
  }

  const nextQuantity = Math.min(
    currentLine.quantity + quantity,
    policy.maxQuantityPerLine,
  );

  if (nextQuantity === currentLine.quantity) {
    return state;
  }

  return replaceLine(state, lineIndex, {
    ...currentLine,
    quantity: nextQuantity,
  });
}

function setItemQuantity(
  state: CartState,
  productId: string,
  quantity: number,
  policy: CartPolicy,
): CartState {
  const lineIndex = state.lines.findIndex(
    (line) => line.product.id === productId,
  );

  if (lineIndex === -1) {
    return state;
  }

  if (quantity === 0) {
    return removeItem(state, productId);
  }

  const currentLine = state.lines[lineIndex];
  if (!currentLine) {
    return state;
  }

  const nextQuantity = Math.min(quantity, policy.maxQuantityPerLine);
  if (nextQuantity === currentLine.quantity) {
    return state;
  }

  return replaceLine(state, lineIndex, {
    ...currentLine,
    quantity: nextQuantity,
  });
}

function removeItem(state: CartState, productId: string): CartState {
  const nextLines = state.lines.filter(
    (line) => line.product.id !== productId,
  );

  return nextLines.length === state.lines.length
    ? state
    : { ...state, lines: nextLines };
}

function replaceLine(
  state: CartState,
  lineIndex: number,
  nextLine: CartState["lines"][number],
): CartState {
  return {
    ...state,
    lines: state.lines.map((line, index) =>
      index === lineIndex ? nextLine : line,
    ),
  };
}

function normalizeProduct(product: CartProduct): CartProduct {
  const id = product.id.trim();
  const name = product.name.trim();

  if (id.length === 0 || id.length > 128) {
    throw new TypeError("Product id must contain between 1 and 128 characters.");
  }

  if (name.length === 0 || name.length > 200) {
    throw new TypeError(
      "Product name must contain between 1 and 200 characters.",
    );
  }

  if (
    !Number.isSafeInteger(product.unitPriceMinor) ||
    product.unitPriceMinor < 0
  ) {
    throw new RangeError(
      "Product price must be a non-negative safe integer in minor units.",
    );
  }

  const sku = product.sku?.trim();
  if (sku !== undefined && (sku.length === 0 || sku.length > 128)) {
    throw new TypeError("SKU must contain between 1 and 128 characters.");
  }

  return sku === undefined
    ? { id, name, unitPriceMinor: product.unitPriceMinor }
    : { id, name, unitPriceMinor: product.unitPriceMinor, sku };
}

function normalizePositiveQuantity(quantity: number): number {
  if (!Number.isSafeInteger(quantity) || quantity < 1) {
    throw new RangeError("Quantity must be a positive safe integer.");
  }

  return quantity;
}

function normalizeNonNegativeQuantity(quantity: number): number {
  if (!Number.isSafeInteger(quantity) || quantity < 0) {
    throw new RangeError("Quantity must be a non-negative safe integer.");
  }

  return quantity;
}

function normalizePolicyLimit(value: number, field: string): number {
  if (!Number.isSafeInteger(value) || value < 1) {
    throw new RangeError(`${field} must be a positive safe integer.`);
  }

  return value;
}
