"use client";
import { useEffect, useState } from "react";
import { queueDelayed, reminderBody } from "@/app/lib/message-policy";
import "./messages.css";
type Row = {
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
  name: string;
  subject: string;
  balance: number | null;
  email: string;
  phone: string;
  blocked: boolean;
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
          "Hi " +
            d.name +
            ", " +
            (invoice
              ? "could you confirm the payment date for the remaining " +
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
  const phone = info?.phone?.replace(/\D/g, "") || "";
  return (
    <main className="postbox">
      <a href={scoped ? "/dashboard/inbox" : "/dashboard"}>
        ← {scoped ? "All conversations" : "Dashboard"}
      </a>
      <h1>{info?.subject || "Client inbox"}</h1>
      {status}
      <div className="messageGrid">
        {info && (
          <section>
            <small>
              {info.name} · {info.email || "No email on file"}
            </small>
            <fieldset disabled={busy}>
              <legend>Message</legend>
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
                {/^\d{10,15}$/.test(phone) && body.trim() && (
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
                  disabled={!info.scheduling || !info.ready}
                  value={due}
                  onChange={(e) => schedule(e.target.value)}
                />
              </label>
              {invoice && (
                <label>
                  <input
                    type="checkbox"
                    disabled={!info.scheduling || !info.ready}
                    checked={auto}
                    onChange={(e) => setAuto(e.target.checked)}
                  />{" "}
                  Follow up once after three days if unanswered
                </label>
              )}
              {info.ready && !info.scheduling && (
                <p>Scheduling and automatic follow-ups are unavailable. You can still send now.</p>
              )}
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
          {loaded && !rows.length && (
            <p>
              Start a conversation from an invoice or contract using Message
              client.
            </p>
          )}
          {rows
            .filter((m) =>
              [m.recipient, m.subject, m.action, m.body, m.state]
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
                  {m.recipient} · {m.action} · {m.state} ·{" "}
                  {stamp(m.state === "queued" ? m.due : m.created)}
                </small>
                {queueDelayed(m.state, m.due, now) && (
                  <p role="status">Still queued at the last check. Refresh activity before resending to avoid duplicates.</p>
                )}
                {m.promise && (
                  <strong>
                    {m.promise}
                    {"\n"}
                  </strong>
                )}
                {m.body}
                {["accepted", "queued"].includes(m.state) && (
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
