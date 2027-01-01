import { test } from "node:test";
import assert from "node:assert/strict";
import { collectionGroups, collectionHold } from "../app/lib/collection-queue";
import { indiaDate } from "../app/lib/invoice-status";
import { eligible } from "../app/lib/message-policy";
import { readAllRows } from "../app/lib/read-all-rows";

const now = "2027-01-01";
const row = (
  id: string,
  promised_on: string | null,
  collection_blocker: string | null = null,
) => ({
  id,
  promised_on,
  collection_blocker,
  due_date: "2026-12-01",
  amount_due: "18.75",
});
test("a blocker takes priority and open balances belong to one group", () => {
  const groups = collectionGroups(
    [
      row("a", now, "Missing PO"),
      row("b", now),
      row("c", null),
      row("d", "2026-12-30"),
      row("e", "2027-02-01"),
      row("f", "2026-12-25"),
    ],
    now,
  );
  assert.deepEqual(
    groups.map((g) => [g.key, g.rows.map((i) => i.id), g.amount]),
    [
      ["blocked", ["a"], 18.75],
      ["missed", ["f", "d"], 37.5],
      ["today", ["b"], 18.75],
      ["due", ["c"], 18.75],
      ["future", ["e"], 18.75],
    ],
  );
});
test("pause includes the entire promised day in India", () => {
  const plan = row("a", now);
  assert.ok(collectionHold(plan, indiaDate(new Date("2027-01-01T18:29:59Z"))));
  assert.ok(!collectionHold(plan, indiaDate(new Date("2027-01-01T18:30:00Z"))));
  assert.ok(collectionHold(row("b", null, "Missing PO"), now));
});
const m = {
  recipient: "test@example.org",
  client: "a",
  balance: 18750,
  action: "email",
};
const d = {
  email: m.recipient,
  client: "a",
  balance: 18750,
  blocked: false,
  hold: true,
};
test("queued emails and reminders pause even if created before the blocker", () => {
  assert.equal(eligible(m, d), false);
  assert.equal(eligible({ ...m, action: "reminder" }, d, true), false);
  assert.equal(eligible(m, d, true), true);
  assert.equal(eligible(m, { ...d, hold: false }), true);
});
test("manual review never bypasses stale balances, changed clients or closed invoices", () => {
  for (const changes of [
    { balance: 10 },
    { client: "b" },
    { email: "other@example.org" },
    { blocked: true },
  ])
    assert.equal(eligible(m, { ...d, ...changes }, true), false);
});
test("short pages still load the last collection plan", async () => {
  const results = [{ id: "1" }, { id: "2" }];
  const page = (cursor = "") => ({
    order: () => ({
      limit: async () => ({
        data: results.filter((r) => r.id > cursor).slice(0, 1),
        error: null,
      }),
    }),
  });
  assert.deepEqual(
    await readAllRows(() => ({ ...page(), gt: (_, cursor) => page(cursor) })),
    results,
  );
});
