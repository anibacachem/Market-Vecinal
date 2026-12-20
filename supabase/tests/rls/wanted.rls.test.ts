import { beforeAll, describe, expect, it } from "vitest";
import { addMember, asUser, createDb, newCommunity, newUser, publishedListing, type Db } from "../helpers";

let db: Db;
beforeAll(async () => { db = await createDb(); });
const call = (u: string, sql: string, p: unknown[] = []) => asUser(db, u, () => db.query<any>(sql, p));

async function setup() {
  const c = await newCommunity(db);
  const [author, vendor, other, outsider, leader] = [await newUser(db), await newUser(db), await newUser(db), await newUser(db), await newUser(db)];
  for (const u of [author, vendor, other]) await addMember(db, c, u);
  await addMember(db, c, leader, "leader");
  const post = (await call(author, "select public.create_wanted($1, 'Busco quien cuide mi perro', 'Este fin de semana') as id", [c])).rows[0].id as string;
  return { c, author, vendor, other, outsider, leader, post };
}

describe("Estoy buscando", () => {
  it("lo ven los miembros de la comunidad y no los de afuera", async () => {
    const { vendor, outsider, post } = await setup();
    expect((await call(vendor, "select id from public.wanted_posts where id = $1", [post])).rows).toHaveLength(1);
    expect((await call(outsider, "select id from public.wanted_posts where id = $1", [post])).rows).toHaveLength(0);
  });

  it("responder: avisa al autor; las respuestas solo las ven autor y quien responde; una por vecino", async () => {
    const { c, author, vendor, other, post } = await setup();
    const listing = await publishedListing(db, vendor, c, { title: "Paseo de perros" });
    await call(vendor, "select public.respond_wanted($1, 'Yo puedo, mira mi servicio', $2)", [post, listing]);
    expect((await call(author, "select message from public.wanted_responses")).rows).toHaveLength(1);
    expect((await call(vendor, "select message from public.wanted_responses")).rows).toHaveLength(1);
    expect((await call(other, "select message from public.wanted_responses")).rows).toHaveLength(0);
    expect((await call(author, "select kind from public.notifications")).rows[0].kind).toBe("wanted_response");
    await expect(call(vendor, "select public.respond_wanted($1, 'otra vez')", [post])).rejects.toThrow(/already_responded/);
  });

  it("reglas: no se responde lo propio, ni con una publicación ajena, ni a una solicitud cerrada", async () => {
    const { c, author, vendor, other, post } = await setup();
    await expect(call(author, "select public.respond_wanted($1, 'yo mismo')", [post])).rejects.toThrow(/own_content/);
    const foreign = await publishedListing(db, other, c, { title: "Ajena" });
    await expect(call(vendor, "select public.respond_wanted($1, 'hola', $2)", [post, foreign])).rejects.toThrow(/invalid_listing/);
    await expect(call(vendor, "select public.set_wanted_status($1, 'resolved')", [post])).rejects.toThrow(/not_found/); // solo el autor
    await call(author, "select public.set_wanted_status($1, 'resolved')", [post]);
    await expect(call(vendor, "select public.respond_wanted($1, 'tarde')", [post])).rejects.toThrow(/invalid_state/);
  });

  it("anti-spam: máximo 3 solicitudes abiertas por vecino", async () => {
    const { c, author } = await setup(); // ya tiene 1
    await call(author, "select public.create_wanted($1, 'Segunda cosa', null)", [c]);
    await call(author, "select public.create_wanted($1, 'Tercera cosa', null)", [c]);
    await expect(call(author, "select public.create_wanted($1, 'Cuarta cosa', null)", [c])).rejects.toThrow(/limit_reached/);
  });

  it("un vecino bloqueado no ve la solicitud", async () => {
    const { author, other, post } = await setup();
    await call(other, "select public.block_user($1)", [author]);
    expect((await call(other, "select id from public.wanted_posts where id = $1", [post])).rows).toHaveLength(0);
  });
});

describe("miembros para líderes", () => {
  it("el líder ve miembros con nombre, el vecino común no puede; el cliente no escribe", async () => {
    const { c, leader, other } = await setup();
    const list = (await call(leader, "select * from public.list_community_members($1)", [c])).rows;
    expect(list.length).toBeGreaterThanOrEqual(4);
    expect(Object.keys(list[0])).not.toContain("email");
    await expect(call(other, "select * from public.list_community_members($1)", [c])).rejects.toThrow(/forbidden/);
    await expect(call(other, "insert into public.wanted_posts (community_id, author_id, title) values ($1, $2, 'x yz')", [c, other])).rejects.toThrow(/permission denied/);
  });
});
