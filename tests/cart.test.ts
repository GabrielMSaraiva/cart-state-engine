import { describe, expect, it } from "vitest";

import {
  createEmptyCart,
  formatMinorUnits,
  getCartTotals,
  normalizePolicy,
  reduceCart,
  type CartProduct,
} from "../src/index.js";

const book: CartProduct = {
  id: "book-1",
  name: "Architecture Notes",
  sku: "BOOK-001",
  unitPriceMinor: 2_500,
};

describe("cart domain", () => {
  it("creates an empty cart with a normalized currency", () => {
    expect(createEmptyCart(" usd ")).toEqual({ currency: "USD", lines: [] });
    expect(() => createEmptyCart("US")).toThrow(TypeError);
  });

  it("adds items without mutating previous state", () => {
    const initial = createEmptyCart("USD");
    const next = reduceCart(initial, { type: "item/add", product: book });

    expect(initial.lines).toHaveLength(0);
    expect(next).not.toBe(initial);
    expect(next.lines).toEqual([{ product: book, quantity: 1 }]);
  });

  it("normalizes product strings and merges repeated additions", () => {
    const initial = createEmptyCart("USD");
    const first = reduceCart(initial, {
      type: "item/add",
      product: {
        id: " book-1 ",
        name: " Architecture Notes ",
        sku: " BOOK-001 ",
        unitPriceMinor: 2_500,
      },
      quantity: 2,
    });
    const second = reduceCart(
      first,
      { type: "item/add", product: book, quantity: 3 },
      { maxDistinctItems: 10, maxQuantityPerLine: 4 },
    );

    expect(second.lines).toEqual([{ product: book, quantity: 4 }]);
    expect(
      reduceCart(
        second,
        { type: "item/add", product: book },
        { maxDistinctItems: 10, maxQuantityPerLine: 4 },
      ),
    ).toBe(second);
  });

  it("enforces the distinct-item policy", () => {
    const first = reduceCart(createEmptyCart("USD"), {
      type: "item/add",
      product: book,
    });
    const unchanged = reduceCart(
      first,
      {
        type: "item/add",
        product: { id: "book-2", name: "Second Book", unitPriceMinor: 500 },
      },
      { maxDistinctItems: 1, maxQuantityPerLine: 10 },
    );

    expect(unchanged).toBe(first);
  });

  it("sets quantities, clamps them, and removes zero-quantity lines", () => {
    const withItem = reduceCart(createEmptyCart("USD"), {
      type: "item/add",
      product: book,
      quantity: 2,
    });
    const clamped = reduceCart(
      withItem,
      { type: "item/set-quantity", productId: book.id, quantity: 100 },
      { maxDistinctItems: 10, maxQuantityPerLine: 8 },
    );
    const same = reduceCart(
      clamped,
      { type: "item/set-quantity", productId: book.id, quantity: 8 },
      { maxDistinctItems: 10, maxQuantityPerLine: 8 },
    );
    const removed = reduceCart(clamped, {
      type: "item/set-quantity",
      productId: book.id,
      quantity: 0,
    });

    expect(clamped.lines[0]?.quantity).toBe(8);
    expect(same).toBe(clamped);
    expect(removed.lines).toHaveLength(0);
  });

  it("treats missing removals, missing updates, and empty clears as no-ops", () => {
    const initial = createEmptyCart("USD");

    expect(
      reduceCart(initial, { type: "item/remove", productId: "missing" }),
    ).toBe(initial);
    expect(
      reduceCart(initial, {
        type: "item/set-quantity",
        productId: "missing",
        quantity: 2,
      }),
    ).toBe(initial);
    expect(reduceCart(initial, { type: "cart/clear" })).toBe(initial);

    const withItem = reduceCart(initial, { type: "item/add", product: book });
    const removed = reduceCart(withItem, {
      type: "item/remove",
      productId: book.id,
    });
    expect(removed.lines).toHaveLength(0);
    expect(reduceCart(withItem, { type: "cart/clear" }).lines).toHaveLength(0);
  });

  it("calculates totals using integer minor units", () => {
    const first = reduceCart(createEmptyCart("USD"), {
      type: "item/add",
      product: book,
      quantity: 2,
    });
    const second = reduceCart(first, {
      type: "item/add",
      product: { id: "pen", name: "Pen", unitPriceMinor: 150 },
      quantity: 3,
    });

    expect(getCartTotals(second)).toEqual({
      distinctItems: 2,
      subtotalMinor: 5_450,
      totalQuantity: 5,
    });
  });

  it("rejects unsafe monetary totals", () => {
    const state = {
      currency: "USD",
      lines: [
        {
          product: {
            id: "expensive",
            name: "Expensive",
            unitPriceMinor: Number.MAX_SAFE_INTEGER,
          },
          quantity: 2,
        },
      ],
    };

    expect(() => getCartTotals(state)).toThrow(RangeError);
  });

  it("rejects unsafe total quantities", () => {
    const state = {
      currency: "USD",
      lines: [
        {
          product: { id: "one", name: "One", unitPriceMinor: 0 },
          quantity: Number.MAX_SAFE_INTEGER,
        },
        {
          product: { id: "two", name: "Two", unitPriceMinor: 0 },
          quantity: 1,
        },
      ],
    };

    expect(() => getCartTotals(state)).toThrow("quantity");
  });

  it("formats valid money values and rejects unsafe input", () => {
    expect(formatMinorUnits(1_299, "USD", "en-US")).toBe("$12.99");
    expect(() => formatMinorUnits(1.5, "USD")).toThrow(RangeError);
  });

  it.each([
    [{ ...book, id: " " }, "product id"],
    [{ ...book, id: "x".repeat(129) }, "product id"],
    [{ ...book, name: " " }, "product name"],
    [{ ...book, name: "x".repeat(201) }, "product name"],
    [{ ...book, unitPriceMinor: -1 }, "price"],
    [{ ...book, unitPriceMinor: 1.5 }, "price"],
    [{ ...book, sku: " " }, "SKU"],
    [{ ...book, sku: "x".repeat(129) }, "SKU"],
  ])("rejects invalid %s", (product) => {
    expect(() =>
      reduceCart(createEmptyCart("USD"), {
        type: "item/add",
        product,
      }),
    ).toThrow();
  });

  it.each([0, -1, 1.5, Number.MAX_VALUE])(
    "rejects invalid add quantity %s",
    (quantity) => {
      expect(() =>
        reduceCart(createEmptyCart("USD"), {
          type: "item/add",
          product: book,
          quantity,
        }),
      ).toThrow(RangeError);
    },
  );

  it("rejects invalid set quantities and policies", () => {
    const cart = reduceCart(createEmptyCart("USD"), {
      type: "item/add",
      product: book,
    });

    expect(() =>
      reduceCart(cart, {
        type: "item/set-quantity",
        productId: book.id,
        quantity: -1,
      }),
    ).toThrow(RangeError);
    expect(() =>
      normalizePolicy({ maxDistinctItems: 0, maxQuantityPerLine: 1 }),
    ).toThrow("maxDistinctItems");
    expect(() =>
      normalizePolicy({ maxDistinctItems: 1, maxQuantityPerLine: 1.2 }),
    ).toThrow("maxQuantityPerLine");
  });
});
