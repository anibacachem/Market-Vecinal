import { beforeAll, describe, expect, it } from "vitest";
import { addMember, asAnon, asUser, createDb, newCommunity, newUser, publishedListing, type Db } from "../helpers";

let db: Db;
beforeAll(async () => { db = await createDb(); });

const rows = async (sql: string, p: unknown[] = []) => (await db.query(sql, p)).rows as any[];
const call = (u: string, sql: string, p: unknown[] = []) => asUser(db, u, () => db.query<any>(sql, p));

async function setup(o: { stock?: number | null } = {}) {
  const c = await newCommunity(db);
  const [seller, buyer, other] = [await newUser(db), await newUser(db), await newUser(db)];
  for (const u of [seller, buyer, other]) await addMember(db, c, u);
  const listing = await publishedListing(db, seller, c, { title: "Bicicleta aro 26", stock: o.stock ?? null });
  return { c, seller, buyer, other, listing };
}
const order = async (buyer: string, listing: string, qty = 1) =>
  (await call(buyer, "select public.request_order($1, $2, 'cash') as id", [listing, qty])).rows[0]!.id as string;
const status = async (id: string) => (await rows("select status from public.orders where id = $1", [id]))[0].status;
const listingState = async (id: string) => (await rows("select status, stock from public.listings where id = $1", [id]))[0];

describe("conversaciones y mensajes", () => {
  it("un vecino abre conversación y solo los dos participantes la ven", async () => {
    const { c, seller, buyer, other, listing } = await setup();
    const conv = (await call(buyer, "select public.start_conversation($1) as id", [listing])).rows[0]!.id;
    expect((await call(buyer, "select public.start_conversation($1) as id", [listing])).rows[0]!.id).toBe(conv); // idempotente
    await call(buyer, "select public.send_message($1, 'Hola, ¿sigue disponible?')", [conv]);
    await call(seller, "select public.send_message($1, 'Sí, disponible')", [conv]);
    for (const u of [seller, buyer]) {
      expect(await asUser(db, u, () => rows("select * from public.messages where conversation_id = $1", [conv]))).toHaveLength(2);
    }
    expect(await asUser(db, other, () => rows("select * from public.conversations"))).toHaveLength(0);
    expect(await asUser(db, other, () => rows("select * from public.messages"))).toHaveLength(0);
    await expect(call(other, "select public.send_message($1, 'intruso')", [conv])).rejects.toThrow(/not_found/);
    await expect(asAnon(db, () => rows("select * from public.messages"))).rejects.toThrow(/permission denied/);
    expect(c).toBeTruthy();
  });

  it("no se puede escribir mensajes ni conversaciones directamente", async () => {
    const { c, buyer, listing } = await setup();
    await expect(call(buyer, "insert into public.conversations (community_id, listing_id, buyer_id, seller_id) values ($1,$2,$3,$3)", [c, listing, buyer])).rejects.toThrow(/permission denied/);
    const conv = (await call(buyer, "select public.start_conversation($1) as id", [listing])).rows[0]!.id;
    await expect(call(buyer, "insert into public.messages (conversation_id, community_id, sender_id, body) values ($1,$2,$3,'x')", [conv, c, buyer])).rejects.toThrow(/permission denied/);
    await expect(call(buyer, "update public.messages set body = 'editado'")).rejects.toThrow(/permission denied/);
  });

  it("no se puede conversar sobre la propia publicación ni sobre una de otra comunidad", async () => {
    const { seller, listing } = await setup();
    await expect(call(seller, "select public.start_conversation($1)", [listing])).rejects.toThrow(/own_listing/);
    const c2 = await newCommunity(db);
    const outsider = await newUser(db);
    await addMember(db, c2, outsider);
    await expect(call(outsider, "select public.start_conversation($1)", [listing])).rejects.toThrow(/not_found/);
  });

  it("valida el mensaje y limita el envío masivo", async () => {
    const { buyer, listing } = await setup();
    const conv = (await call(buyer, "select public.start_conversation($1) as id", [listing])).rows[0]!.id;
    await expect(call(buyer, "select public.send_message($1, '   ')", [conv])).rejects.toThrow(/invalid_message/);
    await expect(call(buyer, "select public.send_message($1, $2)", [conv, "x".repeat(2001)])).rejects.toThrow(/invalid_message/);
    for (let i = 0; i < 20; i++) await call(buyer, "select public.send_message($1, $2)", [conv, `m${i}`]);
    await expect(call(buyer, "select public.send_message($1, 'uno más')", [conv])).rejects.toThrow(/rate_limited/);
  });

  it("un miembro revocado pierde acceso a sus conversaciones", async () => {
    const { c, buyer, listing } = await setup();
    const conv = (await call(buyer, "select public.start_conversation($1) as id", [listing])).rows[0]!.id;
    await call(buyer, "select public.send_message($1, 'hola')", [conv]);
    await db.query("update public.memberships set status = 'revoked' where community_id = $1 and user_id = $2", [c, buyer]);
    expect(await asUser(db, buyer, () => rows("select * from public.messages"))).toHaveLength(0);
    await expect(call(buyer, "select public.send_message($1, 'sigo aquí')", [conv])).rejects.toThrow(/forbidden/);
  });

  it("la bandeja muestra contraparte, último mensaje y no leídos", async () => {
    const { seller, buyer, listing } = await setup();
    await call(buyer, "update public.profiles set display_name = 'Camila' where id = $1", [buyer]);
    const conv = (await call(buyer, "select public.start_conversation($1) as id", [listing])).rows[0]!.id;
    await call(buyer, "select public.send_message($1, 'Hola')", [conv]);
    await call(buyer, "select public.send_message($1, '¿Lo reservas?')", [conv]);
    const inbox = await asUser(db, seller, () => rows("select * from public.list_my_conversations()"));
    expect(inbox).toHaveLength(1);
    expect(inbox[0]).toMatchObject({ counterpart_name: "Camila", last_body: "¿Lo reservas?", unread: 2, i_am_seller: true, listing_title: "Bicicleta aro 26" });
    await call(seller, "select public.mark_conversation_read($1)", [conv]);
    expect((await asUser(db, seller, () => rows("select unread from public.list_my_conversations()")))[0].unread).toBe(0);
  });
});

