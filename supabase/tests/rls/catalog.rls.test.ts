import { beforeAll, describe, expect, it } from "vitest";
import {
  addMember, addPhoto, asAnon, asUser, categoryId, createDb, createListing, newCommunity, newUser,
  publish, publishedListing, type Db,
} from "../helpers";
import { randomUUID } from "node:crypto";

let db: Db;
beforeAll(async () => {
  db = await createDb();
});
const rows = async (sql: string, params: unknown[] = []) => (await db.query(sql, params)).rows as any[];

async function setup(opts: { approval?: boolean } = {}) {
  const c = await newCommunity(db, { requiresApproval: opts.approval });
  const [author, neighbor] = [await newUser(db), await newUser(db)];
  await addMember(db, c, author);
  await addMember(db, c, neighbor);
  return { c, author, neighbor };
}
const search = (u: string, c: string, args: Record<string, unknown> = {}) =>
  asUser(db, u, () =>
    rows(
      `select * from public.search_listings($1, $2, $3, $4::public.listing_type, $5, $6, $7, $8, $9, $10)`,
      [c, args.q ?? null, args.category ?? null, args.type ?? null, args.today ?? false, args.sort ?? "recent",
        args.limit ?? 20, args.afterPub ?? null, args.afterPrice ?? null, args.afterId ?? null],
    ),
  );

describe("categorías", () => {
  it("las ven los autenticados, no los anónimos, y tienen traducción es-CL", async () => {
    const u = await newUser(db);
    const r = await asUser(db, u, () => rows("select c.slug, t.name from public.categories c join public.category_translations t on t.category_id = c.id where t.locale = 'es-CL' and c.slug = 'panaderia'"));
    expect(r[0].name).toBe("Panadería");
    await expect(asAnon(db, () => rows("select * from public.categories"))).rejects.toThrow(/permission denied/);
  });
});

describe("aislamiento del catálogo", () => {
  it("un vecino ve la publicación; otra comunidad no, ni por id directo", async () => {
    const { c, author, neighbor } = await setup();
    const other = await newCommunity(db);
    const outsider = await newUser(db);
    await addMember(db, other, outsider);
    const id = await publishedListing(db, author, c);
    expect(await asUser(db, neighbor, () => rows("select id from public.listings where id = $1", [id]))).toHaveLength(1);
    expect(await asUser(db, outsider, () => rows("select id from public.listings where id = $1", [id]))).toHaveLength(0);
    expect(await asUser(db, outsider, () => rows("select id from public.listing_media where listing_id = $1", [id]))).toHaveLength(0);
  });

  it("un borrador solo lo ve su autor", async () => {
    const { c, author, neighbor } = await setup();
    const id = await createListing(db, author, c);
    expect(await asUser(db, author, () => rows("select id from public.listings where id = $1", [id]))).toHaveLength(1);
    expect(await asUser(db, neighbor, () => rows("select id from public.listings where id = $1", [id]))).toHaveLength(0);
  });

  it("no se puede publicar en una comunidad ajena ni a nombre de otro", async () => {
    const { c, author, neighbor } = await setup();
    const other = await newCommunity(db);
    const cat = await categoryId(db, "hogar");
    const ins = (community: string, as: string) =>
      asUser(db, author, () => db.query(
        "insert into public.listings (community_id, author_id, category_id, type, title, pricing, price_amount) values ($1,$2,$3,'used','Mesa usada','fixed',5000)",
        [community, as, cat]));
    await expect(ins(other, author)).rejects.toThrow(/row-level security/);
    await expect(ins(c, neighbor)).rejects.toThrow(/row-level security/);
  });

  it("anónimo no accede al catálogo", async () => {
    await expect(asAnon(db, () => rows("select * from public.listings"))).rejects.toThrow(/permission denied/);
    await expect(asAnon(db, () => rows("select * from public.favorites"))).rejects.toThrow(/permission denied/);
  });

  it("el autor no puede fijar estado, fechas, comunidad ni autor por su cuenta", async () => {
    const { c, author } = await setup();
    const id = await createListing(db, author, c);
    for (const col of ["status = 'active'", "published_at = now()", "expires_at = now() + interval '90 days'", "community_id = gen_random_uuid()", "author_id = gen_random_uuid()", "available_until = now() + interval '1 day'"]) {
      await expect(asUser(db, author, () => db.query(`update public.listings set ${col} where id = $1`, [id]))).rejects.toThrow(/permission denied/);
    }
    const cat = await categoryId(db, "hogar");
    await expect(asUser(db, author, () => db.query("insert into public.listings (community_id, author_id, category_id, type, title, status, pricing, price_amount) values ($1,$2,$3,'used','Hack','active','fixed',1)", [c, author, cat]))).rejects.toThrow(/permission denied/);
  });

  it("un vecino no puede editar la publicación de otro", async () => {
    const { c, author, neighbor } = await setup();
    const id = await publishedListing(db, author, c);
    await asUser(db, neighbor, () => db.query("update public.listings set title = 'Hackeada' where id = $1", [id]));
    expect((await rows("select title from public.listings where id = $1", [id]))[0].title).not.toBe("Hackeada");
    await expect(asUser(db, neighbor, () => db.query("select public.set_listing_status($1, 'paused')", [id]))).rejects.toThrow(/not_found/);
    await expect(asUser(db, neighbor, () => db.query("select public.renew_listing($1)", [id]))).rejects.toThrow(/not_found/);
  });
});

