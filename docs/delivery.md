# Settlr messaging operations

Apply the delivery migration once. Production has already received the schema via Supabase migrations. Match the table columns and migration names before applying from a fresh checkout.

## Schedule

Install pg_cron and http in Supabase, with the HTTP functions in extensions. Store the same random 32-byte hex string as settlr_cron_secret in Vault and CRON_SECRET in Vercel Production. Redeploy before running docs/settlr-cron.sql as postgres. Verify the queue contains only authorized requests before activation. The named job runs every five minutes and the SQL is safe to rerun. Check cron.job_run_details for status. Disable with select cron.unschedule('settlr-client-messages'). Do not log the Authorization header. Verify the HTTPS origin if changing domains.

## Email events

After deploying, add https://www.usesettlr.in/api/messages/events in Resend for email.delivered, email.delivery_delayed, email.bounced, email.failed and email.complained. Save the signing secret as RESEND_WEBHOOK_SECRET in Production, redeploy and replay any missed events. Missing configuration returns 503. Confirm one signed event and verify a later delayed event cannot overwrite delivery. Link tracking must stay disabled. Provider acceptance alone does not prove arrival.

Transient errors retry within the same invocation up to three total attempts with identical payload and idempotency key. An ambiguous result stays in sending. Reconcile against Resend before manually retrying. Do not reset the queue blindly. Review bounced and complained addresses before future contact.

## WhatsApp Business

Direct sending defaults off. Configure server-only WA_PHONE_NUMBER_ID, WA_ACCESS_TOKEN, WA_GRAPH_VERSION (v followed by major.minor), WA_TEMPLATE and WA_LANGUAGE only after Meta approval. Use an approved utility template with a single body text parameter for the document reference. Never use the free-form email draft as the template. An operator must confirm client opt-in on each send. The existing manual link remains available. No incoming WhatsApp sync or automatic WhatsApp retries.

## Acceptance

Use a controlled test inbox with a fictional unpaid invoice. Schedule a message and check provider acceptance and inbox receipt. Reply using the private link and confirm the reminder pauses, repeated replies are rejected and the unread indicator clears on mark read. In a separate test settle the invoice before dispatch and check the worker pauses it. No real payment is required.
