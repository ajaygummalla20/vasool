"use client";
import { useState } from "react";
import { followUpText, reasons } from "../lib/follow-up";
import { calculate } from "./balance";
import s from "./tools.module.css";
const empty = { name: "", number: "", total: "", paid: "", due: "" };
function localDate(date: Date) {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
}
export default function Calculator() {
  const [fields, set] = useState(empty);
  const [reason, choose] = useState<keyof typeof reasons>("payment");
  const [status, report] = useState("");
  const { name, number, total, paid, due } = fields;
  const result = calculate(total, paid, due, localDate(new Date()));
  const { days, balance } = result;
  const message =
    balance && name.trim() && number.trim()
      ? followUpText(
          {
            name: name.trim(),
            number: number.trim(),
            balance,
            dueDate: new Date(due).toLocaleDateString("en-GB", {
              dateStyle: "medium",
              timeZone: "UTC",
            }),
          },
          reason,
        )
      : "";
  function update(values: typeof empty) {
    set(values);
    report("");
  }
  function input(key: keyof typeof empty, label: string, placeholder: string) {
    return (
      <label>
        {label}
        <input
          type={key === "due" ? "date" : "text"}
          inputMode={key === "total" || key === "paid" ? "decimal" : undefined}
          placeholder={placeholder}
          value={fields[key]}
          onChange={(e) => update({ ...fields, [key]: e.target.value })}
        />
      </label>
    );
  }
  return (
    <div className={s.grid}>
      <section>
        <button
          onClick={() => {
            const date = new Date();
            date.setDate(date.getDate() - 7);
            update({
              name: "Maya",
              number: "INV-104",
              total: "25000",
              paid: "6250",
              due: localDate(date),
            });
          }}
        >
          Use example
        </button>{" "}
        <button
          onClick={() => {
            update(empty);
            choose("payment");
          }}
        >
          Clear
        </button>
        {input("total", "Invoice total (₹)", "25000")}
        {input("paid", "Already paid (₹)", "0")}
        {input("due", "Due date", "")}
        {input("name", "Client first name", "Maya")}
        {input("number", "Invoice number", "INV-104")}
      </section>
      <section>
        <small>OUTSTANDING</small>
        <div aria-live="polite">
          {days === undefined ? (
            <p>
              {total || paid
                ? result.error
                : "Enter the invoice amount and due date."}
            </p>
          ) : (
            <>
              <h2>
                {balance.toLocaleString("en-IN", {
                  style: "currency",
                  currency: "INR",
                })}
              </h2>
              {balance === 0
                ? "Paid in full. No reminder needed."
                : days === 0
                  ? "Due today"
                  : days > 0
                    ? days + " day" + (days === 1 ? "" : "s") + " overdue"
                    : "Due in " + -days + " day" + (days === -1 ? "" : "s")}
            </>
          )}
        </div>
        {balance !== 0 && (
          <>
            <label>
              What do you need?
              <select
                value={reason}
                onChange={(e) => {
                  choose(e.target.value as keyof typeof reasons);
                  report("");
                }}
              >
                {Object.entries(reasons).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
            {message ? (
              <>
                <blockquote>{message}</blockquote>
                <button
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(message);
                      report("Copied");
                    } catch {
                      report("Select and copy the text above manually.");
                    }
                  }}
                >
                  Copy reminder
                </button>{" "}
                <a
                  href={"https://wa.me/?text=" + encodeURIComponent(message)}
                  target="_blank"
                  rel="noreferrer"
                >
                  Open WhatsApp ↗
                </a>
                <p role="status">{status}</p>
                <p>
                  Opening WhatsApp shares this draft with WhatsApp. Choose the
                  recipient and send it yourself.
                </p>
              </>
            ) : (
              <p>
                Include a client name and invoice number to preview your
                message.
              </p>
            )}
          </>
        )}
      </section>
    </div>
  );
}
