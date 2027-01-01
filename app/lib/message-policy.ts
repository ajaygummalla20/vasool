export const today = () =>
  new Date(Date.now() + 19800000).toISOString().slice(0, 10);
export function validResponse(invoice: boolean, action: string, date: string) {
  if (action === "reply") return true;
  if (!invoice) return ["accept", "reject", "counter"].includes(action);
  if (action === "dispute") return true;
  return (
    ["promise", "extension"].includes(action) &&
    /^\d{4}-\d\d-\d\d$/.test(date) &&
    Number.isFinite(Date.parse(date)) &&
    new Date(date).toISOString().slice(0, 10) === date &&
    date >= today()
  );
}
export function eligible(
  m: {
    recipient: string;
    client: string;
    balance: number | null;
    action: string;
  },
  d: {
    email: string;
    client: string;
    balance: number | null;
    blocked: boolean;
    hold: boolean;
  },
  immediateReview = false,
) {
  return (
    m.recipient === d.email &&
    m.client === d.client &&
    !d.blocked &&
    m.balance === d.balance &&
    (!d.hold || (immediateReview && m.action === "email"))
  );
}
export const reminderBody =
  "Just following up on my previous message. Could you confirm the payment date or let me know if anything needs resolving?";

export function schedulingAvailable(secret?: string) {
  return !!secret && secret.trim() === secret && !/\s/.test(secret);
}

export function queueDelayed(state: string, due: string, now: number) {
  return state === "queued" && now - Date.parse(due) >= 15 * 60_000;
}

