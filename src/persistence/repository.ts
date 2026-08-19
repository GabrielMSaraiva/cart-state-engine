import {
  createEmptyCart,
  DEFAULT_CART_POLICY,
  normalizeCurrency,
  normalizePolicy,
  reduceCart,
} from "../domain/cart.js";
import type {
  CartPolicy,
  CartProduct,
  CartState,
} from "../domain/types.js";
import type {
  CartLoadResult,
  CartRepository,
  CartRepositoryOptions,
  CartSaveStatus,
} from "./types.js";

export const CART_SNAPSHOT_VERSION = 1;
export const DEFAULT_CART_STORAGE_KEY = "cart-state-engine:v1";

type PersistedCartLine = Readonly<{
  product: CartProduct;
  quantity: number;
}>;

type CartSnapshot = Readonly<{
  currency: string;
  lines: readonly PersistedCartLine[];
  version: typeof CART_SNAPSHOT_VERSION;
}>;

export function createCartRepository(
  options: CartRepositoryOptions,
): CartRepository {
  const currency = normalizeCurrency(options.currency);
  const providedKey = options.key?.trim();
  const key =
    providedKey === undefined || providedKey.length === 0
      ? DEFAULT_CART_STORAGE_KEY
      : providedKey;
  const policy = normalizePolicy(options.policy ?? DEFAULT_CART_POLICY);
  const emptyState = createEmptyCart(currency);

  return {
    clear: () => runStorageMutation(() => options.storage.removeItem(key)),
    load: () => {
      let rawValue: string | null;

      try {
        rawValue = options.storage.getItem(key);
      } catch {
        return createLoadResult(emptyState, "storage_error");
      }

      return decodeCartSnapshot(rawValue, emptyState, policy);
    },
    save: (state) => {
      if (normalizeCurrency(state.currency) !== currency) {
        throw new TypeError(
          `Repository currency ${currency} does not match cart currency ${state.currency}.`,
        );
      }

      const snapshot: CartSnapshot = {
        version: CART_SNAPSHOT_VERSION,
        currency,
        lines: state.lines,
      };

      return runStorageMutation(() =>
        options.storage.setItem(key, JSON.stringify(snapshot)),
      );
    },
  };
}

export function decodeCartSnapshot(
  rawValue: string | null,
  emptyState: CartState,
  policy: CartPolicy = DEFAULT_CART_POLICY,
): CartLoadResult {
  if (rawValue === null) {
    return createLoadResult(emptyState, "empty");
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawValue) as unknown;
  } catch {
    return createLoadResult(emptyState, "corrupt");
  }

  if (!isRecord(parsed)) {
    return createLoadResult(emptyState, "corrupt");
  }

  if (parsed.version !== CART_SNAPSHOT_VERSION) {
    return createLoadResult(emptyState, "unsupported_version");
  }

  if (
    typeof parsed.currency !== "string" ||
    normalizeCurrencySafely(parsed.currency) !== emptyState.currency ||
    !Array.isArray(parsed.lines)
  ) {
    return createLoadResult(emptyState, "corrupt");
  }

  let state = emptyState;
  let discardedLines = 0;

  for (const candidate of parsed.lines) {
    const line = decodeLine(candidate);
    if (line === null) {
      discardedLines += 1;
      continue;
    }

    const hadProduct = state.lines.some(
      (existing) => existing.product.id === line.product.id,
    );
    const nextState = reduceCart(
      state,
      {
        type: "item/add",
        product: line.product,
        quantity: line.quantity,
      },
      policy,
    );

    if (!hadProduct && nextState === state) {
      discardedLines += 1;
      continue;
    }

    state = nextState;
  }

  return {
    discardedLines,
    state,
    status: "loaded",
  };
}

function decodeLine(candidate: unknown): PersistedCartLine | null {
  if (!isRecord(candidate) || !isRecord(candidate.product)) {
    return null;
  }

  const { product } = candidate;
  if (
    typeof product.id !== "string" ||
    typeof product.name !== "string" ||
    !Number.isSafeInteger(product.unitPriceMinor) ||
    Number(product.unitPriceMinor) < 0 ||
    !Number.isSafeInteger(candidate.quantity) ||
    Number(candidate.quantity) < 1
  ) {
    return null;
  }

  if (product.sku !== undefined && typeof product.sku !== "string") {
    return null;
  }

  const decodedProduct: CartProduct =
    product.sku === undefined
      ? {
          id: product.id,
          name: product.name,
          unitPriceMinor: Number(product.unitPriceMinor),
        }
      : {
          id: product.id,
          name: product.name,
          unitPriceMinor: Number(product.unitPriceMinor),
          sku: product.sku,
        };

  try {
    const validationState = reduceCart(
      createEmptyCart("USD"),
      {
        type: "item/add",
        product: decodedProduct,
        quantity: Number(candidate.quantity),
      },
      {
        maxDistinctItems: 1,
        maxQuantityPerLine: Number.MAX_SAFE_INTEGER,
      },
    );

    return validationState.lines[0] ?? null;
  } catch {
    return null;
  }
}

function createLoadResult(
  state: CartState,
  status: CartLoadResult["status"],
): CartLoadResult {
  return { discardedLines: 0, state, status };
}

function runStorageMutation(mutation: () => void): CartSaveStatus {
  try {
    mutation();
    return "saved";
  } catch {
    return "storage_error";
  }
}

function normalizeCurrencySafely(value: string): string | null {
  try {
    return normalizeCurrency(value);
  } catch {
    return null;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
