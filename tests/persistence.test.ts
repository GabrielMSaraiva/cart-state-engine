import { describe, expect, it } from "vitest";

import {
  createCartRepository,
  createEmptyCart,
  decodeCartSnapshot,
  DEFAULT_CART_STORAGE_KEY,
  MemoryStorage,
  reduceCart,
} from "../src/index.js";

describe("cart persistence", () => {
  it("returns an empty result when no snapshot exists", () => {
    const repository = createCartRepository({
      currency: "USD",
      storage: new MemoryStorage(),
    });

    expect(repository.load()).toEqual({
      discardedLines: 0,
      state: createEmptyCart("USD"),
      status: "empty",
    });
  });

  it("round-trips a valid versioned snapshot", () => {
    const storage = new MemoryStorage();
    const repository = createCartRepository({ currency: "USD", storage });
    const state = reduceCart(createEmptyCart("USD"), {
      type: "item/add",
      product: {
        id: "course",
        name: "Architecture Course",
        sku: "COURSE-1",
        unitPriceMinor: 12_000,
      },
      quantity: 2,
    });

    expect(repository.save(state)).toBe("saved");
    expect(repository.load()).toEqual({
      discardedLines: 0,
      state,
      status: "loaded",
    });
    expect(storage.getItem(DEFAULT_CART_STORAGE_KEY)).toContain(
      '"version":1',
    );
    expect(repository.clear()).toBe("saved");
    expect(repository.load().status).toBe("empty");
  });

  it("uses a trimmed custom storage key", () => {
    const storage = new MemoryStorage();
    const repository = createCartRepository({
      currency: "USD",
      key: " cart ",
      storage,
    });

    repository.save(createEmptyCart("USD"));
    expect(storage.getItem("cart")).not.toBeNull();
  });

  it.each([
    ["{broken", "corrupt"],
    ["[]", "corrupt"],
    ['{"version":2,"currency":"USD","lines":[]}', "unsupported_version"],
    ['{"version":1,"currency":"US","lines":[]}', "corrupt"],
    ['{"version":1,"currency":"EUR","lines":[]}', "corrupt"],
    ['{"version":1,"currency":"USD","lines":{}}', "corrupt"],
  ] as const)("handles invalid snapshot %s", (rawValue, status) => {
    const result = decodeCartSnapshot(
      rawValue,
      createEmptyCart("USD"),
    );

    expect(result.status).toBe(status);
    expect(result.state.lines).toHaveLength(0);
  });

  it("discards malformed lines while preserving valid data", () => {
    const rawValue = JSON.stringify({
      version: 1,
      currency: "USD",
      lines: [
        {
          product: { id: "valid", name: "Valid", unitPriceMinor: 500 },
          quantity: 2,
        },
        null,
        { product: null, quantity: 1 },
        {
          product: { id: "bad-price", name: "Bad", unitPriceMinor: -1 },
          quantity: 1,
        },
        {
          product: { id: "bad-sku", name: "Bad", unitPriceMinor: 1, sku: 7 },
          quantity: 1,
        },
        {
          product: { id: "bad-quantity", name: "Bad", unitPriceMinor: 1 },
          quantity: 0,
        },
      ],
    });

    const result = decodeCartSnapshot(rawValue, createEmptyCart("USD"));

    expect(result.status).toBe("loaded");
    expect(result.discardedLines).toBe(5);
    expect(result.state.lines).toHaveLength(1);
  });

  it("merges duplicates, clamps quantities, and enforces line limits", () => {
    const rawValue = JSON.stringify({
      version: 1,
      currency: "USD",
      lines: [
        {
          product: { id: "one", name: "One", unitPriceMinor: 100 },
          quantity: 4,
        },
        {
          product: { id: "one", name: "One", unitPriceMinor: 100 },
          quantity: 4,
        },
        {
          product: { id: "two", name: "Two", unitPriceMinor: 200 },
          quantity: 1,
        },
      ],
    });

    const result = decodeCartSnapshot(rawValue, createEmptyCart("USD"), {
      maxDistinctItems: 1,
      maxQuantityPerLine: 5,
    });

    expect(result.state.lines).toEqual([
      {
        product: { id: "one", name: "One", unitPriceMinor: 100 },
        quantity: 5,
      },
    ]);
    expect(result.discardedLines).toBe(1);
  });

  it("discards products that fail domain validation", () => {
    const rawValue = JSON.stringify({
      version: 1,
      currency: "USD",
      lines: [
        {
          product: { id: " ", name: "Invalid", unitPriceMinor: 100 },
          quantity: 1,
        },
      ],
    });

    expect(
      decodeCartSnapshot(rawValue, createEmptyCart("USD")).discardedLines,
    ).toBe(1);
  });

  it("contains storage failures at the repository boundary", () => {
    const throwingStorage = {
      getItem: () => {
        throw new Error("unavailable");
      },
      removeItem: () => {
        throw new Error("unavailable");
      },
      setItem: () => {
        throw new Error("unavailable");
      },
    };
    const repository = createCartRepository({
      currency: "USD",
      storage: throwingStorage,
    });

    expect(repository.load().status).toBe("storage_error");
    expect(repository.save(createEmptyCart("USD"))).toBe("storage_error");
    expect(repository.clear()).toBe("storage_error");
  });

  it("rejects carts with a different currency", () => {
    const repository = createCartRepository({
      currency: "USD",
      storage: new MemoryStorage(),
    });

    expect(() => repository.save(createEmptyCart("EUR"))).toThrow(TypeError);
  });

  it("supports memory storage initialization and removal", () => {
    const storage = new MemoryStorage({ key: "value" });
    expect(storage.getItem("key")).toBe("value");
    storage.removeItem("key");
    expect(storage.getItem("key")).toBeNull();
  });
});
