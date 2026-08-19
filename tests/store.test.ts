import { describe, expect, it, vi } from "vitest";

import {
  createCartRepository,
  createCartStore,
  createEmptyCart,
  MemoryStorage,
  reduceCart,
} from "../src/index.js";

const product = {
  id: "keyboard",
  name: "Keyboard",
  unitPriceMinor: 9_900,
};

describe("cart store", () => {
  it("hydrates from a repository on creation", () => {
    const storage = new MemoryStorage();
    const repository = createCartRepository({ currency: "USD", storage });
    const persisted = reduceCart(createEmptyCart("USD"), {
      type: "item/add",
      product,
    });
    repository.save(persisted);

    const store = createCartStore({ currency: "USD", repository });

    expect(store.getState()).toEqual(persisted);
    expect(store.getLastLoadResult()?.status).toBe("loaded");
  });

  it("keeps an initial state when persistence is empty", () => {
    const initialState = reduceCart(createEmptyCart("USD"), {
      type: "item/add",
      product,
    });
    const store = createCartStore({
      currency: "USD",
      initialState,
      repository: createCartRepository({
        currency: "USD",
        storage: new MemoryStorage(),
      }),
    });

    expect(store.getState()).toEqual(initialState);
    expect(store.getLastLoadResult()?.status).toBe("empty");
  });

  it("persists changes and notifies subscribers", () => {
    const storage = new MemoryStorage();
    const repository = createCartRepository({ currency: "USD", storage });
    const store = createCartStore({ currency: "USD", repository });
    const listener = vi.fn();
    const unsubscribe = store.subscribe(listener);

    const nextState = store.dispatch({
      type: "item/add",
      product,
      quantity: 2,
    });

    expect(listener).toHaveBeenCalledOnce();
    expect(listener).toHaveBeenCalledWith(nextState);
    expect(store.getLastSaveStatus()).toBe("saved");
    expect(repository.load().state).toEqual(nextState);

    unsubscribe();
    unsubscribe();
    store.dispatch({ type: "cart/clear" });
    expect(listener).toHaveBeenCalledOnce();
  });

  it("does not persist or notify no-op actions", () => {
    const repository = createCartRepository({
      currency: "USD",
      storage: new MemoryStorage(),
    });
    const store = createCartStore({ currency: "USD", repository });
    const listener = vi.fn();
    store.subscribe(listener);

    const state = store.dispatch({
      type: "item/remove",
      productId: "missing",
    });

    expect(state).toBe(store.getState());
    expect(listener).not.toHaveBeenCalled();
    expect(store.getLastSaveStatus()).toBeNull();
  });

  it("reports persistence failures without losing in-memory changes", () => {
    const repository = createCartRepository({
      currency: "USD",
      storage: {
        getItem: () => null,
        removeItem: () => undefined,
        setItem: () => {
          throw new Error("quota exceeded");
        },
      },
    });
    const store = createCartStore({ currency: "USD", repository });

    store.dispatch({ type: "item/add", product });

    expect(store.getState().lines).toHaveLength(1);
    expect(store.getLastSaveStatus()).toBe("storage_error");
  });

  it("reloads persisted state and notifies subscribers", () => {
    const storage = new MemoryStorage();
    const repository = createCartRepository({ currency: "USD", storage });
    const store = createCartStore({ currency: "USD", repository });
    const listener = vi.fn();
    store.subscribe(listener);

    repository.save(
      reduceCart(createEmptyCart("USD"), {
        type: "item/add",
        product,
      }),
    );

    expect(store.reload()?.status).toBe("loaded");
    expect(store.getState().lines).toHaveLength(1);
    expect(listener).toHaveBeenCalledOnce();
  });

  it("does not replace state when a reloaded snapshot is corrupt", () => {
    const storage = new MemoryStorage();
    const repository = createCartRepository({ currency: "USD", storage });
    const initialState = reduceCart(createEmptyCart("USD"), {
      type: "item/add",
      product,
    });
    const store = createCartStore({
      currency: "USD",
      initialState,
      repository,
    });
    const listener = vi.fn();
    store.subscribe(listener);
    storage.setItem("cart-state-engine:v1", "{broken");

    expect(store.reload()?.status).toBe("corrupt");
    expect(store.getState()).toEqual(initialState);
    expect(listener).not.toHaveBeenCalled();
  });

  it("returns null when reload is requested without a repository", () => {
    const store = createCartStore({ currency: "USD" });
    expect(store.reload()).toBeNull();
    expect(store.getLastLoadResult()).toBeNull();
  });

  it("rejects an initial state with a different currency", () => {
    expect(() =>
      createCartStore({
        currency: "USD",
        initialState: createEmptyCart("EUR"),
      }),
    ).toThrow(TypeError);
  });
});
