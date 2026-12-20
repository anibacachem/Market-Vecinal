import { beforeAll, describe, expect, it } from "vitest";
import {
  addMember, asAnon, asUser, createDb, makeInvite, newCommunity, newUser, type Db,
} from "../helpers";

let db: Db;
beforeAll(async () => {
  db = await createDb();
});

const rows = async (sql: string, params: unknown[] = []) => (await db.query(sql, params)).rows as any[];

describe("aislamiento entre comunidades", () => {
  it("un miembro solo ve su comunidad, no la de otra", async () => {
    const [c1, c2] = [await newCommunity(db, { name: "C1" }), await newCommunity(db, { name: "C2" })];
    const u1 = await newUser(db);
    await addMember(db, c1, u1);
    const seen = await asUser(db, u1, () => rows("select id from public.communities"));
    expect(seen.map((r) => r.id)).toEqual([c1]);
    expect(seen.map((r) => r.id)).not.toContain(c2);
  });

  it("no ve las membresías de otra comunidad aunque pida el id directamente", async () => {
    const [c1, c2] = [await newCommunity(db), await newCommunity(db)];
    const [u1, u2] = [await newUser(db), await newUser(db)];
    await addMember(db, c1, u1);
    const m2 = await addMember(db, c2, u2);
    const direct = await asUser(db, u1, () => rows("select * from public.memberships where id = $1", [m2]));
    expect(direct).toHaveLength(0);
  });

  it("un líder de C1 no puede crear invitaciones ni aprobar en C2", async () => {
    const [c1, c2] = [await newCommunity(db, { requiresApproval: true }), await newCommunity(db, { requiresApproval: true })];
    const [leader, applicant] = [await newUser(db), await newUser(db)];
    await addMember(db, c1, leader, "leader");
    const pending = await addMember(db, c2, applicant, "member", "pending");
    await expect(asUser(db, leader, () => db.query("select public.create_invite($1)", [c2]))).rejects.toThrow(/forbidden/);
    await expect(asUser(db, leader, () => db.query("select public.decide_membership($1, true)", [pending]))).rejects.toThrow(/forbidden/);
  });

  it("el rol anónimo no accede a ninguna tabla", async () => {
    await newCommunity(db);
    await expect(asAnon(db, () => rows("select * from public.communities"))).rejects.toThrow(/permission denied/);
    await expect(asAnon(db, () => rows("select * from public.profiles"))).rejects.toThrow(/permission denied/);
    await expect(asAnon(db, () => db.query("select public.redeem_invite('X')"))).rejects.toThrow(/permission denied/);
  });
});

describe("el cliente no puede escribir membresías ni privilegios", () => {
  it("no puede insertar una membresía directamente", async () => {
    const c = await newCommunity(db);
    const u = await newUser(db);
    await expect(
      asUser(db, u, () =>
        db.query("insert into public.memberships (community_id, user_id, status) values ($1,$2,'active')", [c, u]),
      ),
    ).rejects.toThrow(/permission denied/);
  });

  it("no puede auto-promoverse ni cambiar su estado", async () => {
    const c = await newCommunity(db);
    const u = await newUser(db);
    const m = await addMember(db, c, u);
    await expect(
      asUser(db, u, () => db.query("update public.memberships set role = 'admin' where id = $1", [m])),
    ).rejects.toThrow(/permission denied/);
    await expect(
      asUser(db, u, () => db.query("update public.memberships set status = 'active' where id = $1", [m])),
    ).rejects.toThrow(/permission denied/);
    await expect(asUser(db, u, () => db.query("select public.set_membership_role($1,'admin')", [m]))).rejects.toThrow(/forbidden/);
  });

  it("no puede hacerse administrador de plataforma", async () => {
    const u = await newUser(db);
    await expect(asUser(db, u, () => db.query("insert into public.platform_admins (user_id) values ($1)", [u]))).rejects.toThrow(/permission denied/);
    const flag = await asUser(db, u, () => rows("select public.is_platform_admin() as a"));
    expect(flag[0].a).toBe(false);
  });

  it("un admin de comunidad no puede cambiar plan ni estado, solo campos permitidos", async () => {
    const c = await newCommunity(db);
    const a = await newUser(db);
    await addMember(db, c, a, "admin");
    await expect(asUser(db, a, () => db.query("update public.communities set plan = 'tier_300' where id = $1", [c]))).rejects.toThrow(/permission denied/);
    await expect(asUser(db, a, () => db.query("update public.communities set status = 'archived' where id = $1", [c]))).rejects.toThrow(/permission denied/);
    await asUser(db, a, () => db.query("update public.communities set requires_approval = true where id = $1", [c]));
    const r = await rows("select requires_approval from public.communities where id = $1", [c]);
    expect(r[0].requires_approval).toBe(true);
  });

  it("un miembro común no puede editar la comunidad", async () => {
    const c = await newCommunity(db);
    const u = await newUser(db);
    await addMember(db, c, u);
    await asUser(db, u, () => db.query("update public.communities set requires_approval = true where id = $1", [c]));
    const r = await rows("select requires_approval from public.communities where id = $1", [c]);
    expect(r[0].requires_approval).toBe(false); // RLS filtró la fila: 0 filas afectadas
  });

  it("invite_attempts y platform_admins no son legibles por el cliente", async () => {
    const u = await newUser(db);
    for (const t of ["invite_attempts", "platform_admins"]) {
      await expect(asUser(db, u, () => rows(`select * from public.${t}`))).rejects.toThrow(/permission denied/);
    }
  });

  it("audit_logs: un usuario común no ve ninguna fila (solo plataforma y admins; ver admin_read.rls.test.ts)", async () => {
    const u = await newUser(db);
    expect(await asUser(db, u, () => rows("select * from public.audit_logs"))).toHaveLength(0);
  });
});