describe("publicar", () => {
  it("exige foto en productos, pero no en servicios", async () => {
    const { c, author } = await setup();
    const prod = await createListing(db, author, c);
    await expect(publish(db, author, prod)).rejects.toThrow(/photo_required/);
    const svc = await createListing(db, author, c, { category: "reparaciones", type: "service", pricing: "quote" });
    await publish(db, author, svc);
    expect((await rows("select status from public.listings where id = $1", [svc]))[0].status).toBe("active");
  });

  it("comida exige ingredientes y alérgenos declarados", async () => {
    const { c, author } = await setup();
    const id = await createListing(db, author, c, { category: "comida-preparada", type: "prepared_food", title: "Empanadas de pino" });
    await addPhoto(db, author, c, id);
    await expect(publish(db, author, id)).rejects.toThrow(/food_declaration_required/);
    await asUser(db, author, () => db.query(`update public.listings set attributes = '{"ingredients":"harina, pino","allergens_declared":true}'::jsonb where id = $1`, [id]));
    await publish(db, author, id);
    expect((await rows("select status, expires_at > now() as ok from public.listings where id = $1", [id]))[0]).toEqual({ status: "active", ok: true });
  });

  it("reglas de precio: fijo > 0, gratis sin monto, donación gratis", async () => {
    const { c, author } = await setup();
    await expect(createListing(db, author, c, { pricing: "fixed", price: 0 })).rejects.toThrow(/check/);
    await expect(createListing(db, author, c, { pricing: "free", price: 500 })).rejects.toThrow(/check/);
    await expect(createListing(db, author, c, { type: "donation", pricing: "fixed", price: 500 })).rejects.toThrow(/check/);
    await createListing(db, author, c, { type: "donation", pricing: "free", price: null });
  });

  it("la moneda se toma de la comunidad", async () => {
    const { c, author } = await setup();
    const id = await createListing(db, author, c);
    expect((await rows("select currency from public.listings where id = $1", [id]))[0].currency.trim()).toBe("CLP");
  });
});

