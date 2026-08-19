import type { KeyValueStorage } from "../persistence/types.js";

export class MemoryStorage implements KeyValueStorage {
  readonly #values = new Map<string, string>();

  public constructor(initialValues: Readonly<Record<string, string>> = {}) {
    for (const [key, value] of Object.entries(initialValues)) {
      this.#values.set(key, value);
    }
  }

  public getItem(key: string): string | null {
    return this.#values.get(key) ?? null;
  }

  public removeItem(key: string): void {
    this.#values.delete(key);
  }

  public setItem(key: string, value: string): void {
    this.#values.set(key, value);
  }
}
