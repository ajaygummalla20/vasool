import { PRIVACY_NOTICE_VERSION } from '@/app/lib/privacy-notice'
import styles from '../policy.module.css'
import Link from 'next/link'
export const metadata = {title: 'Privacy notice'}
export default function Privacy() {
  return <main className={styles.notice}>
    <Link href="/">Settlr home</Link><h1>Privacy notice</h1><p>Notice version {PRIVACY_NOTICE_VERSION}</p>
    <h2>What you share and why</h2>
    <p>Settlr uses your account email to sign you in and your profile and business information to prepare client documents. Enter client details, tax identifiers, addresses and payment details only when you need them for a feature. Onboarding records the notice version and time of acceptance.</p>
    <p>Your workspace stores the records you create, including proposals, contracts, invoices and line items, payments, reminders, expenses, recurring templates and billing records. Provide client information only when you are authorised to use it.</p>
    <h2>Who receives information</h2>
    <ul><li>Vercel hosts the application. Supabase handles authentication and the workspace database.</li>
      <li>Anyone with a shared invoice link can view the invoice and its displayed contact and payment details. Choose recipients carefully. Payment QR codes are generated in the app.</li>
      <li>Opening a WhatsApp draft shares its text and destination number with WhatsApp. You choose whether to send it.</li>
      <li>When you submit a receipt or contract for AI analysis, the feature sends document content to the configured Google Gemini service. Avoid submitting unrelated personal information. Provider handling depends on the service and account configuration.</li>
      <li>Optional checkout uses the configured payment provider. Your UPI app or bank processes invoice payments you initiate there.</li></ul>
    <h2>Storage and retention</h2><p>Your saved workspace records remain available until removed. Some settings, including the TDS certificate checklist, are saved on your device. Hosting logs and provider backups follow their respective retention settings. See <Link href="/cookies">cookies and browser storage</Link>.</p>
    <h2>Access, correction and deletion</h2><p>Use Settings to update your profile, download account records, or request account deletion. Save any invoices and tax records you need before deleting the account. Removing your account cannot recall files or messages previously shared with clients.</p>
    <h2>Questions and grievances</h2><p>To ask about your information, withdrawal of consent, correction, or an erasure request, contact <a href="mailto:privacy@usesettlr.in">privacy@usesettlr.in</a> or <a href="mailto:grievance@usesettlr.in">grievance@usesettlr.in</a>. Include the account email and the request. Avoid sending bank credentials or entire client documents.</p>
    <Link href="/contact">Business contact details</Link>
  </main>
}
