import { beforeAll, describe, expect, it } from "vitest";
import { addMember, asUser, createDb, newCommunity, newUser, publishedListing, type Db } from "../helpers";

let db: Db;
beforeAll(async () => { db = await createDb(); });

describe("búsqueda sin coincidencias", () => {
  it("palabras sin relación no devuelven resultados; los errores de tipeo sí encuentran", async () => {
    const c = await newCommunity(db);
    const [seller, buyer] = [await newUser(db), await newUser(db)];
    await addMember(db, c, seller); await addMember(db, c, buyer);
    await publishedListing(db, seller, c, { title: "Paste de choclo" });
    const search = (q: string) => asUser(db, buyer, async () => (await db.query<any>("select id from public.search_listings($1, $2)", [c, q])).rows.length);
    expect(await search("choclo")).toBe(1);
    expect(await search("pastel de choclo")).toBe(1);
    for (const q of ["bicicleta", "zzzz", "sushi", "xyz"]) expect(await search(q)).toBe(0);
  });
});
