# Client communications rollout

Apply supabase/migrations/20261220000001_client_messages.sql to staging first. Configure the existing Supabase URL, anon key and server-only service role key. Add RESEND_API_KEY, MESSAGE_FROM (verified sender), MESSAGE_ORIGIN (canonical HTTPS application origin), GEMINI_API_KEY and a random CRON_SECRET in server secrets. Disable link tracking on the sending domain. Do not log request bodies or share preview links.

Run a scheduler every five minutes to GET /api/messages with an Authorization header of Bearer followed by a space and the CRON_SECRET value. Keep the credential in the scheduler's secret store. Ten due jobs per call. Schedule times use the browser's time zone and send on the next run. Without the scheduler only immediate delivery works. Disable the scheduler before rollback. Removing the sending key disables new emails and dispatch. Keep the tables for audit.

## Staging acceptance

1. With two separate test users and disposable addresses, check cross-owner invoice and contract IDs are refused. Open Message client and confirm sender, recipient and content before sending. Only the draft goes to Gemini when rewriting.
2. Send an invoice email with a reminder enabled. Accepted means the provider took the request. It does not establish delivery. Verify the private link in an incognito window. A forwarded link grants the same access. It expires after 14 days or manual revocation. Existing invoice links have their own lifecycle.
3. Reply with a payment date. Refresh Inbox and verify the response and paused reminder. Repeat with dispute and extension. These are client statements for review, never automatic ledger updates. Contract responses concern the whole proposal sent and are not signatures. Never include internal risk notes.
4. Schedule another email, record a partial payment, run the worker and verify the stale amount pauses. Test cancellation and an invalid recipient. Investigate persistent sending states against provider logs before resending. Ambiguous timeouts are never automatically replayed.
5. Test the 50 daily requests per owner limit (email and rewrite combined). Set provider spending limits and abuse monitoring before opening signups.

## Scope

Portal responses appear on refresh. Email replies to the sender mailbox and manual WhatsApp messages are not ingested. Save a private note for outside communication. Automatic reminders are per-message opt-in, once after 72 hours, and pause on a subsequent portal response. Manually scheduled emails remain independent. Never enable reminders without client consent.

Run node --import tsx --test tests/messages.test.ts with tsx installed. Run tests/messages.sql only in a disposable Postgres instance with stub auth.users, clients, invoices and contracts tables (UUID primary key id) and anon, authenticated and service_role roles after applying the migration.

## Delivery checks

Use a random CRON_SECRET without whitespace. Without it, scheduling and automatic follow-ups are disabled. Immediate email and private notes remain independent of this setting. A configured secret does not prove the scheduler is running. Check the scheduler's run history for successful authenticated calls every five minutes. Activity flags queued messages 15 minutes after their due time. Refresh activity and check provider records before retrying. Restoring a stopped scheduler can release overdue messages. Review and cancel unwanted queued mail first.