describe("ciclo de vida", () => {
  it("pausada deja de ser visible para vecinos y reactivar la devuelve", async () => {
    const { c, author, neighbor } = await setup();
    const id = await publishedListing(db, author, c);
    await asUser(db, author, () => db.query("select public.set_listing_status($1, 'paused')", [id]));
    expect(await search(neighbor, c)).toHaveLength(0);
    expect(await asUser(db, neighbor, () => rows("select id from public.listings where id = $1", [id]))).toHaveLength(0);
    await asUser(db, author, () => db.query("select public.set_listing_status($1, 'active')", [id]));
    expect((await search(neighbor, c)).map((r) => r.id)).toContain(id);
  });

  it("rechaza transiciones inválidas", async () => {
    const { c, author } = await setup();
    const draft = await createListing(db, author, c);
    await expect(asUser(db, author, () => db.query("select public.set_listing_status($1, 'active')", [draft]))).rejects.toThrow(/invalid_state/);
    const id = await publishedListing(db, author, c);
    await asUser(db, author, () => db.query("select public.set_listing_status($1, 'archived')", [id]));
    await expect(asUser(db, author, () => db.query("select public.set_listing_status($1, 'active')", [id]))).rejects.toThrow(/invalid_state/);
    for (const s of ["rejected", "expired", "pending_review", "draft"]) {
      const other = await publishedListing(db, author, c);
      await expect(asUser(db, author, () => db.query("select public.set_listing_status($1, $2::public.listing_status)", [other, s]))).rejects.toThrow(/invalid_state/);
    }
  });

  it("stock 0 → agotada y no aparece disponible; reponer la reactiva", async () => {
    const { c, author, neighbor } = await setup();
    const id = await publishedListing(db, author, c, { stock: 3 });
    await asUser(db, author, () => db.query("update public.listings set stock = 0 where id = $1", [id]));
    expect((await rows("select status from public.listings where id = $1", [id]))[0].status).toBe("out_of_stock");
    expect(await search(neighbor, c)).toHaveLength(0);
    await expect(asUser(db, author, () => db.query("select public.set_listing_status($1, 'active')", [id]))).rejects.toThrow(/out_of_stock/);
    await asUser(db, author, () => db.query("update public.listings set stock = 5 where id = $1", [id]));
    expect((await rows("select status from public.listings where id = $1", [id]))[0].status).toBe("active");
    expect((await search(neighbor, c)).map((r) => r.id)).toContain(id);
  });

  it("una publicación vencida no se ve; la tarea de expiración solo la ejecuta el servidor; renovar la reactiva", async () => {
    const { c, author, neighbor } = await setup();
    const id = await publishedListing(db, author, c);
    await db.query("update public.listings set expires_at = now() - interval '1 hour' where id = $1", [id]);
    expect(await asUser(db, neighbor, () => rows("select id from public.listings where id = $1", [id]))).toHaveLength(0);
    expect(await search(neighbor, c)).toHaveLength(0);
    await expect(asUser(db, author, () => db.query("select public.expire_listings()"))).rejects.toThrow(/permission denied/);
    await db.exec("set role service_role");
    const n = await db.query<{ expire_listings: number }>("select public.expire_listings()");
    await db.exec("reset role");
    expect(n.rows[0]!.expire_listings).toBeGreaterThanOrEqual(1);
    expect((await rows("select status from public.listings where id = $1", [id]))[0].status).toBe("expired");
    await asUser(db, author, () => db.query("select public.renew_listing($1)", [id]));
    expect((await rows("select status from public.listings where id = $1", [id]))[0].status).toBe("active");
    expect((await search(neighbor, c)).map((r) => r.id)).toContain(id);
  });

  it("un borrador se puede borrar; una publicada no", async () => {
    const { c, author } = await setup();
    const draft = await createListing(db, author, c);
    await asUser(db, author, () => db.query("delete from public.listings where id = $1", [draft]));
    expect(await rows("select 1 from public.listings where id = $1", [draft])).toHaveLength(0);
    const pub = await publishedListing(db, author, c);
    await asUser(db, author, () => db.query("delete from public.listings where id = $1", [pub]));
    expect(await rows("select 1 from public.listings where id = $1", [pub])).toHaveLength(1);
  });

  it("al perder la membresía se pierde el acceso al catálogo propio y ajeno", async () => {
    const { c, author, neighbor } = await setup();
    const id = await publishedListing(db, author, c);
    await db.query("update public.memberships set status = 'revoked' where community_id = $1 and user_id = $2", [c, neighbor]);
    expect(await asUser(db, neighbor, () => rows("select id from public.listings"))).toHaveLength(0);
    await expect(search(neighbor, c)).rejects.toThrow(/forbidden/);
    await db.query("update public.memberships set status = 'revoked' where community_id = $1 and user_id = $2", [c, author]);
    await asUser(db, author, () => db.query("update public.listings set title = 'Sigo editando' where id = $1", [id]));
    expect((await rows("select title from public.listings where id = $1", [id]))[0].title).not.toBe("Sigo editando");
    await expect(asUser(db, author, () => db.query("select public.set_listing_status($1, 'paused')", [id]))).rejects.toThrow(/forbidden/);
  });
});

