import { describe, expect, it } from "vitest";
import { routeForNotification } from "./routes";

describe("routeForNotification", () => {
  it("mensajes y pedidos abren la conversación", () => {
    expect(routeForNotification("message", { conversation_id: "c1" })).toEqual({ pathname: "/chat/[id]", params: { id: "c1" } });
    expect(routeForNotification("order", { conversation_id: "c2" })).toEqual({ pathname: "/chat/[id]", params: { id: "c2" } });
  });
  it("respuestas a solicitudes y favoritas abren su pantalla", () => {
    expect(routeForNotification("wanted_response", { post_id: "p1" })).toEqual({ pathname: "/wanted/[id]", params: { id: "p1" } });
    expect(routeForNotification("favorite_available", { listing_id: "l1" })).toEqual({ pathname: "/listing/[id]", params: { id: "l1" } });
  });
  it("datos incompletos o tipos raros no navegan", () => {
    expect(routeForNotification("message", {})).toBeNull();
    expect(routeForNotification("message", { conversation_id: 5 })).toBeNull();
    expect(routeForNotification("otro", { conversation_id: "c" })).toBeNull();
  });
});
