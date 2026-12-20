import { beforeAll, describe, expect, it } from "vitest";
import { addMember, asAnon, asUser, createDb, newCommunity, newUser, publishedListing, type Db } from "../helpers";

let db: Db;
beforeAll(async () => { db = await createDb(); });
const rows = async (u: string, sql: string) => asUser(db, u, async () => (await db.query<any>(sql)).rows);

async function setup() {
  const c = await newCommunity(db);
  const [author, reporter, leader, admin, stranger, platform] = [await newUser(db), await newUser(db), await newUser(db), await newUser(db), await newUser(db), await newUser(db)];
  for (const u of [author, reporter]) await addMember(db, c, u);
  await addMember(db, c, leader, "leader");
  await addMember(db, c, admin, "admin");
  await db.query("insert into public.platform_admins (user_id) values ($1)", [platform]);
  const listing = await publishedListing(db, author, c, { title: "Dudoso" });
  await asUser(db, reporter, () => db.query("select public.report_listing($1, 'scam', 'x')", [listing]));
  return { c, author, reporter, leader, admin, stranger, platform };
}

describe("lectura del panel admin", () => {
  it("el admin de plataforma ve reportes de comunidades donde no es miembro", async () => {
    const { platform, stranger } = await setup();
    expect((await rows(platform, "select id from public.reports")).length).toBeGreaterThan(0);
    expect(await rows(stranger, "select id from public.reports")).toHaveLength(0);
  });

  it("auditoría: plataforma y admin de la comunidad sí; líder, vecino y anónimo no", async () => {
    const { c, leader, admin, author, platform } = await setup();
    await db.query("insert into public.audit_logs (actor_id, action, entity_type, community_id) values ($1,'test','community',$2)", [admin, c]);
    expect((await rows(platform, "select id from public.audit_logs")).length).toBeGreaterThan(0);
    expect((await rows(admin, "select id from public.audit_logs")).length).toBeGreaterThan(0);
    expect(await rows(leader, "select id from public.audit_logs")).toHaveLength(0);
    expect(await rows(author, "select id from public.audit_logs")).toHaveLength(0);
    await expect(asAnon(db, async () => (await db.query("select * from public.audit_logs")).rows)).rejects.toThrow(/permission denied/);
  });

  it("nadie escribe en auditoría desde el cliente", async () => {
    const { c, platform } = await setup();
    await expect(asUser(db, platform, () => db.query("insert into public.audit_logs (action, entity_type, community_id) values ('x','y',$1)", [c]))).rejects.toThrow(/permission denied/);
  });
});
