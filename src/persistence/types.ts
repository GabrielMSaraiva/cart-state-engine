import type { CartPolicy, CartState } from "../domain/types.js";

export type KeyValueStorage = Readonly<{
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem: (key: string) => void;
}>;

export type CartLoadStatus =
  | "corrupt"
  | "empty"
  | "loaded"
  | "storage_error"
  | "unsupported_version";

export type CartLoadResult = Readonly<{
  discardedLines: number;
  state: CartState;
  status: CartLoadStatus;
}>;

export type CartSaveStatus = "saved" | "storage_error";

export type CartRepository = Readonly<{
  clear: () => CartSaveStatus;
  load: () => CartLoadResult;
  save: (state: CartState) => CartSaveStatus;
}>;

export type CartRepositoryOptions = Readonly<{
  currency: string;
  key?: string;
  policy?: CartPolicy;
  storage: KeyValueStorage;
}>;
