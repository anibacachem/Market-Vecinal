import { beforeAll, describe, expect, it } from "vitest";
import { addMember, asUser, categoryId, createDb, newCommunity, newUser, publishedListing, type Db } from "../helpers";

let db: Db;
beforeAll(async () => { db = await createDb(); });
const call = (u: string, sql: string, p: unknown[] = []) => asUser(db, u, () => db.query<any>(sql, p));

async function setup() {
  const c = await newCommunity(db);
  const [author, viewer] = [await newUser(db), await newUser(db)];
  await addMember(db, c, author);
  await addMember(db, c, viewer);
  return { c, author, viewer };
}

describe("multicategoría", () => {
  it("hasta 2 categorías adicionales del mismo tipo; la búsqueda las encuentra", async () => {
    const { c, author, viewer } = await setup();
    const id = await publishedListing(db, author, c, { title: "Mesa", category: "hogar" });
    const extra = [await categoryId(db, "tecnologia"), await categoryId(db, "ropa")];
    await call(author, "update public.listings set extra_category_ids = $2::uuid[] where id = $1", [id, extra]);
    const search = await call(viewer, "select id from public.search_listings($1, null, $2)", [c, extra[0]]);
    expect(search.rows.map((r: any) => r.id)).toContain(id);
  });

  it("rechaza más de 2, duplicados, la principal repetida y categorías de otro tipo", async () => {
    const { c, author } = await setup();
    const id = await publishedListing(db, author, c, { title: "Silla", category: "hogar" });
    const [t, r, m, food] = [await categoryId(db, "tecnologia"), await categoryId(db, "ropa"), await categoryId(db, "mascotas"), await categoryId(db, "panaderia")];
    const principal = await categoryId(db, "hogar");
    const upd = (ids: string[]) => call(author, "update public.listings set extra_category_ids = $2::uuid[] where id = $1", [id, ids]);
    await expect(upd([t, r, m])).rejects.toThrow(/check|listings_extra_categories_max/);
    await expect(upd([t, t])).rejects.toThrow(/invalid_categories/);
    await expect(upd([principal])).rejects.toThrow(/invalid_categories/);
    await expect(upd([food])).rejects.toThrow(/invalid_categories/);
    await expect(upd([t, r])).resolves.toBeTruthy();
  });

  it("un vecino no puede cambiar las categorías de una publicación ajena", async () => {
    const { c, author, viewer } = await setup();
    const id = await publishedListing(db, author, c, { title: "Lámpara", category: "hogar" });
    const t = await categoryId(db, "tecnologia");
    const res = await call(viewer, "update public.listings set extra_category_ids = $2::uuid[] where id = $1 returning id", [id, [t]]);
    expect(res.rows).toHaveLength(0);
  });
});
