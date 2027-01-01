"use client";
import { useEffect, useState } from "react";
import { queueDelayed, reminderBody } from "@/app/lib/message-policy";
import "./messages.css";
type Row = {
  channel: "email" | "whatsapp";
  parent?: string;
  delivery?: string;
  seen_at?: string;
  id: string;
  invoice: string;
  contract: string;
  recipient: string;
  subject: string;
  action: string;
  state: string;
  created: string;
  due: string;
  body: string;
  promise?: string;
};
type Info = {
  whatsapp?: boolean;
  name: string;
  subject: string;
  balance: number | null;
  email: string;
  phone: string;
  blocked: boolean;
  hold?: boolean;
  promiseDate?: string | null;
  blocker?: string | null;
  ready: boolean;
  scheduling: boolean;
  payment?: string;
  invoice: boolean;
  answered?: string;
  body: string;
};
const money = (n: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(
    n,
  );
const stamp = (v: string) =>
  new Date(v).toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });
async function api(data: object) {
  const r = await fetch("/api/messages", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  const result = await r.json();
  if (!r.ok) throw Error(result.error);
  return result;
}
export default function Messages({
  invoice,
  contract,
  publicView = false,
}: {
  invoice?: string;
  contract?: string;
  publicView?: boolean;
}) {
  const [reviewedHold, reviewHold] = useState(false);
  const [consent, setConsent] = useState(false);
  const [waId, setWaId] = useState("");
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [info, setInfo] = useState<Info>(),
    [now, setNow] = useState(0),
    [rows, setRows] = useState<Row[]>([]),
    [body, edit] = useState(""),
    [message, say] = useState(""),
    [busy, setBusy] = useState(false),
    [tone, setTone] = useState("Friendly"),
    [language, setLanguage] = useState("English"),
    [due, schedule] = useState(""),
    [auto, setAuto] = useState(false),
    [action, act] = useState("reply"),
    [date, setDate] = useState(""),
    [search, filter] = useState(""),
    [suggestion, suggest] = useState(""),
    [loaded, load] = useState(false);
  useEffect(() => {
    if (publicView) return;
    setWaId(crypto.randomUUID());
    const tick = () => setNow(Date.now());
    tick();
    const timer = setInterval(tick, 60_000);
    return () => clearInterval(timer);
  }, [publicView]);
  const doc = { invoice, contract };
  const list = async () => {
    setRows((await api({ ...doc, op: "list" })).messages);
    load(true);
  };
  const scoped = invoice || contract;
  const token = () => location.hash.slice(1);
  useEffect(() => {
    async function start() {
      if (publicView) {
        setInfo(await api({ op: "portal", token: token() }));
        return;
      }
      if (scoped) {
        const d: Info = await api({ op: "context", invoice, contract });
        setInfo(d);
        edit(
          d.blocked
            ? ""
            : "Hi " +
                d.name +
                ", " +
                (invoice
                  ? d.hold
                    ? "is there anything you need from us to process invoice " +
                      d.subject +
                      "?"
                    : "could you confirm the payment date for the remaining " +
                      money(d.balance!) +
                      " on invoice " +
                      d.subject +
                      "?"
                  : "could you review the following proposed change to " +
                    d.subject +
                    "?"),
        );
      }
      setRows((await api({ op: "list", invoice, contract })).messages);
      load(true);
    }
    start().catch((e) => say(e.message));
  }, [invoice, contract, publicView, scoped]);
  useEffect(() => {
    if (publicView || !loaded || busy) return;
    let active = true;
    const refresh = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const data = await api({ op: "list", invoice, contract });
        if (active) setRows(data.messages);
      } catch {
        if (active) say("Activity could not refresh. Check your connection.");
      }
    };
    const timer = setInterval(refresh, 30000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      active = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [publicView, loaded, busy, invoice, contract]);
  async function run(fn: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    say("");
    try {
      await fn();
    } catch (e) {
      say(e instanceof Error ? e.message : "Check the inbox before retrying.");
    } finally {
      setBusy(false);
    }
  }
  const [key, setKey] = useState("");
  useEffect(() => setKey(crypto.randomUUID()), [body, due, auto]);
  function send(note: boolean) {
    return run(async () => {
      const result = await api({
        ...doc,
        id: key,
        op: note ? "note" : "email",
        body,
        recipient: info?.email,
        balance: info?.balance,
        due: !note && due ? new Date(due).toISOString() : null,
        auto,
        reviewedHold,
        promiseDate: info?.promiseDate,
        blocker: info?.blocker,
      });
      say(
        result.state === "accepted"
          ? "Email accepted by provider. Delivery is unconfirmed."
          : result.state,
      );
      edit("");
      suggest("");
      schedule("");
      setAuto(false);
      reviewHold(false);
      await list();
    });
  }
  const needsDate = ["promise", "extension"].includes(action);
  const editor = (
    <textarea
      aria-label="Message"
      rows={6}
      maxLength={12000}
      value={body}
      onChange={(e) => {
        edit(e.target.value);
        suggest("");
      }}
      placeholder="Write a message…"
    />
  );
  const status = <p role="status">{busy ? "Working…" : message}</p>;
  if (publicView)
    return (
      <main className="postbox guest">
        <small>Settlr · Private response</small>
        {info && (
          <section>
            <h1>{info.subject}</h1>
            {info.invoice && <p>Outstanding · {money(info.balance!)}</p>}
            <article>{info.body}</article>
            {info.payment && (
              <a href={"/invoice/" + encodeURIComponent(info.payment)}>
                View invoice and payment options →
              </a>
            )}
            {info.answered ? (
              <p>Response recorded · {info.answered}</p>
            ) : (
              <fieldset disabled={busy}>
                <legend>Reply once to the sender</legend>
                <select
                  aria-label="Response"
                  value={action}
                  onChange={(e) => act(e.target.value)}
                >
                  <option value="reply">Ask a question or reply</option>
                  {info.invoice ? (
                    Number(info.balance) > 0 && (
                      <>
                        <option value="promise">Promise a payment date</option>
                        <option value="extension">Request more time</option>
                        <option value="dispute">Dispute this invoice</option>
                      </>
                    )
                  ) : (
                    <>
                      <option value="accept">Agree with the proposal</option>
                      <option value="reject">Decline the proposal</option>
                      <option value="counter">Suggest other wording</option>
                    </>
                  )}
                </select>
                {needsDate && (
                  <label>
                    Proposed payment date
                    <input
                      type="date"
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                    />
                  </label>
                )}
                {editor}
                <p>
                  This records feedback only. It does not sign a contract or
                  confirm payment.
                </p>
                <button
                  disabled={!body.trim() || (needsDate && !date)}
                  onClick={() =>
                    run(async () => {
                      await api({
                        op: "portal",
                        token: token(),
                        action,
                        date,
                        body,
                      });
                      setInfo({ ...info, answered: action });
                      edit("");
                    })
                  }
                >
                  Send response
                </button>
              </fieldset>
            )}
          </section>
        )}
        {status}
      </main>
    );
  const unread = (m: Row) => m.state === "received" && !!m.parent && !m.seen_at;
  const count = rows.filter(unread).length;
  const sent = rows.filter((m) => ["email", "reminder"].includes(m.action));
  const phone = info?.phone?.replace(/\D/g, "") || "";
  return (
    <main className="postbox">
      <a href={scoped ? "/dashboard/inbox" : "/dashboard"}>
        ← {scoped ? "All conversations" : "Dashboard"}
      </a>
      <h1>{info?.subject || "Client inbox"}</h1>
      {status}
      <div role="status" className="replyNotice">
        <strong>
          {count
            ? count + " unread " + (count === 1 ? "reply" : "replies")
            : "No unread replies"}
        </strong>
        {(count > 0 || unreadOnly) && (
          <button
            className="secondary"
            onClick={() => {
              filter("");
              setUnreadOnly(!unreadOnly);
            }}
          >
            {unreadOnly ? "Show all" : "Review replies"}
          </button>
        )}
      </div>
      <div className="messageGrid">
        {info && (
          <section>
            <small>
              {info.name} · {info.email || "No email on file"}
            </small>
            <fieldset disabled={busy}>
              <legend>Message</legend>
              {invoice && (
                <div className="collectionContext">
                  <strong>Outstanding · {money(info.balance!)}</strong>
                  {info.promiseDate && (
                    <p>Promised payment · {info.promiseDate}</p>
                  )}
                  {info.blocker && <p>Internal blocker · {info.blocker}</p>}
                  <a
                    href={"/dashboard/invoices/" + invoice + "#collection-plan"}
                  >
                    Review invoice and plan
                  </a>
                  {info.hold && !info.blocked && (
                    <>
                      <p>
                        Scheduled sends and automatic follow-ups are paused.
                        Review the plan before contacting this client.
                      </p>
                      <label>
                        <input
                          type="checkbox"
                          checked={reviewedHold}
                          onChange={(e) => reviewHold(e.target.checked)}
                        />{" "}
                        I’ve reviewed the plan and want to contact the client
                        now.
                      </label>
                    </>
                  )}
                </div>
              )}
              {editor}
              <div>
                <select
                  aria-label="Tone"
                  value={tone}
                  onChange={(e) => setTone(e.target.value)}
                >
                  {["Friendly", "Formal", "Firm", "Shorter"].map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
                <select
                  aria-label="Language"
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                >
                  {["English", "Hindi", "Telugu", "Tamil"].map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
                <button
                  className="secondary"
                  disabled={!body.trim()}
                  onClick={() =>
                    run(async () =>
                      suggest(
                        (
                          await api({
                            ...doc,
                            op: "rewrite",
                            tone,
                            language,
                            body,
                          })
                        ).draft,
                      ),
                    )
                  }
                >
                  Rewrite with Gemini
                </button>
              </div>
              <small>
                Rewrite shares this draft with Gemini. Review figures and dates
                before sending.
              </small>
              {suggestion && (
                <article>
                  {suggestion}
                  <div>
                    <button
                      onClick={() => {
                        edit(suggestion);
                        suggest("");
                      }}
                    >
                      Use suggestion
                    </button>
                  </div>
                </article>
              )}
              <div>
                <button
                  className="secondary"
                  disabled={!body.trim()}
                  onClick={() =>
                    run(async () => {
                      await navigator.clipboard.writeText(body);
                      say("Copied");
                    })
                  }
                >
                  Copy
                </button>
                {/^\d{10,15}$/.test(phone) &&
                  body.trim() &&
                  !info.blocked &&
                  (!info.hold || reviewedHold) && (
                    <a
                      target="_blank"
                      rel="noreferrer"
                      href={
                        "https://wa.me/" +
                        (phone.length === 10 ? "91" : "") +
                        phone +
                        "?text=" +
                        encodeURIComponent(body)
                      }
                    >
                      Open WhatsApp ↗
                    </a>
                  )}
                <button
                  className="secondary"
                  disabled={!body.trim()}
                  onClick={() => send(true)}
                >
                  Save private note
                </button>
              </div>
              <label>
                Send later · local time (optional)
                <input
                  type="datetime-local"
                  disabled={
                    !info.scheduling || !info.ready || info.hold || info.blocked
                  }
                  value={due}
                  onChange={(e) => schedule(e.target.value)}
                />
              </label>
              {invoice && (
                <label>
                  <input
                    type="checkbox"
                    disabled={
                      !info.scheduling ||
                      !info.ready ||
                      info.hold ||
                      info.blocked
                    }
                    checked={auto}
                    onChange={(e) => setAuto(e.target.checked)}
                  />{" "}
                  Follow up once after three days if unanswered
                </label>
              )}
              {info.ready && !info.scheduling && (
                <p>
                  Scheduling and automatic follow-ups are unavailable. You can
                  still send now.
                </p>
              )}
              <details className="directWA">
                <summary>
                  WhatsApp Business {info.whatsapp ? "" : "· Not connected"}
                </summary>
                {!info.whatsapp ? (
                  <p>
                    Direct sending is off. Use Open WhatsApp to review and send
                    the draft yourself.
                  </p>
                ) : (
                  <>
                    <p>
                      Send the approved template for {info.subject} to +
                      {phone.length === 10 ? "91" : ""}
                      {phone}. This does not include the draft above.
                    </p>
                    <label>
                      <input
                        type="checkbox"
                        checked={consent}
                        onChange={(e) => setConsent(e.target.checked)}
                      />{" "}
                      Client opted in to WhatsApp for this document
                    </label>
                    <button
                      className="secondary"
                      disabled={
                        !consent || !waId || !phone || info.blocked || info.hold
                      }
                      onClick={() =>
                        run(async () => {
                          const result = await api({
                            ...doc,
                            op: "whatsapp",
                            id: waId,
                            to: (phone.length === 10 ? "91" : "") + phone,
                            subject: info.subject,
                            balance: info.balance,
                            consent,
                          });
                          setConsent(false);
                          setWaId(crypto.randomUUID());
                          say(
                            result.state === "accepted"
                              ? "WhatsApp accepted the template."
                              : "WhatsApp rejected the template.",
                          );
                          await list();
                        })
                      }
                    >
                      Send template now
                    </button>
                  </>
                )}
              </details>
              {auto && <article>{reminderBody}</article>}
              <p>
                {!info.ready
                  ? "Email setup required."
                  : info.blocked
                    ? "Email paused for this invoice."
                    : "Email includes a private response link valid for 14 days. Anyone with the link can reply once."}
              </p>
              <button
                disabled={
                  !info.email ||
                  !info.ready ||
                  info.blocked ||
                  (info.hold && !reviewedHold) ||
                  !body.trim() ||
                  !key
                }
                onClick={() => send(false)}
              >
                {due ? "Schedule email" : "Send email"}
              </button>
            </fieldset>
          </section>
        )}
        <section>
          <div>
            <strong>Activity</strong>{" "}
            <button
              className="secondary"
              disabled={busy}
              onClick={() => run(list)}
            >
              Refresh
            </button>
          </div>
          <input
            type="search"
            aria-label="Filter activity"
            placeholder="Search latest 150 messages"
            value={search}
            onChange={(e) => filter(e.target.value)}
          />
          {loaded && (
            <>
              <small>Latest {rows.length} messages · Email outcomes</small>
              <dl className="outcomes">
                {[
                  "queued",
                  "accepted",
                  "delivered",
                  "delayed",
                  "bounced",
                  "failed",
                  "complained",
                ].map((label) => (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>
                      {
                        sent.filter((m) => (m.delivery || m.state) === label)
                          .length
                      }
                    </dd>
                  </div>
                ))}
              </dl>
              <small>
                Accepted means the provider received the email. Delivery is
                confirmed separately.
              </small>
            </>
          )}
          {loaded && !rows.length && (
            <p>
              Start a conversation from an invoice or contract using Message
              client.
            </p>
          )}
          {rows
            .filter((m) => !unreadOnly || unread(m))
            .filter((m) =>
              [m.recipient, m.subject, m.action, m.body, m.state, m.delivery]
                .join(" ")
                .toLowerCase()
                .includes(search.toLowerCase()),
            )
            .map((m) => (
              <article key={m.id}>
                <a
                  href={
                    "/dashboard/inbox?" +
                    (m.invoice
                      ? "invoice=" + m.invoice
                      : "contract=" + m.contract)
                  }
                >
                  {m.subject}
                </a>
                <small>
                  {m.recipient} · {m.action} · {m.delivery || m.state} ·{" "}
                  {stamp(m.state === "queued" ? m.due : m.created)}
                </small>
                {queueDelayed(m.state, m.due, now) && (
                  <p role="status">
                    Still queued at the last check. Refresh activity before
                    resending to avoid duplicates.
                  </p>
                )}
                {unread(m) && (
                  <button
                    className="secondary"
                    disabled={busy}
                    onClick={() =>
                      run(async () => {
                        await api({ op: "seen", id: m.id });
                        await list();
                      })
                    }
                  >
                    New reply · Mark read
                  </button>
                )}
                {m.state === "sending" &&
                  now - Date.parse(m.created) > 900000 && (
                    <p>
                      Delivery uncertain. Check provider records before sending
                      again.
                    </p>
                  )}
                {m.promise && (
                  <strong>
                    {m.promise}
                    {"\n"}
                  </strong>
                )}
                {m.body}
                {m.channel !== "whatsapp" &&
                  ["accepted", "queued"].includes(m.state) && (
                    <div>
                      <button
                        disabled={busy}
                        className="secondary"
                        onClick={() =>
                          run(async () => {
                            await api({
                              op: m.state === "queued" ? "cancel" : "revoke",
                              id: m.id,
                            });
                            await list();
                            say("Updated");
                          })
                        }
                      >
                        {m.state === "queued"
                          ? "Cancel send"
                          : "Revoke response link"}
                      </button>
                    </div>
                  )}
              </article>
            ))}
        </section>
      </div>
    </main>
  );
}
