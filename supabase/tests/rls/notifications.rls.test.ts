import { beforeAll, describe, expect, it } from "vitest";
import { addMember, asAnon, asUser, createDb, newCommunity, newUser, publishedListing, type Db } from "../helpers";

let db: Db;
beforeAll(async () => { db = await createDb(); });
const call = (u: string, sql: string, p: unknown[] = []) => asUser(db, u, () => db.query<any>(sql, p));
const mine = async (u: string) => (await call(u, "select kind, data, read_at from public.notifications order by id")).rows as any[];

async function setup() {
  const c = await newCommunity(db);
  const [seller, buyer, other] = [await newUser(db), await newUser(db), await newUser(db)];
  for (const u of [seller, buyer, other]) await addMember(db, c, u);
  const listing = await publishedListing(db, seller, c, { title: "Bicicleta aro 26" });
  const conv = (await call(buyer, "select public.start_conversation($1) as id", [listing])).rows[0].id as string;
  return { c, seller, buyer, other, listing, conv };
}

describe("avisos: mensajes", () => {
  it("avisa solo al otro participante, sin el contenido, y agrupa por conversación", async () => {
    const { seller, buyer, other, conv } = await setup();
    await call(buyer, "select public.send_message($1, 'Hola, ¿sigue disponible? mi secreto')", [conv]);
    await call(buyer, "select public.send_message($1, 'Otra vez')", [conv]);
    const n = await mine(seller);
    expect(n).toHaveLength(1);
    expect(n[0].kind).toBe("message");
    expect(JSON.stringify(n[0].data)).not.toMatch(/secreto/);
    expect(await mine(buyer)).toHaveLength(0);
    expect(await mine(other)).toHaveLength(0);
    // al leerlo, un mensaje nuevo vuelve a avisar
    await call(seller, "select public.mark_notifications_read()");
    await call(buyer, "select public.send_message($1, 'Tercero')", [conv]);
    expect((await mine(seller)).filter((x) => !x.read_at)).toHaveLength(1);
  });

  it("respeta las preferencias: con mensajes desactivados no hay aviso", async () => {
    const { seller, buyer, conv } = await setup();
    await call(seller, "select public.set_notification_preferences(false, true, true, true)");
    await call(buyer, "select public.send_message($1, 'Hola')", [conv]);
    expect(await mine(seller)).toHaveLength(0);
  });
});

describe("avisos: pedidos", () => {
  it("cada cambio de estado avisa a la contraparte", async () => {
    const { seller, buyer, listing } = await setup();
    const id = (await call(buyer, "select public.request_order($1, 1, 'cash') as id", [listing])).rows[0].id;
    expect((await mine(seller)).map((x) => x.data.status)).toContain("requested");
    await call(seller, "select public.accept_order($1)", [id]);
    expect((await mine(buyer)).map((x) => x.data.status)).toContain("accepted");
    await call(seller, "select public.mark_order_delivered($1)", [id]);
    expect((await mine(buyer)).map((x) => x.data.status)).toContain("delivered");
    await call(buyer, "select public.confirm_order_received($1)", [id]);
    expect((await mine(seller)).map((x) => x.data.status)).toContain("completed");
  });
});

describe("avisos: favoritas disponibles de nuevo", () => {
  it("avisa a quien la tiene en favoritos cuando vuelve a activa; no al publicarla por primera vez", async () => {
    const { seller, buyer, other, listing } = await setup();
    await call(buyer, "insert into public.favorites (user_id, listing_id, community_id) select auth.uid(), id, community_id from public.listings where id = $1", [listing]);
    await call(seller, "select public.set_listing_status($1, 'paused')", [listing]);
    expect(await mine(buyer)).toHaveLength(0);
    await call(seller, "select public.set_listing_status($1, 'active')", [listing]);
    const n = await mine(buyer);
    expect(n).toHaveLength(1);
    expect(n[0].kind).toBe("favorite_available");
    expect(await mine(other)).toHaveLength(0);
  });
});

describe("tokens, preferencias y permisos", () => {
  it("el token se registra, es propio y no se ve ni se pisa desde otro usuario sin sesión propia", async () => {
    const { seller, buyer } = await setup();
    await call(seller, "select public.register_device_token('ExponentPushToken[abcdefghij]', 'ios')");
    expect((await call(seller, "select token from public.device_tokens")).rows).toHaveLength(1);
    expect((await call(buyer, "select token from public.device_tokens")).rows).toHaveLength(0);
    await call(buyer, "select public.unregister_device_token('ExponentPushToken[abcdefghij]')"); // no borra el ajeno
    expect((await call(seller, "select token from public.device_tokens")).rows).toHaveLength(1);
    await call(seller, "select public.unregister_device_token('ExponentPushToken[abcdefghij]')");
    expect((await call(seller, "select token from public.device_tokens")).rows).toHaveLength(0);
  });

  it("el cliente no puede crear avisos ni escribir tablas; anónimo no accede", async () => {
    const { seller } = await setup();
    await expect(call(seller, "select public.notify($1, 'message', null, '{}')", [seller])).rejects.toThrow(/permission denied/);
    await expect(call(seller, "insert into public.notifications (user_id, kind) values ($1, 'message')", [seller])).rejects.toThrow(/permission denied/);
    await expect(asAnon(db, () => db.query("select * from public.notifications"))).rejects.toThrow(/permission denied/);
    await expect(asAnon(db, () => db.query("select public.register_device_token('ExponentPushToken[abcdefghij]', 'ios')"))).rejects.toThrow(/permission denied/);
  });
});
