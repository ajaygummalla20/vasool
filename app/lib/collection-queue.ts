type Plan = {
  promised_on: string | null;
  collection_blocker: string | null;
};
export function collectionHold(plan: Plan, today: string) {
  return Boolean(
    plan.collection_blocker || (plan.promised_on && plan.promised_on >= today),
  );
}

export const sections = [
  ["blocked", "Resolve a blocker"],
  ["missed", "Promised date passed"],
  ["today", "Promised today"],
  ["due", "Due for follow-up"],
  ["future", "Upcoming promises"],
] as const;

type Item = Plan & {
  id: string;
  due_date: string | null;
  amount_due: number | string;
};
type Bucket = (typeof sections)[number][0];
function bucket(row: Item, today: string): Bucket {
  if (row.collection_blocker) return "blocked";
  if (!row.promised_on) return "due";
  if (row.promised_on < today) return "missed";
  return row.promised_on === today ? "today" : "future";
}

// The caller restricts the query to open invoices with a plan or a due balance.
export function collectionGroups<T extends Item>(rows: T[], today: string) {
  return sections
    .map(([key, title]) => {
      const date = (r: T) =>
        (key === "blocked" ? r.due_date : r.promised_on || r.due_date) ||
        "9999-12-31";
      const items = rows
        .filter((r) => bucket(r, today) === key)
        .sort(
          (a, b) => date(a).localeCompare(date(b)) || a.id.localeCompare(b.id),
        );
      const paise = items.reduce(
        (sum, r) => sum + Math.round(Number(r.amount_due) * 100),
        0,
      );
      return { key, title, rows: items, amount: paise / 100 };
    })
    .filter((group) => group.rows.length);
}