describe("búsqueda", () => {
  it("ignora acentos, plurales y errores de tipeo razonables", async () => {
    const { c, author, neighbor } = await setup();
    const cafe = await publishedListing(db, author, c, { title: "Café de grano" });
    const emp = await publishedListing(db, author, c, { title: "Empanadas de pino", category: "comida-preparada", type: "prepared_food", attributes: { ingredients: "pino", allergens_declared: true } });
    await publishedListing(db, author, c, { title: "Bicicleta de montaña" });
    const ids = async (q: string) => (await search(neighbor, c, { q })).map((r) => r.id);
    expect(await ids("cafe")).toEqual([cafe]);
    expect(await ids("CAFÉ")).toEqual([cafe]);
    expect(await ids("empanada")).toEqual([emp]);
    expect(await ids("empandas")).toEqual([emp]);
    expect(await ids("montana")).toHaveLength(1);
    expect(await ids("zzzzzz")).toHaveLength(0);
  });

  it("los comodines % y _ no coinciden con todo", async () => {
    const { c, author, neighbor } = await setup();
    await publishedListing(db, author, c, { title: "Silla gamer" });
    expect(await search(neighbor, c, { q: "%" })).toHaveLength(0);
    expect(await search(neighbor, c, { q: "_" })).toHaveLength(0);
  });

  it("filtra por categoría, tipo y 'disponible hoy'", async () => {
    const { c, author, neighbor } = await setup();
    const a = await publishedListing(db, author, c, { title: "Mesa", category: "hogar", type: "used" });
    const b = await publishedListing(db, author, c, { title: "Clase de guitarra", category: "clases", type: "service", pricing: "fixed" });
    expect((await search(neighbor, c, { category: await categoryId(db, "clases") })).map((r) => r.id)).toEqual([b]);
    expect((await search(neighbor, c, { type: "used" })).map((r) => r.id)).toEqual([a]);
    expect(await search(neighbor, c, { today: true })).toHaveLength(0);
    const until = await asUser(db, author, () => rows("select public.set_available_today($1, true) as u", [b]));
    expect(new Date(until[0].u).getTime()).toBeGreaterThan(Date.now());
    expect(new Date(until[0].u).getTime()).toBeLessThanOrEqual(Date.now() + 25 * 3600 * 1000);
    expect((await search(neighbor, c, { today: true })).map((r) => r.id)).toEqual([b]);
    await asUser(db, author, () => db.query("select public.set_available_today($1, false)", [b]));
    expect(await search(neighbor, c, { today: true })).toHaveLength(0);
  });

  it("'disponible hoy' solo en publicaciones activas y del autor", async () => {
    const { c, author, neighbor } = await setup();
    const id = await publishedListing(db, author, c);
    await expect(asUser(db, neighbor, () => db.query("select public.set_available_today($1, true)", [id]))).rejects.toThrow(/not_found/);
    await asUser(db, author, () => db.query("select public.set_listing_status($1, 'paused')", [id]));
    await expect(asUser(db, author, () => db.query("select public.set_available_today($1, true)", [id]))).rejects.toThrow(/invalid_state/);
  });

  it("pagina por cursor sin repetir ni saltar resultados (recientes)", async () => {
    const { c, author, neighbor } = await setup();
    const created: string[] = [];
    for (let i = 0; i < 5; i++) created.push(await publishedListing(db, author, c, { title: `Artículo ${i}` }));
    const seen: string[] = [];
    let cursor: any = {};
    for (let page = 0; page < 5; page++) {
      const r = await search(neighbor, c, { limit: 2, ...cursor });
      if (!r.length) break;
      seen.push(...r.map((x) => x.id));
      const last = r[r.length - 1];
      cursor = { afterPub: last.published_at, afterId: last.id };
    }
    expect(seen).toHaveLength(5);
    expect(new Set(seen).size).toBe(5);
    expect(seen).toEqual([...created].reverse());
  });

  it("ordena por precio ascendente con cursor", async () => {
    const { c, author, neighbor } = await setup();
    const prices = [30000, 5000, 20000, 5000];
    for (const [i, p] of prices.entries()) await publishedListing(db, author, c, { title: `Item ${i}`, price: p });
    const seen: number[] = [];
    let cursor: any = {};
    for (let page = 0; page < 4; page++) {
      const r = await search(neighbor, c, { sort: "price_asc", limit: 3, ...cursor });
      if (!r.length) break;
      seen.push(...r.map((x) => Number(x.price_amount)));
      const last = r[r.length - 1];
      cursor = { afterPrice: last.price_amount, afterId: last.id };
    }
    expect(seen).toEqual([5000, 5000, 20000, 30000]);
  });

  it("no se puede buscar en una comunidad ajena", async () => {
    const { c, author } = await setup();
    const outsider = await newUser(db);
    await publishedListing(db, author, c);
    await expect(search(outsider, c)).rejects.toThrow(/forbidden/);
  });
});

