import { test } from "node:test";
import assert from "node:assert/strict";
import { eligible, validResponse } from "../app/lib/message-policy";
test("only compatible responses and valid dates", () => {
  assert.ok(validResponse(true, "promise", "2099-12-11"));
  for (const date of ["2020-01-01", "2099-02-30", ""])
    assert.ok(!validResponse(true, "extension", date));
  assert.ok(validResponse(false, "counter", ""));
  assert.ok(!validResponse(false, "dispute", ""));
  assert.ok(!validResponse(true, "accept", ""));
});
test("pause stale, settled or disputed reminders", () => {
  const m = {
    recipient: "a@example.org",
    client: "1",
    balance: 100,
    action: "reminder",
  };
  const d = {
    email: m.recipient,
    client: "1",
    balance: 100,
    blocked: false,
    hold: false,
  };
  assert.ok(eligible(m, d));
  for (const diff of [
    { email: "other" },
    { client: "2" },
    { balance: 50 },
    { blocked: true },
    { hold: true },
  ])
    assert.ok(!eligible(m, { ...d, ...diff }));
});

import { GET } from "../app/api/messages/route";
test("worker checks authorization, sends once and stores no raw token", async () => {
  const old = global.fetch;
  const original = { ...process.env };
  Object.assign(process.env, {
    CRON_SECRET: "mock",
    NEXT_PUBLIC_SUPABASE_URL: "https://test.invalid",
    SUPABASE_SERVICE_ROLE_KEY: "test",
    MESSAGE_FROM: "test@example.invalid",
    RESEND_API_KEY: "mock",
    MESSAGE_ORIGIN: "https://example.invalid",
  });
  let sent = 0,
    claimed = false,
    accepted = false;
  const m = {
    id: "123",
    client: "abc",
    recipient: "person@example.invalid",
    owner: "u",
    invoice: "i",
    subject: "Invoice",
    body: "hello",
    action: "email",
    balance: 12,
  };
  global.fetch = async (input, init) => {
    const url = String(input);
    const data = JSON.parse(String(init?.body || "{}"));
    if (url.startsWith("https://api.resend.com/")) {
      assert.deepEqual(data.to, [m.recipient]);
      assert.match(
        data.text,
        /https:\/\/example.invalid\/respond#[a-f0-9]{64}/,
      );
      sent++;
      return Response.json({ id: "mock" });
    }
    assert.ok(url.startsWith("https://test.invalid/"));
    if (url.includes("/invoices?"))
      return Response.json([
        {
          client_id: m.client,
          clients: { id: m.client, user_id: m.owner, email: m.recipient },
          amount_due: 12,
          status: "sent",
          invoice_number: m.subject,
        },
      ]);
    if (data.state === "sending") {
      const rows = claimed ? [] : [m];
      claimed = true;
      return Response.json(rows);
    }
    if (data.token_hash) {
      assert.match(data.token_hash, /^[a-f0-9]{64}$/);
      return Response.json({ id: m.id });
    }
    if (data.state === "accepted") accepted = true;
    return Response.json([{ id: m.id }]);
  };
  try {
    assert.equal(
      (await GET(new Request("https://example.invalid"))).status,
      401,
    );
    for (let n = 0; n < 2; n++) {
      const r = await GET(
        new Request("https://example.invalid", {
          headers: { authorization: "Bearer mock" },
        }),
      );
      assert.equal((await r.json()).uncertain, 0);
    }
    assert.equal(sent, 1);
    assert.ok(accepted);
  } finally {
    global.fetch = old;
    process.env = original;
  }
});

import { schedulingAvailable, queueDelayed } from "../app/lib/message-policy";

test("scheduling requires a usable worker credential", () => {
  for (const secret of [undefined, "", " ", "abc\n", "two words"])
    assert.equal(schedulingAvailable(secret), false);
  assert.equal(schedulingAvailable("example-secret"), true);
});

test("only queued messages delayed by at least fifteen minutes need attention", () => {
  const due = "2026-12-22T10:00:00Z";
  const cutoff = Date.parse(due) + 900_000;
  assert.equal(queueDelayed("queued", due, cutoff - 1), false);
  assert.equal(queueDelayed("queued", due, cutoff), true);
  assert.equal(queueDelayed("accepted", due, cutoff), false);
});
