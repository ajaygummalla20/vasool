import { createAdminClient } from "@/app/lib/supabase-server";
import { signed } from "@/app/lib/delivery";

export async function POST(req: Request) {
  const secret = process.env.RESEND_WEBHOOK_SECRET;
  if (!secret) return new Response(null, { status: 503 });
  const raw = await req.text();
  if (!signed(raw, req.headers, secret))
    return new Response(null, { status: 401 });
  let event;
  try {
    event = JSON.parse(raw);
  } catch {
    return new Response(null, { status: 400 });
  }
  const states = new Map([
    ["email.delivered", "delivered"],
    ["email.bounced", "bounced"],
    ["email.failed", "failed"],
    ["email.complained", "complained"],
    ["email.delivery_delayed", "delayed"],
  ]);
  const delivery = states.get(event?.type);
  if (!delivery) return new Response(null, { status: 204 });
  const id = event?.data?.email_id;
  if (typeof id !== "string" || !id) return new Response(null, { status: 400 });
  const db = createAdminClient();
  if (!db) return new Response(null, { status: 503 });
  // Tags let us distinguish early callbacks from other applications using this domain.
  const tag = event.data.tags?.settlr_id;
  const { data, error } = await db
    .from("client_messages")
    .select("id")
    .eq("channel", "email")
    .eq("provider_id", id)
    .maybeSingle();
  if (error || (!data && tag)) return new Response(null, { status: 503 });
  if (data) {
    const allowed =
      delivery === "delayed"
        ? "delivery.is.null"
        : delivery === "delivered"
          ? "delivery.is.null,delivery.eq.delayed"
          : "delivery.is.null,delivery.eq.delayed,delivery.eq.delivered";
    const result = await db
      .from("client_messages")
      .update({ delivery })
      .eq("id", data.id)
      .or(allowed);
    if (result.error) return new Response(null, { status: 503 });
  }
  return new Response(null, { status: 204 });
}