describe("pedidos", () => {
  it("flujo completo: solicitado → aceptado → entregado → confirmado, y publicación vendida", async () => {
    const { seller, buyer, listing } = await setup();
    const o = await order(buyer, listing);
    expect(await status(o)).toBe("requested");
    await call(seller, "select public.accept_order($1)", [o]);
    expect(await listingState(listing)).toMatchObject({ status: "reserved" });
    await call(seller, "select public.mark_order_delivered($1)", [o]);
    await call(buyer, "select public.confirm_order_received($1)", [o]);
    expect(await status(o)).toBe("completed");
    expect(await listingState(listing)).toMatchObject({ status: "sold" });
    const sys = await asUser(db, buyer, () => rows("select body from public.messages where kind = 'system' order by id"));
    expect(sys.map((m) => m.body)).toEqual(["order.requested", "order.accepted", "order.delivered", "order.completed"]);
  });

  it("solo el vendedor acepta/rechaza/entrega y solo el comprador confirma", async () => {
    const { seller, buyer, other, listing } = await setup();
    const o = await order(buyer, listing);
    await expect(call(buyer, "select public.accept_order($1)", [o])).rejects.toThrow(/forbidden/);
    await expect(call(other, "select public.accept_order($1)", [o])).rejects.toThrow(/not_found/);
    await call(seller, "select public.accept_order($1)", [o]);
    await expect(call(buyer, "select public.mark_order_delivered($1)", [o])).rejects.toThrow(/forbidden/);
    await call(seller, "select public.mark_order_delivered($1)", [o]);
    await expect(call(seller, "select public.confirm_order_received($1)", [o])).rejects.toThrow(/forbidden/);
  });

  it("no se puede saltar estados ni escribir pedidos directamente", async () => {
    const { seller, buyer, listing } = await setup();
    const o = await order(buyer, listing);
    await expect(call(seller, "select public.mark_order_delivered($1)", [o])).rejects.toThrow(/invalid_state/);
    await expect(call(buyer, "select public.confirm_order_received($1)", [o])).rejects.toThrow(/invalid_state/);
    await expect(call(buyer, "update public.orders set status = 'completed' where id = $1", [o])).rejects.toThrow(/permission denied/);
    await expect(call(buyer, "delete from public.orders where id = $1", [o])).rejects.toThrow(/permission denied/);
    await expect(call(buyer, "insert into public.orders (community_id, listing_id, conversation_id, buyer_id, seller_id, quantity, currency, payment_method) select community_id, listing_id, id, buyer_id, seller_id, 1, 'CLP', 'cash' from public.conversations limit 1")).rejects.toThrow(/permission denied/);
  });

  it("reglas de creación: no propia, sin duplicados abiertos, solo publicaciones activas", async () => {
    const { seller, buyer, listing, c } = await setup();
    await expect(call(seller, "select public.request_order($1, 1, 'cash')", [listing])).rejects.toThrow(/own_listing/);
    await order(buyer, listing);
    await expect(call(buyer, "select public.request_order($1, 1, 'cash')", [listing])).rejects.toThrow(/order_exists/);
    const paused = await publishedListing(db, seller, c, { title: "Mesa" });
    await call(seller, "select public.set_listing_status($1, 'paused')", [paused]);
    await expect(call(buyer, "select public.request_order($1, 1, 'cash')", [paused])).rejects.toThrow(/listing_unavailable/);
    await expect(call(buyer, "select public.request_order($1, 0, 'cash')", [listing])).rejects.toThrow(/invalid_quantity/);
  });

  it("aislamiento: otra comunidad y miembros revocados no ven ni crean pedidos", async () => {
    const { c, buyer, listing } = await setup();
    const o = await order(buyer, listing);
    const c2 = await newCommunity(db);
    const stranger = await newUser(db);
    await addMember(db, c2, stranger);
    expect(await asUser(db, stranger, () => rows("select * from public.orders"))).toHaveLength(0);
    await expect(call(stranger, "select public.request_order($1, 1, 'cash')", [listing])).rejects.toThrow(/not_found/);
    await expect(call(stranger, "select public.cancel_order($1)", [o])).rejects.toThrow(/not_found/);
    await db.query("update public.memberships set status = 'revoked' where community_id = $1 and user_id = $2", [c, buyer]);
    expect(await asUser(db, buyer, () => rows("select * from public.orders"))).toHaveLength(0);
    await expect(call(buyer, "select public.cancel_order($1)", [o])).rejects.toThrow(/forbidden/);
  });

  it("con stock: acepta descuenta, cancelar devuelve, y el agotamiento es automático", async () => {
    const { seller, buyer, other, listing } = await setup({ stock: 2 });
    const o1 = await order(buyer, listing, 2);
    await expect(call(other, "select public.request_order($1, 3, 'cash')", [listing])).rejects.toThrow(/insufficient_stock/);
    await call(seller, "select public.accept_order($1)", [o1]);
    expect(await listingState(listing)).toMatchObject({ stock: 0, status: "out_of_stock" });
    await expect(call(other, "select public.request_order($1, 1, 'cash')", [listing])).rejects.toThrow(/listing_unavailable/);
    await call(buyer, "select public.cancel_order($1, 'ya no puedo')", [o1]);
    expect(await listingState(listing)).toMatchObject({ stock: 2, status: "active" });
    expect(await status(o1)).toBe("cancelled");
  });

  it("sin stock definido: cancelar un pedido aceptado reactiva la publicación", async () => {
    const { seller, buyer, listing } = await setup();
    const o = await order(buyer, listing);
    await call(seller, "select public.accept_order($1)", [o]);
    await expect(call(seller, "select public.cancel_order($1)", [o])).resolves.toBeTruthy(); // el vendedor puede cancelar uno aceptado
    expect(await listingState(listing)).toMatchObject({ status: "active" });
  });

  it("el vendedor no cancela un pedido solo solicitado (lo rechaza) y un rechazo no toca el inventario", async () => {
    const { seller, buyer, listing } = await setup({ stock: 1 });
    const o = await order(buyer, listing);
    await expect(call(seller, "select public.cancel_order($1)", [o])).rejects.toThrow(/invalid_state/);
    await call(seller, "select public.decline_order($1, 'no disponible')", [o]);
    expect(await status(o)).toBe("rejected");
    expect(await listingState(listing)).toMatchObject({ stock: 1, status: "active" });
    await expect(call(seller, "select public.accept_order($1)", [o])).rejects.toThrow(/invalid_state/);
  });

  it("no se acepta un segundo pedido sobre una pieza única ya reservada", async () => {
    const { seller, buyer, other, listing } = await setup();
    const o1 = await order(buyer, listing);
    const o2 = await order(other, listing);
    await call(seller, "select public.accept_order($1)", [o1]);
    await expect(call(seller, "select public.accept_order($1)", [o2])).rejects.toThrow(/listing_unavailable/);
  });

  it("precio total en unidades menores y moneda de la publicación; gratis fuerza método 'free'", async () => {
    const { c, seller, buyer, other } = await setup();
    const l = await publishedListing(db, seller, c, { title: "Torta", price: 12500, stock: 5 });
    const o = await order(buyer, l, 3);
    expect((await rows("select unit_price_amount::int u, total_amount::int t, currency from public.orders where id = $1", [o]))[0]).toMatchObject({ u: 12500, t: 37500 });
    const free = await publishedListing(db, seller, c, { title: "Regalo", pricing: "free", price: null, type: "donation" });
    const of = (await call(other, "select public.request_order($1, 1, 'transfer') as id", [free])).rows[0]!.id;
    expect((await rows("select payment_method, total_amount::int t from public.orders where id = $1", [of]))[0]).toMatchObject({ payment_method: "free", t: 0 });
  });
});

