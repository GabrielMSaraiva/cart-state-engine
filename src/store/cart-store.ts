import {
  createEmptyCart,
  DEFAULT_CART_POLICY,
  normalizeCurrency,
  normalizePolicy,
  reduceCart,
} from "../domain/cart.js";
import type {
  CartAction,
  CartPolicy,
  CartState,
} from "../domain/types.js";
import type {
  CartLoadResult,
  CartRepository,
  CartSaveStatus,
} from "../persistence/types.js";

export type CartStoreListener = (state: CartState) => void;

export type CartStoreOptions = Readonly<{
  currency: string;
  initialState?: CartState;
  policy?: CartPolicy;
  repository?: CartRepository;
}>;

export type CartStore = Readonly<{
  dispatch: (action: CartAction) => CartState;
  getLastLoadResult: () => CartLoadResult | null;
  getLastSaveStatus: () => CartSaveStatus | null;
  getState: () => CartState;
  reload: () => CartLoadResult | null;
  subscribe: (listener: CartStoreListener) => () => void;
}>;

export function createCartStore(options: CartStoreOptions): CartStore {
  const currency = normalizeCurrency(options.currency);
  const policy = normalizePolicy(options.policy ?? DEFAULT_CART_POLICY);
  let state = options.initialState ?? createEmptyCart(currency);

  if (normalizeCurrency(state.currency) !== currency) {
    throw new TypeError(
      `Initial cart currency ${state.currency} does not match store currency ${currency}.`,
    );
  }

  let lastLoadResult: CartLoadResult | null = null;
  let lastSaveStatus: CartSaveStatus | null = null;
  const listeners = new Set<CartStoreListener>();

  if (options.repository) {
    lastLoadResult = options.repository.load();
    if (lastLoadResult.status === "loaded") {
      state = lastLoadResult.state;
    }
  }

  const notify = () => {
    for (const listener of listeners) {
      listener(state);
    }
  };

  return {
    dispatch: (action) => {
      const nextState = reduceCart(state, action, policy);
      if (nextState === state) {
        return state;
      }

      state = nextState;
      lastSaveStatus = options.repository?.save(state) ?? null;
      notify();
      return state;
    },
    getLastLoadResult: () => lastLoadResult,
    getLastSaveStatus: () => lastSaveStatus,
    getState: () => state,
    reload: () => {
      if (!options.repository) {
        return null;
      }

      lastLoadResult = options.repository.load();
      if (lastLoadResult.status === "loaded") {
        state = lastLoadResult.state;
        notify();
      }

      return lastLoadResult;
    },
    subscribe: (listener) => {
      listeners.add(listener);
      let isSubscribed = true;

      return () => {
        if (isSubscribed) {
          isSubscribed = false;
          listeners.delete(listener);
        }
      };
    },
  };
}
