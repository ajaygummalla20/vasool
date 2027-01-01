import { collectionGroups, collectionHold } from "@/app/lib/collection-queue";
import { readAllRows } from "@/app/lib/read-all-rows";
import Link from "next/link";
import { redirect } from "next/navigation";
import Sidebar from "@/components/Sidebar";
import { createClient } from "@/app/lib/supabase-server";
import { indiaDate } from "@/app/lib/invoice-status";
import styles from "./today.module.css";

export default async function TodayPage() {
  const db = await createClient();
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) redirect("/login");
  const today = indiaDate();
  const rows = await readAllRows(() =>
    db
      .from("invoices")
      .select(
        "id,invoice_number,amount_due,due_date,promised_on,collection_blocker,status,clients(name)",
      )
      .eq("user_id", user.id)
      .eq("document_kind", "tax_invoice")
      .gt("amount_due", 0)
      .not("status", "in", "(draft,paid,cancelled)")
      .or(
        `collection_blocker.not.is.null,promised_on.not.is.null,due_date.lte.${today},status.eq.overdue`,
      ),
  );
  const groups = collectionGroups(rows, today);
  const money = new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
  });
  const label = (date: string) =>
    new Date(date + "T00:00:00Z").toLocaleDateString("en-IN", {
      dateStyle: "medium",
      timeZone: "UTC",
    });
  return (
    <div className={styles.shell}>
      <Sidebar
        userName={
          user.user_metadata?.full_name ||
          user.email?.split("@")[0] ||
          "Workspace"
        }
        userEmail={user.email || ""}
      />
      <main id="workspace-content" tabIndex={-1} className="ws-main">
        <header className="ws-header">
          <div>
            <h1 className="ws-title">Today</h1>
            <p>
              Collections for{" "}
              {new Date(today + "T12:00:00+05:30").toLocaleDateString("en-IN", {
                day: "numeric",
                month: "long",
                timeZone: "Asia/Kolkata",
              })}
            </p>
          </div>
          <Link href="/dashboard/invoices">Invoice register →</Link>
        </header>
        <div className={"ws-body " + styles.queue}>
          {!rows.length && (
            <section>
              <h2>You’re up to date</h2>
              <p>
                Due invoices, blockers and payment promises will appear here.
              </p>
            </section>
          )}
          {groups.map((group) => (
            <section key={group.key}>
              <h2>
                {group.title}{" "}
                <small>
                  {group.rows.length} · {money.format(group.amount)}
                </small>
              </h2>
              {group.key === "today" && (
                <p>
                  Check for payment first. Automatic reminders stay paused
                  through today (IST).
                </p>
              )}
              {group.key === "missed" && (
                <p>
                  Confirm any recent receipts or deductions before contacting
                  the client.
                </p>
              )}
              <ul>
                {group.rows.map((i) => {
                  const client = Array.isArray(i.clients)
                    ? i.clients[0]
                    : (i.clients as { name: string } | null);
                  return (
                    <li key={i.id}>
                      <div>
                        <Link href={"/dashboard/invoices/" + i.id}>
                          {client?.name || "Client"} · {i.invoice_number}
                        </Link>
                        {i.collection_blocker && <p>{i.collection_blocker}</p>}
                        <p>
                          {i.promised_on
                            ? "Promised " + label(i.promised_on)
                            : i.due_date
                              ? "Due " + label(i.due_date)
                              : "No due date"}
                        </p>
                      </div>
                      <div>
                        <b>
                          {Number(i.amount_due).toLocaleString("en-IN", {
                            style: "currency",
                            currency: "INR",
                          })}
                        </b>
                        {collectionHold(i, today) ? (
                          <Link
                            href={
                              "/dashboard/invoices/" + i.id + "#collection-plan"
                            }
                          >
                            {i.collection_blocker
                              ? "Resolve blocker"
                              : "Edit promise"}
                          </Link>
                        ) : (
                          <Link
                            href={"/dashboard/invoices/" + i.id + "?followup=1"}
                          >
                            Prepare follow-up
                          </Link>
                        )}
                        <Link href={"/dashboard/inbox?invoice=" + i.id}>
                          Conversation ↗
                        </Link>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      </main>
    </div>
  );
}