describe("canje de invitaciones", () => {
  it("con código válido y sin aprobación: queda activo (auto-aprobación)", async () => {
    const c = await newCommunity(db);
    const admin = await newUser(db);
    await addMember(db, c, admin, "admin");
    const { code } = await makeInvite(db, admin, c);
    const u = await newUser(db);
    const r = await asUser(db, u, () => rows("select public.redeem_invite($1) as r", [code]));
    expect(r[0].r.status).toBe("active");
    const seen = await asUser(db, u, () => rows("select id from public.communities"));
    expect(seen.map((x) => x.id)).toContain(c);
  });

  it("acepta el código con minúsculas, espacios o guiones distintos", async () => {
    const c = await newCommunity(db);
    const admin = await newUser(db);
    await addMember(db, c, admin, "admin");
    const { code } = await makeInvite(db, admin, c);
    const u = await newUser(db);
    const sloppy = ` ${code.toLowerCase().replace(/-/g, " ")} `;
    const r = await asUser(db, u, () => rows("select public.redeem_invite($1) as r", [sloppy]));
    expect(r[0].r.status).toBe("active");
  });

  it("si la comunidad exige aprobación: queda pendiente y aún no ve la comunidad completa", async () => {
    const c = await newCommunity(db, { requiresApproval: true });
    const leader = await newUser(db);
    await addMember(db, c, leader, "leader");
    const { code } = await makeInvite(db, leader, c);
    const u = await newUser(db);
    const r = await asUser(db, u, () => rows("select public.redeem_invite($1) as r", [code]));
    expect(r[0].r.status).toBe("pending");
    const active = await asUser(db, u, () => rows("select public.is_active_member($1) as a", [c]));
    expect(active[0].a).toBe(false);
  });

  it("el líder aprueba y entonces el usuario pasa a activo; un miembro común no puede aprobar", async () => {
    const c = await newCommunity(db, { requiresApproval: true });
    const [leader, member, applicant] = [await newUser(db), await newUser(db), await newUser(db)];
    await addMember(db, c, leader, "leader");
    await addMember(db, c, member, "member");
    const { code } = await makeInvite(db, leader, c);
    const r = await asUser(db, applicant, () => rows("select public.redeem_invite($1) as r", [code]));
    const mid = r[0].r.membership_id;
    await expect(asUser(db, member, () => db.query("select public.decide_membership($1, true)", [mid]))).rejects.toThrow(/forbidden/);
    await asUser(db, leader, () => db.query("select public.decide_membership($1, true)", [mid]));
    const active = await asUser(db, applicant, () => rows("select public.is_active_member($1) as a", [c]));
    expect(active[0].a).toBe(true);
  });

  it("un código inexistente, vencido, revocado o agotado se rechaza con el mismo error genérico", async () => {
    const c = await newCommunity(db);
    const admin = await newUser(db);
    await addMember(db, c, admin, "admin");
    const expired = await makeInvite(db, admin, c);
    await db.query("update public.community_invites set expires_at = now() - interval '1 minute' where id = $1", [expired.id]);
    const revoked = await makeInvite(db, admin, c);
    await asUser(db, admin, () => db.query("select public.revoke_invite($1)", [revoked.id]));
    const full = await makeInvite(db, admin, c, { maxUses: 1 });
    await asUser(db, await newUser(db), () => db.query("select public.redeem_invite($1)", [full.code]));

    for (const code of ["ZZZZ-ZZZZ-ZZZZ", expired.code, revoked.code, full.code]) {
      const u = await newUser(db);
      const r = await asUser(db, u, () => rows("select public.redeem_invite($1) as r", [code]));
      expect(r[0].r).toEqual({ error: "invalid_invite" });
    }
  });

  it("respeta el límite de usos y no cuenta dos veces al mismo usuario", async () => {
    const c = await newCommunity(db);
    const admin = await newUser(db);
    await addMember(db, c, admin, "admin");
    const { code, id } = await makeInvite(db, admin, c, { maxUses: 5 });
    const u = await newUser(db);
    await asUser(db, u, () => db.query("select public.redeem_invite($1)", [code]));
    await asUser(db, u, () => db.query("select public.redeem_invite($1)", [code])); // reintento
    const inv = await rows("select uses from public.community_invites where id = $1", [id]);
    expect(inv[0].uses).toBe(1);
  });

  it("bloquea tras 5 intentos fallidos aunque luego se use un código válido", async () => {
    const c = await newCommunity(db);
    const admin = await newUser(db);
    await addMember(db, c, admin, "admin");
    const { code } = await makeInvite(db, admin, c);
    const attacker = await newUser(db);
    for (let i = 0; i < 5; i++) {
      const r = await asUser(db, attacker, () => rows("select public.redeem_invite($1) as r", [`BAD${i}`]));
      expect(r[0].r).toEqual({ error: "invalid_invite" });
    }
    await expect(asUser(db, attacker, () => db.query("select public.redeem_invite($1)", [code]))).rejects.toThrow(/too_many_attempts/);
  });

  it("una membresía revocada no puede reingresar con un código", async () => {
    const c = await newCommunity(db);
    const admin = await newUser(db);
    await addMember(db, c, admin, "admin");
    const { code } = await makeInvite(db, admin, c);
    const u = await newUser(db);
    const r = await asUser(db, u, () => rows("select public.redeem_invite($1) as r", [code]));
    await asUser(db, admin, () => db.query("select public.revoke_membership($1, 'mudanza')", [r[0].r.membership_id]));
    const again = await asUser(db, u, () => rows("select public.redeem_invite($1) as r", [code]));
    expect(again[0].r).toEqual({ error: "membership_blocked" });
  });

  it("no se puede canjear en una comunidad suspendida", async () => {
    const c = await newCommunity(db);
    const admin = await newUser(db);
    await addMember(db, c, admin, "admin");
    const { code } = await makeInvite(db, admin, c);
    await db.query("update public.communities set status = 'suspended' where id = $1", [c]);
    const r = await asUser(db, await newUser(db), () => rows("select public.redeem_invite($1) as r", [code]));
    expect(r[0].r).toEqual({ error: "invalid_invite" });
  });
});

