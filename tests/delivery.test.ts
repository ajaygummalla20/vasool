import { test } from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import {
  letter,
  sendMail,
  signed,
  waConfig,
  numberForWA,
  waPayload,
} from "../app/lib/delivery";

test("mail escapes client content and preserves the private fragment", () => {
  const html = letter(
    "<svg>",
    'hi\n<script>alert("x")</script>',
    "https://example.invalid/respond#123",
    true,
  );
  assert.doesNotMatch(html, /<script|<svg/);
  assert.match(html, /respond#123/);
  assert.match(html, /hi<br>/);
});
test("temporary errors reuse the payload and key; permanent failures stop", async () => {
  const old = global.fetch;
  const requests: string[] = [];
  try {
    global.fetch = async (_, init) => {
      requests.push(
        String(init?.body) + new Headers(init?.headers).get("Idempotency-Key"),
      );
      if (requests.length === 1) throw Error("timeout");
      return new Response(null, {
        status: [0, 0, 429, 200, 422][requests.length],
      });
    };
    const send = () =>
      sendMail("only-once", "mock", { text: "same link" }, async () => {});
    assert.equal((await send()).status, 200);
    assert.equal(requests.length, 3);
    assert.equal(new Set(requests).size, 1);
    assert.equal((await send()).status, 422);
    assert.equal(requests.length, 4);
  } finally {
    global.fetch = old;
  }
});
test("reject modified or stale webhook payloads", () => {
  const key = Buffer.alloc(32, 1),
    secret = "whsec_" + key.toString("base64");
  const raw = "{}",
    ts = "1700000000";
  const h = new Headers({
    "svix-id": "example",
    "svix-timestamp": ts,
    "svix-signature":
      "v1," +
      createHmac("sha256", key)
        .update("example." + ts + "." + raw)
        .digest("base64"),
  });
  assert.ok(signed(raw, h, secret, +ts * 1000));
  assert.ok(!signed("bad", h, secret, +ts * 1000));
  assert.ok(!signed(raw, h, secret, +ts * 1000 + 301000));
});
test("WhatsApp defaults off and sends only template parameters", () => {
  assert.equal(waConfig({} as NodeJS.ProcessEnv), null);
  assert.equal(numberForWA("98765 43210"), "919876543210");
  assert.equal(numberForWA("123"), "");
  assert.equal(
    waPayload("919876543210", "INV1", "notice", "en").template.components[0]
      .parameters[0].text,
    "INV1",
  );
});
