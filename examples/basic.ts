import {
  createCartRepository,
  createCartStore,
  formatMinorUnits,
  getCartTotals,
  MemoryStorage,
} from "../src/index.js";

const repository = createCartRepository({
  currency: "USD",
  storage: new MemoryStorage(),
});

const cart = createCartStore({ currency: "USD", repository });

cart.subscribe((state) => {
  const totals = getCartTotals(state);
  console.log({
    ...totals,
    formattedSubtotal: formatMinorUnits(
      totals.subtotalMinor,
      state.currency,
      "en-US",
    ),
  });
});

cart.dispatch({
  type: "item/add",
  product: {
    id: "keyboard-01",
    name: "Mechanical Keyboard",
    sku: "KEY-01",
    unitPriceMinor: 12_900,
  },
  quantity: 2,
});