describe("invitaciones: confidencialidad", () => {
  it("el código nunca se guarda en claro y solo líderes/admins ven las invitaciones", async () => {
    const c = await newCommunity(db);
    const [admin, member, outsider] = [await newUser(db), await newUser(db), await newUser(db)];
    await addMember(db, c, admin, "admin");
    await addMember(db, c, member, "member");
    const { code } = await makeInvite(db, admin, c);
    const stored = await rows("select code_hash from public.community_invites where community_id = $1", [c]);
    expect(JSON.stringify(stored)).not.toContain(code.replace(/-/g, ""));
    expect(await asUser(db, admin, () => rows("select id from public.community_invites where community_id = $1", [c]))).toHaveLength(1);
    expect(await asUser(db, member, () => rows("select id from public.community_invites where community_id = $1", [c]))).toHaveLength(0);
    expect(await asUser(db, outsider, () => rows("select id from public.community_invites where community_id = $1", [c]))).toHaveLength(0);
  });

  it("un miembro común no puede crear invitaciones", async () => {
    const c = await newCommunity(db);
    const m = await newUser(db);
    await addMember(db, c, m, "member");
    await expect(asUser(db, m, () => db.query("select public.create_invite($1)", [c]))).rejects.toThrow(/forbidden/);
  });
});

