import { beforeAll, describe, expect, it } from "vitest";
import { addMember, asAnon, asUser, createDb, newCommunity, newUser, publishedListing, type Db } from "../helpers";

let db: Db;
beforeAll(async () => { db = await createDb(); });
const rows = async (sql: string, p: unknown[] = []) => (await db.query(sql, p)).rows as any[];
const call = (u: string, sql: string, p: unknown[] = []) => asUser(db, u, () => db.query<any>(sql, p));

async function setup() {
  const c = await newCommunity(db);
  const [author, reporter, bystander, leader] = [await newUser(db), await newUser(db), await newUser(db), await newUser(db)];
  for (const u of [author, reporter, bystander]) await addMember(db, c, u);
  await addMember(db, c, leader, "leader");
  const listing = await publishedListing(db, author, c, { title: "Producto dudoso" });
  return { c, author, reporter, bystander, leader, listing };
}
const report = async (u: string, listing: string) =>
  (await call(u, "select public.report_listing($1, 'scam', 'parece estafa') as id", [listing])).rows[0]!.id as string;

describe("reportes", () => {
  it("un vecino reporta una publicación y guarda evidencia; los demás no ven el reporte", async () => {
    const { reporter, bystander, listing } = await setup();
    const id = await report(reporter, listing);
    const own = await asUser(db, reporter, () => rows("select snapshot, status from public.reports where id = $1", [id]));
    expect(own[0].status).toBe("open");
    expect(own[0].snapshot.title).toBe("Producto dudoso");
    expect(await asUser(db, bystander, () => rows("select * from public.reports"))).toHaveLength(0);
    await expect(asAnon(db, () => rows("select * from public.reports"))).rejects.toThrow(/permission denied/);
  });

  it("no se reporta lo propio, ni dos veces, ni contenido de otra comunidad; el cliente no inserta reportes", async () => {
    const { author, reporter, listing, c } = await setup();
    await expect(call(author, "select public.report_listing($1, 'spam')", [listing])).rejects.toThrow(/own_content/);
    await report(reporter, listing);
    await expect(report(reporter, listing)).rejects.toThrow(/already_reported/);
    const c2 = await newCommunity(db);
    const stranger = await newUser(db);
    await addMember(db, c2, stranger);
    await expect(call(stranger, "select public.report_listing($1, 'spam')", [listing])).rejects.toThrow(/not_found/);
    await expect(call(reporter, "insert into public.reports (community_id, reporter_id, target_type, reason) values ($1,$2,'listing','spam')", [c, reporter])).rejects.toThrow(/permission denied/);
  });

  it("reportar un mensaje exige ser participante y adjunta el contexto", async () => {
    const { author, reporter, bystander, listing } = await setup();
    const conv = (await call(reporter, "select public.start_conversation($1) as id", [listing])).rows[0]!.id;
    await call(reporter, "select public.send_message($1, 'Hola')", [conv]);
    const mid = (await call(author, "select public.send_message($1, 'Mensaje abusivo') as id", [conv])).rows[0]!.id;
    await expect(call(bystander, "select public.report_message($1, 'harassment')", [mid])).rejects.toThrow(/not_found/);
    await expect(call(author, "select public.report_message($1, 'harassment')", [mid])).rejects.toThrow(/own_content/);
    const rid = (await call(reporter, "select public.report_message($1, 'harassment') as id", [mid])).rows[0]!.id;
    const snap = (await rows("select snapshot from public.reports where id = $1", [rid]))[0].snapshot;
    expect(snap.context.map((m: any) => m.body)).toEqual(["Hola", "Mensaje abusivo"]);
  });

  it("reportar a un usuario solo si es miembro activo de la comunidad indicada", async () => {
    const { c, author, reporter } = await setup();
    await call(reporter, "select public.report_user($1, $2, 'harassment')", [author, c]);
    const outsider = await newUser(db);
    await expect(call(reporter, "select public.report_user($1, $2, 'harassment')", [outsider, c])).rejects.toThrow(/not_found/);
  });

  it("límite diario de reportes por usuario", async () => {
    const { c, author, reporter } = await setup();
    for (let i = 0; i < 20; i++) {
      const l = await publishedListing(db, author, c, { title: `Item ${i}` });
      await report(reporter, l);
    }
    const extra = await publishedListing(db, author, c, { title: "Uno más" });
    await expect(report(reporter, extra)).rejects.toThrow(/rate_limited/);
  });
});

describe("resolución", () => {
  it("el líder ve los reportes de su comunidad y puede retirar la publicación; queda auditado", async () => {
    const { leader, reporter, bystander, author, listing } = await setup();
    const id = await report(reporter, listing);
    expect(await asUser(db, leader, () => rows("select * from public.reports"))).toHaveLength(1);
    await expect(call(bystander, "select public.resolve_report($1, 'dismiss')", [id])).rejects.toThrow(/forbidden/);
    await call(leader, "select public.resolve_report($1, 'remove_listing', 'incumple normas')", [id]);
    expect((await rows("select status from public.listings where id = $1", [listing]))[0].status).toBe("rejected");
    expect(await asUser(db, bystander, () => rows("select id from public.listings where id = $1", [listing]))).toHaveLength(0);
    expect((await rows("select status, resolved_by from public.reports where id = $1", [id]))[0]).toMatchObject({ status: "actioned", resolved_by: leader });
    expect(await asUser(db, leader, () => rows("select action from public.moderation_actions"))).toEqual([{ action: "remove_listing" }]);
    await expect(call(leader, "select public.resolve_report($1, 'dismiss')", [id])).rejects.toThrow(/invalid_state/);
    expect(author).toBeTruthy();
  });

  it("revocar al miembro desde un reporte quita su acceso; descartar no cambia nada", async () => {
    const { c, leader, reporter, author, listing } = await setup();
    const id = await report(reporter, listing);
    await call(leader, "select public.resolve_report($1, 'revoke_member', 'reincidente')", [id]);
    expect((await rows("select status from public.memberships where community_id = $1 and user_id = $2", [c, author]))[0].status).toBe("revoked");
    const other = await publishedListing(db, reporter, c, { title: "Otra" });
    const l2 = await newUser(db);
    await addMember(db, c, l2);
    const id2 = (await call(l2, "select public.report_listing($1, 'spam') as id", [other])).rows[0]!.id;
    await call(leader, "select public.resolve_report($1, 'dismiss')", [id2]);
    expect((await rows("select status from public.listings where id = $1", [other]))[0].status).toBe("active");
  });

  it("un líder de otra comunidad no ve ni resuelve; un líder no resuelve reportes sobre sí mismo", async () => {
    const { c, reporter, leader, listing } = await setup();
    const id = await report(reporter, listing);
    const c2 = await newCommunity(db);
    const foreign = await newUser(db);
    await addMember(db, c2, foreign, "leader");
    expect(await asUser(db, foreign, () => rows("select * from public.reports"))).toHaveLength(0);
    await expect(call(foreign, "select public.resolve_report($1, 'dismiss')", [id])).rejects.toThrow(/forbidden/);
    const lead2Listing = await publishedListing(db, leader, c, { title: "Del líder" });
    const rid = await report(reporter, lead2Listing);
    await expect(call(leader, "select public.resolve_report($1, 'dismiss')", [rid])).rejects.toThrow(/forbidden/);
  });
});
