import { describe, expect, it } from "vitest";
import { createChunkedStorage, type KeyValueBackend } from "./chunkedStorage";

function memoryBackend(): KeyValueBackend & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItemAsync: async (k) => data.get(k) ?? null,
    setItemAsync: async (k, v) => void data.set(k, v),
    deleteItemAsync: async (k) => void data.delete(k),
  };
}

describe("chunkedStorage", () => {
  it("guarda y recupera valores grandes sin perder datos", async () => {
    const b = memoryBackend();
    const s = createChunkedStorage(b);
    const big = "x".repeat(6000) + "ñ\n" + "y".repeat(10);
    await s.setItem("session", big);
    expect(await s.getItem("session")).toBe(big);
    expect([...b.data.values()].every((v) => v.length <= 1500 || /^\d+$/.test(v))).toBe(true);
  });
  it("sobrescribir limpia trozos antiguos y remove borra todo", async () => {
    const b = memoryBackend();
    const s = createChunkedStorage(b);
    await s.setItem("k", "a".repeat(5000));
    await s.setItem("k", "corto");
    expect(await s.getItem("k")).toBe("corto");
    expect(b.data.size).toBe(2);
    await s.removeItem("k");
    expect(b.data.size).toBe(0);
    expect(await s.getItem("k")).toBeNull();
  });
  it("devuelve null si falta un trozo", async () => {
    const b = memoryBackend();
    const s = createChunkedStorage(b);
    await s.setItem("k", "z".repeat(4000));
    b.data.delete("k.1");
    expect(await s.getItem("k")).toBeNull();
  });
});