describe("calificaciones", () => {
  async function completed() {
    const s = await setup();
    const o = await order(s.buyer, s.listing);
    await call(s.seller, "select public.accept_order($1)", [o]);
    await call(s.seller, "select public.mark_order_delivered($1)", [o]);
    await call(s.buyer, "select public.confirm_order_received($1)", [o]);
    return { ...s, o };
  }

  it("ambos califican una vez, solo tras completar; el resumen cuenta ventas completadas", async () => {
    const { seller, buyer, other, listing, o } = await completed();
    await call(buyer, "select public.rate_order($1, 5, 'Excelente')", [o]);
    await call(seller, "select public.rate_order($1, 4)", [o]);
    await expect(call(buyer, "select public.rate_order($1, 1)", [o])).rejects.toThrow(/already_rated/);
    await expect(call(other, "select public.rate_order($1, 5)", [o])).rejects.toThrow(/not_found/);
    await expect(call(buyer, "select public.rate_order($1, 9)", [o])).rejects.toThrow(/invalid_score|check/);
    const sum = (await call(other, "select * from public.user_rating_summary($1)", [seller])).rows[0] as any;
    expect(Number(sum.average)).toBe(5);
    expect(sum.total).toBe(1);
    expect(sum.completed_sales).toBe(1);
    // Un pedido solo solicitado no cuenta como venta ni se puede calificar (regla 9).
    const l2 = await publishedListing(db, seller, (await rows("select community_id from public.orders where id = $1", [o]))[0].community_id, { title: "Otra cosa" });
    const o2 = await order(buyer, l2);
    await expect(call(buyer, "select public.rate_order($1, 5)", [o2])).rejects.toThrow(/invalid_state/);
    expect(((await call(other, "select * from public.user_rating_summary($1)", [seller])).rows[0] as any).completed_sales).toBe(1);
    expect(listing).toBeTruthy();
  });

  it("no se escriben calificaciones directamente y otra comunidad no las ve", async () => {
    const { buyer, seller, o } = await completed();
    await call(buyer, "select public.rate_order($1, 5)", [o]);
    await expect(call(buyer, "insert into public.ratings (order_id, community_id, rater_id, ratee_id, score) select id, community_id, buyer_id, seller_id, 5 from public.orders where id = $1", [o])).rejects.toThrow(/permission denied/);
    const c2 = await newCommunity(db);
    const stranger = await newUser(db);
    await addMember(db, c2, stranger);
    expect(await asUser(db, stranger, () => rows("select * from public.ratings"))).toHaveLength(0);
    expect(((await call(stranger, "select * from public.user_rating_summary($1)", [seller])).rows[0] as any).total).toBe(0);
  });
});