describe("favoritos", () => {
  it("guarda y quita; solo los propios; exige membresía activa", async () => {
    const { c, author, neighbor } = await setup();
    const id = await publishedListing(db, author, c);
    await asUser(db, neighbor, () => db.query("insert into public.favorites (user_id, listing_id, community_id) values ($1,$2,$3)", [neighbor, id, c]));
    expect(await asUser(db, neighbor, () => rows("select * from public.favorites"))).toHaveLength(1);
    expect(await asUser(db, author, () => rows("select * from public.favorites"))).toHaveLength(0);
    await expect(asUser(db, author, () => db.query("insert into public.favorites (user_id, listing_id, community_id) values ($1,$2,$3)", [neighbor, id, c]))).rejects.toThrow(/row-level security/);
    await db.query("update public.memberships set status = 'revoked' where community_id = $1 and user_id = $2", [c, neighbor]);
    expect(await asUser(db, neighbor, () => rows("select * from public.favorites"))).toHaveLength(0);
  });

  it("no se puede guardar una publicación de otra comunidad ni un borrador ajeno", async () => {
    const { c, author, neighbor } = await setup();
    const other = await newCommunity(db);
    const stranger = await newUser(db);
    await addMember(db, other, stranger);
    const id = await publishedListing(db, author, c);
    const draft = await createListing(db, author, c);
    await expect(asUser(db, stranger, () => db.query("insert into public.favorites (user_id, listing_id, community_id) values ($1,$2,$3)", [stranger, id, other]))).rejects.toThrow();
    await expect(asUser(db, stranger, () => db.query("insert into public.favorites (user_id, listing_id, community_id) values ($1,$2,$3)", [stranger, id, c]))).rejects.toThrow(/row-level security/);
    await expect(asUser(db, neighbor, () => db.query("insert into public.favorites (user_id, listing_id, community_id) values ($1,$2,$3)", [neighbor, draft, c]))).rejects.toThrow(/row-level security/);
  });
});

