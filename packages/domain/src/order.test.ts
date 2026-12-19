import { describe, expect, it } from "vitest";
import { isOpenOrder, orderActions, parseOrderError, paymentMethodsFor } from "./order";

describe("pedidos", () => {
  it("acciones por rol y estado", () => {
    expect(orderActions("requested", "seller")).toEqual(["accept", "decline"]);
    expect(orderActions("requested", "buyer")).toEqual(["cancel"]);
    expect(orderActions("accepted", "seller")).toEqual(["mark_delivered", "cancel"]);
    expect(orderActions("delivered", "buyer")).toEqual(["confirm_received"]);
    expect(orderActions("delivered", "seller")).toEqual([]);
    expect(orderActions("completed", "buyer")).toEqual(["rate"]);
    expect(orderActions("completed", "buyer", true)).toEqual([]);
    expect(orderActions("cancelled", "seller")).toEqual([]);
  });
  it("estados abiertos", () => {
    expect(isOpenOrder("accepted")).toBe(true);
    expect(isOpenOrder("completed")).toBe(false);
  });
  it("métodos de pago: nunca dinero en la app", () => {
    expect(paymentMethodsFor("free", "donation")).toEqual(["free"]);
    expect(paymentMethodsFor("fixed", "exchange")).toEqual(["exchange"]);
    expect(paymentMethodsFor("fixed", "used")).toEqual(["cash", "transfer", "external_link"]);
  });
  it("reconoce errores del servidor", () => {
    expect(parseOrderError("error: insufficient_stock")).toBe("insufficient_stock");
    expect(parseOrderError("algo raro")).toBeNull();
  });
});