describe("bloqueos", () => {
  it("bloquear corta mensajes y pedidos nuevos, y oculta publicaciones en ambos sentidos", async () => {
    const { c, seller, buyer, listing } = await setup();
    const conv = (await call(buyer, "select public.start_conversation($1) as id", [listing])).rows[0]!.id;
    await call(seller, "select public.block_user($1)", [buyer]);
    await expect(call(buyer, "select public.send_message($1, 'hola')", [conv])).rejects.toThrow(/blocked/);
    await expect(call(seller, "select public.send_message($1, 'hola')", [conv])).rejects.toThrow(/blocked/);
    expect(await asUser(db, buyer, () => rows("select id from public.listings where id = $1", [listing]))).toHaveLength(0);
    expect(await asUser(db, buyer, () => rows("select * from public.search_listings($1, null, null, null, false, 'recent', 20, null, null, null)", [c]))).toHaveLength(0);
    expect(await asUser(db, seller, () => rows("select id from public.listings where id = $1", [listing]))).toHaveLength(1);
    await expect(call(buyer, "select public.request_order($1, 1, 'cash')", [listing])).rejects.toThrow(/not_found|blocked/);
    await call(seller, "select public.unblock_user($1)", [buyer]);
    expect(await asUser(db, buyer, () => rows("select id from public.listings where id = $1", [listing]))).toHaveLength(1);
    await call(buyer, "select public.send_message($1, 'hola de nuevo')", [conv]);
  });

  it("solo se bloquea a quien comparte comunidad; cada quien ve solo sus bloqueos; no se sondean bloqueos ajenos", async () => {
    const { seller, buyer, other } = await setup();
    const stranger = await newUser(db);
    await expect(call(seller, "select public.block_user($1)", [stranger])).rejects.toThrow(/not_found/);
    await expect(call(seller, "select public.block_user($1)", [seller])).rejects.toThrow(/invalid_state/);
    await call(seller, "select public.block_user($1)", [buyer]);
    expect(await asUser(db, seller, () => rows("select * from public.user_blocks"))).toHaveLength(1);
    expect(await asUser(db, buyer, () => rows("select * from public.user_blocks"))).toHaveLength(0);
    expect((await call(other, "select public.users_blocked($1, $2) as b", [seller, buyer])).rows[0]).toMatchObject({ b: false });
    await expect(call(seller, "insert into public.user_blocks (blocker_id, blocked_id) values ($1,$2)", [seller, other])).rejects.toThrow(/permission denied/);
  });
});
