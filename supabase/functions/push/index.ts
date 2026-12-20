// Edge Function `push`: envía la notificación push de un aviso (tabla notifications) vía Expo.
// La invoca la base de datos con un secreto compartido; no la llama la app. Sin contenido de mensajes.
import { createClient } from "npm:@supabase/supabase-js@2";

type Notif = { id: number; user_id: string; kind: string; data: Record<string, string> };

const ORDER_TEXT: Record<string, [string, string]> = {
  requested: ["Nuevo pedido", "Te pidieron «{t}»."],
  accepted: ["Pedido aceptado", "Aceptaron tu pedido de «{t}»."],
  rejected: ["Pedido rechazado", "No pudieron aceptar tu pedido de «{t}»."],
  delivered: ["Pedido entregado", "Confirma que recibiste «{t}»."],
  completed: ["Pedido completado", "Se completó el pedido de «{t}»."],
  cancelled: ["Pedido cancelado", "Cancelaron el pedido de «{t}»."],
};

function compose(n: Notif): { title: string; body: string } {
  const d = n.data ?? {};
  switch (n.kind) {
    case "message": return { title: "Nuevo mensaje", body: d.sender_name ? `${d.sender_name} te escribió.` : "Tienes un mensaje nuevo." };
    case "order": {
      const [title, body] = ORDER_TEXT[d.status] ?? ["Actualización de pedido", "Tu pedido «{t}» cambió."];
      return { title, body: body.replace("{t}", d.listing_title ?? "tu pedido") };
    }
    case "wanted_response": return { title: "Respondieron tu solicitud", body: `Hay una respuesta a «${d.post_title ?? "tu solicitud"}».` };
    case "favorite_available": return { title: "Tu favorita está disponible", body: `«${d.listing_title ?? "Una publicación"}» volvió a estar disponible.` };
    default: return { title: "Nuva", body: "Tienes una novedad." };
  }
}

Deno.serve(async (req) => {
  const expected = Deno.env.get("PUSH_WEBHOOK_SECRET");
  if (!expected || req.headers.get("x-webhook-secret") !== expected) return new Response("forbidden", { status: 403 });
  let id: number | undefined;
  try { id = (await req.json()).id; } catch { return new Response("bad request", { status: 400 }); }
  if (typeof id !== "number") return new Response("bad request", { status: 400 });

  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const { data: n } = await db.from("notifications").select("id, user_id, kind, data").eq("id", id).maybeSingle();
  if (!n) return Response.json({ sent: 0, reason: "not_found" });
  const { data: tokens } = await db.from("device_tokens").select("token").eq("user_id", n.user_id);
  const list = (tokens ?? []).map((t) => t.token as string);
  if (list.length === 0) return Response.json({ sent: 0, reason: "no_tokens" });

  const { title, body } = compose(n as Notif);
  const payload = list.map((to) => ({ to, title, body, sound: "default", data: { kind: n.kind, ...(n.data ?? {}) } }));
  const res = await fetch("https://exp.host/--/api/v2/push/send", {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(payload),
  });
  const json = await res.json().catch(() => ({}));
  const tickets: Array<{ status: string; details?: { error?: string } }> = json.data ?? [];

  // Tokens inválidos o dados de baja: se eliminan para no insistir.
  const dead = list.filter((_, i) => tickets[i]?.status === "error" && tickets[i]?.details?.error === "DeviceNotRegistered");
  if (dead.length) await db.from("device_tokens").delete().in("token", dead);
  const ok = tickets.filter((t) => t.status === "ok").length;
  await db.from("notifications").update({ pushed_at: new Date().toISOString() }).eq("id", id);
  return Response.json({ sent: ok, failed: tickets.length - ok, removed: dead.length });
});
