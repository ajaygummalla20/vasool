import styles from '../policy.module.css'
import Link from 'next/link'
export const metadata = {title: 'Cookies and browser storage'}
export default function Cookies() {
  return <main className={styles.notice}>
    <Link href="/">Settlr home</Link><h1>Cookies and browser storage</h1>
    <h2>Signing in</h2><p>Settlr uses Supabase session cookies to keep you signed in and to open your private workspace. Blocking these cookies can prevent sign-in. Sign out to end your session on this device.</p>
    <h2>TDS certificate tracking</h2><p>The TDS screen saves your certificate checklist in this browser under your account ID. Clearing site data removes this device’s checklist. Keep a separate copy of tax records you need.</p>
    <h2>External services</h2><p>Some pages load typefaces from Google Fonts. Choosing Google sign-in, opening WhatsApp, or using an available payment provider takes you to services with their own privacy and storage practices. Invoice payment QR codes are generated within Settlr.</p>
    <h2>Your controls</h2><p>You can inspect or clear Settlr’s cookies and stored data in your browser’s site settings.</p>
    <Link href="/privacy">Privacy notice</Link>
  </main>
}
