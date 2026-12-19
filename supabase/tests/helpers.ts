import { PGlite } from "@electric-sql/pglite";
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { randomUUID } from "node:crypto";

const here = dirname(fileURLToPath(import.meta.url));

/** Crea una base Postgres en memoria con el stub de Supabase y todas las migraciones. */
export async function createDb(): Promise<PGlite> {
  const db = new PGlite();
  await db.exec(readFileSync(join(here, "setup/supabase_stub.sql"), "utf8"));
  const dir = join(here, "../migrations");
  for (const f of readdirSync(dir).filter((n) => n.endsWith(".sql")).sort()) {
    await db.exec(readFileSync(join(dir, f), "utf8"));
  }
  return db;
}

export type Db = PGlite;

/** Ejecuta `fn` como un usuario autenticado de Supabase (rol `authenticated` + JWT sub). */
export async function asUser<T>(db: Db, uid: string, fn: () => Promise<T>): Promise<T> {
  await db.exec(`set role authenticated; select set_config('request.jwt.claim.sub', '${uid}', false);`);
  try {
    return await fn();
  } finally {
    await db.exec(`reset role; select set_config('request.jwt.claim.sub', '', false);`);
  }
}

/** Ejecuta `fn` como rol anónimo (sin sesión). */
export async function asAnon<T>(db: Db, fn: () => Promise<T>): Promise<T> {
  await db.exec(`set role anon; select set_config('request.jwt.claim.sub', '', false);`);
  try {
    return await fn();
  } finally {
    await db.exec(`reset role;`);
  }
}

export async function newUser(db: Db, email?: string): Promise<string> {
  const id = randomUUID();
  await db.query("insert into auth.users (id, email) values ($1, $2)", [id, email ?? `${id}@test.local`]);
  return id;
}

export async function newCommunity(
  db: Db,
  opts: { name?: string; requiresApproval?: boolean; status?: string } = {},
): Promise<string> {
  const id = randomUUID();
  await db.query(
    "insert into public.communities (id, name, status, requires_approval) values ($1, $2, $3::public.community_status, $4)",
    [id, opts.name ?? "Edificio Test", opts.status ?? "active", opts.requiresApproval ?? false],
  );
  return id;
}

export async function addMember(
  db: Db,
  community: string,
  user: string,
  role: "member" | "leader" | "admin" = "member",
  status = "active",
): Promise<string> {
  const r = await db.query<{ id: string }>(
    "insert into public.memberships (community_id, user_id, role, status) values ($1,$2,$3::public.membership_role,$4::public.membership_status) returning id",
    [community, user, role, status],
  );
  return r.rows[0]!.id;
}

/** Crea una invitación como `actor` (debe ser líder/admin) y devuelve el código en claro. */
export async function makeInvite(
  db: Db,
  actor: string,
  community: string,
  opts: { ttlHours?: number; maxUses?: number } = {},
): Promise<{ code: string; id: string }> {
  const r = await asUser(db, actor, () =>
    db.query<{ r: { code: string; invite_id: string } }>(
      "select public.create_invite($1, $2, $3) as r",
      [community, opts.ttlHours ?? 168, opts.maxUses ?? 50],
    ),
  );
  return { code: r.rows[0]!.r.code, id: r.rows[0]!.r.invite_id };
}