describe("fotos", () => {
  it("solo el autor agrega fotos; máximo 8; la ruta debe corresponder a la publicación", async () => {
    const { c, author, neighbor } = await setup();
    const id = await createListing(db, author, c);
    await expect(addPhoto(db, neighbor, c, id)).rejects.toThrow(/row-level security/);
    for (let i = 0; i < 8; i++) await addPhoto(db, author, c, id, i % 8);
    await expect(addPhoto(db, author, c, id, 0)).rejects.toThrow(/too_many_photos/);
    const id2 = await createListing(db, author, c);
    await expect(asUser(db, author, () => db.query("insert into public.listing_media (listing_id, community_id, path) values ($1,$2,$3)", [id2, c, `${c}/${randomUUID()}/x.jpg`]))).rejects.toThrow(/check/);
  });

  it("las políticas de Storage respetan comunidad y autoría", async () => {
    const { c, author, neighbor } = await setup();
    const other = await newCommunity(db);
    const outsider = await newUser(db);
    await addMember(db, other, outsider);
    const id = await createListing(db, author, c);
    const name = `${c}/${id}/${randomUUID()}.jpg`;
    const ins = (u: string, n: string, bucket = "listing-media") =>
      asUser(db, u, () => db.query("insert into storage.objects (bucket_id, name, owner) values ($1,$2,$3)", [bucket, n, u]));
    await ins(author, name);
    await expect(ins(neighbor, `${c}/${id}/${randomUUID()}.jpg`)).rejects.toThrow(/row-level security/);
    await expect(ins(outsider, `${c}/${id}/${randomUUID()}.jpg`)).rejects.toThrow(/row-level security/);
    await expect(ins(author, `${other}/${id}/${randomUUID()}.jpg`)).rejects.toThrow(/row-level security/);
    await expect(ins(author, `no-es-uuid/${id}/x.jpg`)).rejects.toThrow(/row-level security/);
    expect(await asUser(db, neighbor, () => rows("select name from storage.objects where name = $1", [name]))).toHaveLength(1);
    expect(await asUser(db, outsider, () => rows("select name from storage.objects where name = $1", [name]))).toHaveLength(0);
    expect(await asAnon(db, () => rows("select name from storage.objects where name = $1", [name]))).toHaveLength(0);
    await asUser(db, neighbor, () => db.query("delete from storage.objects where name = $1", [name]));
    expect(await rows("select name from storage.objects where name = $1", [name])).toHaveLength(1);
    await asUser(db, author, () => db.query("delete from storage.objects where name = $1", [name]));
    expect(await rows("select name from storage.objects where name = $1", [name])).toHaveLength(0);
  });
});

describe("eliminación de cuenta", () => {
  it("borra los datos del usuario y deja intactos los de los demás", async () => {
    const { c, author, neighbor } = await setup();
    const mine = await publishedListing(db, author, c);
    const theirs = await publishedListing(db, neighbor, c);
    await asUser(db, author, () => db.query("insert into public.favorites (user_id, listing_id, community_id) values ($1,$2,$3)", [author, theirs, c]));
    await asUser(db, author, () => db.query("select public.delete_my_account()"));
    for (const [table, col] of [["auth.users", "id"], ["public.profiles", "id"], ["public.memberships", "user_id"], ["public.listings", "author_id"], ["public.favorites", "user_id"]] as const) {
      expect(await rows(`select 1 from ${table} where ${col} = $1`, [author])).toHaveLength(0);
    }
    expect(await rows("select 1 from public.listings where id = $1", [mine])).toHaveLength(0);
    expect(await rows("select 1 from public.listings where id = $1", [theirs])).toHaveLength(1);
    expect((await rows("select count(*)::int as n from public.audit_logs where action = 'account.deleted'"))[0].n).toBeGreaterThanOrEqual(1);
  });

  it("requiere sesión", async () => {
    await expect(asAnon(db, () => db.query("select public.delete_my_account()"))).rejects.toThrow(/permission denied/);
  });
});
