import Link from "next/link";
import Calculator from "./Calculator";
import s from "./tools.module.css";
export const metadata = {
  title: "Free overdue invoice calculator & WhatsApp reminders",
  description:
    "Subtract partial payments, check days overdue and draft a message for WhatsApp or email in rupees. No sign-in required.",
  alternates: { canonical: "/tools" },
  openGraph: { title: "Free invoice follow-up calculator", url: "/tools" },
};
export default function Page() {
  return (
    <main className={s.page}>
      <Link href="/">← Settlr</Link>
      <h1>What’s left to collect?</h1>
      <p>
        Check the unpaid balance and draft a payment reminder. No sign-in
        needed. Calculations run in your browser.
      </p>
      <Calculator />
      <strong>Want Settlr to handle the next reminder?</strong>
      <p>
        Send an invoice and schedule an email follow-up that pauses when the
        client replies through the invoice page.
      </p>
      <Link href="/login">Try Settlr free ↗</Link>
    </main>
  );
}
