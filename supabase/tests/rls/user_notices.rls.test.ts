import { beforeAll, describe, expect, it } from "vitest";
import { addMember, asUser, createDb, newCommunity, newUser, publishedListing, type Db } from "../helpers";

let db: Db;
beforeAll(async () => { db = await createDb(); });
const rows = async (u: string, sql: string) => asUser(db, u, async () => (await db.query<any>(sql)).rows);

async function setup() {
  const c = await newCommunity(db);
  const [author, reporter, leader, other] = [await newUser(db), await newUser(db), await newUser(db), await newUser(db)];
  for (const u of [author, reporter, other]) await addMember(db, c, u);
  await addMember(db, c, leader, "leader");
  const listing = await publishedListing(db, author, c, { title: "Dudoso" });
  const report = (await asUser(db, reporter, () => db.query<any>("select public.report_listing($1, 'scam', 'x') as id", [listing]))).rows[0].id as string;
  return { author, reporter, leader, other, report };
}

describe("avisos de moderación al vecino", () => {
  it("advertir crea un aviso que solo ve el vecino advertido, sin datos del denunciante", async () => {
    const { author, reporter, leader, other, report } = await setup();
    await asUser(db, leader, () => db.query("select public.resolve_report($1, 'warn', 'Por favor ajusta tu publicación')", [report]));
    const mine = await rows(author, "select kind, note, listing_title from public.user_notices");
    expect(mine).toEqual([{ kind: "warning", note: "Por favor ajusta tu publicación", listing_title: "Dudoso" }]);
    expect(await rows(reporter, "select id from public.user_notices")).toHaveLength(0);
    expect(await rows(other, "select id from public.user_notices")).toHaveLength(0);
  });

  it("retirar la publicación también avisa; descartar no", async () => {
    const a = await setup();
    await asUser(db, a.leader, () => db.query("select public.resolve_report($1, 'remove_listing', null)", [a.report]));
    expect((await rows(a.author, "select kind from public.user_notices"))[0].kind).toBe("listing_removed");
    const b = await setup();
    await asUser(db, b.leader, () => db.query("select public.resolve_report($1, 'dismiss', null)", [b.report]));
    expect(await rows(b.author, "select id from public.user_notices")).toHaveLength(0);
  });

  it("el vecino marca leído su aviso pero no el de otro, y no puede escribir la tabla", async () => {
    const { author, other, leader, report } = await setup();
    await asUser(db, leader, () => db.query("select public.resolve_report($1, 'warn', null)", [report]));
    const id = (await rows(author, "select id from public.user_notices"))[0].id;
    await asUser(db, other, () => db.query("select public.acknowledge_notice($1)", [id]));
    expect((await rows(author, "select read_at from public.user_notices"))[0].read_at).toBeNull();
    await asUser(db, author, () => db.query("select public.acknowledge_notice($1)", [id]));
    expect((await rows(author, "select read_at from public.user_notices"))[0].read_at).not.toBeNull();
    await expect(asUser(db, author, () => db.query("update public.user_notices set note = 'x'"))).rejects.toThrow(/permission denied/);
  });
});