describe("revocación y salida", () => {
  it("una membresía revocada pierde el acceso a la comunidad de inmediato", async () => {
    const c = await newCommunity(db);
    const [admin, u] = [await newUser(db), await newUser(db)];
    await addMember(db, c, admin, "admin");
    const m = await addMember(db, c, u);
    expect((await asUser(db, u, () => rows("select id from public.communities"))).length).toBe(1);
    await asUser(db, admin, () => db.query("select public.revoke_membership($1)", [m]));
    expect(await asUser(db, u, () => rows("select id from public.communities"))).toHaveLength(0);
    expect((await asUser(db, u, () => rows("select public.is_active_member($1) as a", [c])))[0].a).toBe(false);
  });

  it("un líder no puede revocar a un admin ni a otro líder; un admin no se revoca a sí mismo", async () => {
    const c = await newCommunity(db);
    const [admin, leader1, leader2] = [await newUser(db), await newUser(db), await newUser(db)];
    const mAdmin = await addMember(db, c, admin, "admin");
    await addMember(db, c, leader1, "leader");
    const mLeader2 = await addMember(db, c, leader2, "leader");
    await expect(asUser(db, leader1, () => db.query("select public.revoke_membership($1)", [mAdmin]))).rejects.toThrow(/forbidden/);
    await expect(asUser(db, leader1, () => db.query("select public.revoke_membership($1)", [mLeader2]))).rejects.toThrow(/forbidden/);
    await expect(asUser(db, admin, () => db.query("select public.revoke_membership($1)", [mAdmin]))).rejects.toThrow(/use_leave_community/);
  });

  it("el usuario puede salir y deja de tener acceso", async () => {
    const c = await newCommunity(db);
    const u = await newUser(db);
    await addMember(db, c, u);
    await asUser(db, u, () => db.query("select public.leave_community($1)", [c]));
    expect(await asUser(db, u, () => rows("select id from public.communities"))).toHaveLength(0);
  });

  it("las acciones quedan auditadas", async () => {
    const c = await newCommunity(db);
    const admin = await newUser(db);
    await addMember(db, c, admin, "admin");
    await makeInvite(db, admin, c);
    const log = await rows("select action from public.audit_logs where community_id = $1", [c]);
    expect(log.map((l) => l.action)).toContain("invite.created");
  });
});

describe("perfiles", () => {
  it("se crea un perfil automáticamente al registrarse", async () => {
    const u = await newUser(db);
    expect(await rows("select id from public.profiles where id = $1", [u])).toHaveLength(1);
  });

  it("solo se ven perfiles de personas con las que se comparte una comunidad activa", async () => {
    const c = await newCommunity(db);
    const [a, b, stranger] = [await newUser(db), await newUser(db), await newUser(db)];
    await addMember(db, c, a);
    await addMember(db, c, b);
    const visible = await asUser(db, a, () => rows("select id from public.profiles where id in ($1,$2)", [b, stranger]));
    expect(visible.map((p) => p.id)).toEqual([b]);
  });

  it("un usuario solo edita su propio perfil y solo campos permitidos", async () => {
    const [a, b] = [await newUser(db), await newUser(db)];
    await asUser(db, a, () => db.query("update public.profiles set display_name = 'Ana' where id = $1", [a]));
    await asUser(db, a, () => db.query("update public.profiles set display_name = 'Hack' where id = $1", [b]));
    expect((await rows("select display_name from public.profiles where id = $1", [b]))[0].display_name).toBe("");
    await expect(asUser(db, a, () => db.query("update public.profiles set id = gen_random_uuid() where id = $1", [a]))).rejects.toThrow(/permission denied/);
  });
});
