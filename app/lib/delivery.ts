import { createHmac, timingSafeEqual } from "node:crypto";

const escapeHtml = (v: string) =>
  v
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
export function letter(
  subject: string,
  body: string,
  url: string,
  invoice: boolean,
) {
  const kind = invoice ? "Invoice" : "Contract";
  return `<!doctype html><html lang="en"><body style="background:#f4f6f1;color:#153932;font:16px/1.6 Arial,sans-serif;padding:20px"><div style="margin:auto;max-width:540px;background:white;border:1px solid #dde6dd;border-radius:16px;padding:28px">
<strong style="font: bold 24px Georgia">Settlr</strong><p style="color:#507269">${kind} correspondence</p>
<h1 style="font:28px Georgia;overflow-wrap:anywhere">${escapeHtml(subject)}</h1>
<div style="overflow-wrap:anywhere">${escapeHtml(body).replace(/\r?\n/g, "<br>")}</div>
<p style="margin:30px 0"><a style="background:#165848;color:white;display:inline-block;padding:12px 20px;text-decoration:none;border-radius:8px" href="${escapeHtml(url)}">Review and respond →</a></p>
<p style="font-size:14px;color:#51675f">This private link accepts one response within 14 days. Please don’t forward it. Use the button to reply. This mailbox is unmonitored.</p>
</div></body></html>`;
}

// Keep the exact payload and response link across bounded retries.
export async function sendMail(
  id: string,
  key: string,
  payload: object,
  pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms)),
) {
  const body = JSON.stringify(payload);
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: "Bearer " + key,
          "Content-Type": "application/json",
          "Idempotency-Key": id,
        },
        body,
        signal: AbortSignal.timeout(6500),
      });
      if (
        response.ok ||
        ![408, 429, 500, 502, 503, 504].includes(response.status)
      )
        return response;
      if (attempt === 2) return response;
      const wait = Number(response.headers.get("retry-after") || 0);
      if (!Number.isFinite(wait) || wait > 5) return response;
      await pause(Math.max(wait * 1000, 1000 * (attempt + 1)));
    } catch (error) {
      if (attempt === 2) throw error;
      await pause(1000 * (attempt + 1));
    }
  }
  throw Error("Unconfirmed delivery");
}

export function signed(
  raw: string,
  h: Headers,
  secret: string,
  now = Date.now(),
) {
  const id = h.get("svix-id"),
    ts = h.get("svix-timestamp");
  if (
    !id ||
    !ts ||
    !/^\d+$/.test(ts) ||
    Math.abs(now / 1000 - Number(ts)) > 300 ||
    !secret.startsWith("whsec_")
  )
    return false;
  const key = Buffer.from(secret.slice(6), "base64");
  if (key.length < 16) return false;
  const expected = createHmac("sha256", key)
    .update(id + "." + ts + "." + raw)
    .digest();
  return (h.get("svix-signature") || "").split(" ").some((s) => {
    if (!s.startsWith("v1,")) return false;
    const given = Buffer.from(s.slice(3), "base64");
    return given.length === expected.length && timingSafeEqual(expected, given);
  });
}

export function numberForWA(input: string) {
  const digits = input.replace(/[^0-9]/g, "");
  const value = digits.length === 10 ? "91" + digits : digits;
  return /^[1-9]\d{9,14}$/.test(value) ? value : "";
}
export function waConfig(env: NodeJS.ProcessEnv) {
  const {
    WA_ACCESS_TOKEN: token,
    WA_PHONE_NUMBER_ID: phone,
    WA_TEMPLATE: name,
    WA_LANGUAGE: code,
    WA_GRAPH_VERSION: version,
  } = env;
  if (
    !token ||
    !phone ||
    !/^\d+$/.test(phone) ||
    !name ||
    !/^[a-z0-9_]+$/.test(name) ||
    !code ||
    !/^\w+$/.test(code) ||
    !version ||
    !/^v\d+\.\d+$/.test(version)
  )
    return null;
  return { token, phone, name, code, version };
}
export function waPayload(
  to: string,
  subject: string,
  name: string,
  code: string,
) {
  return {
    messaging_product: "whatsapp",
    to,
    type: "template",
    template: {
      name,
      language: { code },
      components: [
        { type: "body", parameters: [{ type: "text", text: subject }] },
      ],
    },
  };
}
