"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/app/lib/supabase-client";
import styles from "./today.module.css";

export default function CollectionPlan({
  id,
  promise,
  blocker,
}: {
  id: string;
  promise?: string | null;
  blocker?: string | null;
}) {
  const [date, setDate] = useState(promise || "");
  const [note, setNote] = useState(blocker || "");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const router = useRouter();
  return (
    <form
      id="collection-plan"
      className={styles.plan}
      onSubmit={async (e) => {
        e.preventDefault();
        setSaving(true);
        try {
          let query = createClient()
            .from("invoices")
            .update({
              promised_on: date || null,
              collection_blocker: note.trim() || null,
            })
            .eq("id", id)
            .gt("amount_due", 0)
            .not("status", "in", "(draft,cancelled,paid)");
          // A client may have replied while the editor was open.
          query =
            promise == null
              ? query.is("promised_on", null)
              : query.eq("promised_on", promise);
          query =
            blocker == null
              ? query.is("collection_blocker", null)
              : query.eq("collection_blocker", blocker);
          const { error } = await query.select("id").single();
          if (error) throw error;
          setMessage("Collection plan saved.");
          router.refresh();
        } catch {
          setMessage(
            "Plan not saved. Refresh and check for a new client response before trying again.",
          );
        } finally {
          setSaving(false);
        }
      }}
    >
      <h2>Collection plan</h2>
      <p>
        Automatic reminders pause while a blocker is open and through the
        promised date (IST).
      </p>
      <label>
        Promised payment date
        <input
          disabled={saving}
          type="date"
          value={date}
          onChange={(e) => {
            setDate(e.target.value);
            setMessage("");
          }}
        />
      </label>
      <label>
        What is holding up payment?
        <input
          disabled={saving}
          list="approval-reasons"
          value={note}
          maxLength={400}
          placeholder="e.g. Send the purchase order"
          onChange={(e) => {
            setNote(e.target.value);
            setMessage("");
          }}
        />
      </label>
      <datalist id="approval-reasons">
        {[
          "Purchase order missing",
          "Waiting for finance approval",
          "Milestone sign-off pending",
          "Invoice correction requested",
          "Reconciling partial payment or TDS",
        ].map((reason) => (
          <option key={reason} value={reason} />
        ))}
      </datalist>
      {note && (
        <button
          type="button"
          disabled={saving}
          onClick={() => {
            setNote("");
            setMessage("Save the plan to clear this blocker.");
          }}
        >
          Clear blocker
        </button>
      )}
      <button disabled={saving}>{saving ? "Saving…" : "Save plan"}</button>
      {message && <p role="status">{message}</p>}
    </form>
  );
}
