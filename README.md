# ⚡ Settlr — MSME Financial Operating System

> **The all-in-one financial operating system purpose-built for Indian freelancers, contractors, agencies, and MSMEs.**  
> Seamless GST invoicing, editable invoice follow-ups, NPCI UPI QR settlements, TDS ledgers, and AI-powered contract risk analysis.

---

## 🚀 Key Capabilities

- **Smart GST & Proforma Invoicing**: Automatic Intra-state (CGST+SGST) and Inter-state (IGST) tax computation, GST Credit Notes, customizable invoice counters, and GSTR-1 JSON export.
- **Invoice follow-ups**: Review the exact outstanding balance, ask about approval or the next milestone, edit the message, and share the invoice link through WhatsApp. A sample is available on the homepage without signing in.
- **Direct-to-Bank NPCI UPI Settlements**: Dynamic UPI QR codes embedded directly in invoices and public payment links for 0% MDR instant bank deposits.
- **TDS Asset Ledger (Sections 194J & 194C)**: Form 26AS tax withholding tracking, Form 16A reconciliation, and automated WhatsApp reminder templates.
- **Advance Tax & Section 44ADA Presumptive Planner**: Automatic 50% presumptive profit margin computation with statutory quarterly schedule tracking (June 15, Sept 15, Dec 15, March 15).
- **Working Capital & 90-Day Cashflow Deck**: Cash runway forecasting, monthly burn rates, and Days Sales Outstanding (DSO) health indicators.
- **AI Contract Analyzer & Risk Redlining**: Autonomous multimodal AI capabilities for automated contract clause risk detection and MSME protection scores.
- **Strix Security Suite**: Cryptographic payment verification (HMAC SHA256), multi-tenant IDOR protection, XSS sanitization, and AI prompt injection defenses.

---

## 🛠️ Technology Stack & $0 Free-Tier Architecture

| Component | Technology | Free Tier Provider | Cost |
| :--- | :--- | :--- | :--- |
| **Frontend & Backend** | Next.js 16 (App Router + Turbopack), React 19, TypeScript 5 | Vercel (Hobby Tier) | **$0 / mo** |
| **Database & Auth** | PostgreSQL, Row Level Security (RLS), Supabase Auth | Supabase Cloud | **$0 / mo** |
| **Styling** | Modern Vanilla CSS & TailwindCSS v4 | — | **$0 / mo** |
| **AI Capabilities** | Autonomous Multimodal AI API | Cloud AI Studio | **$0 / mo** |
| **Payments** | Dynamic NPCI UPI QR + Razorpay Gateway | Razorpay Standard | **$0 / mo** |

---

## 📦 Quick Start & Local Development

### 1. Prerequisites
- Node.js >= 20.0.0
- Git

### 2. Clone & Install Dependencies
```bash
git clone https://github.com/your-username/settlr.git
cd settlr
npm install
```

### 3. Setup Environment Variables
Copy `.env.example` to `.env.local` and configure your credentials:
```bash
cp .env.example .env.local
```

### 4. Setup Supabase Database
1. Create a free project at [Supabase](https://supabase.com).
2. Go to **SQL Editor** -> **New Query**.
For an existing deployment, apply the [privacy notice migration](supabase/migrations/20261203000000_profile_privacy_notice.sql) before releasing the updated onboarding flow. Existing records keep an empty acceptance date until the user accepts the new notice.

3. Paste and run the contents of [`supabase/schema.sql`](supabase/schema.sql).

### 5. Start Development Server
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## 🧪 Testing & Security Verification

Settlr includes automated unit, financial, and security audit suites:

```bash
# Run Financial & Statutory Compliance Audit (21 Tests)
npm test

# Run Strix Autonomous Penetration & Security Audit (14 Tests)
npm run test:security

# Validate Production Build & Route Compilation
npm run build
```

---

## 🌐 Production Deployment Guide ($0 / Month)

### Step 1: Deploy Database on Supabase
1. Create a project at [supabase.com](https://supabase.com) (Select `ap-south-1` Mumbai region).
2. Execute `supabase/schema.sql` in the SQL Editor.
3. Note down your `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`.

### Step 2: Push Code to GitHub
```bash
git add .
git commit -m "feat: release Settlr v1.0.0"
git remote add origin https://github.com/<your-username>/settlr.git
git branch -M main
git push -u origin main
```

### Step 3: Deploy on Vercel
1. Go to [vercel.com](https://vercel.com) and click **Add New Project**.
2. Select the `settlr` repository.
3. Configure environment variables in Vercel project settings:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `GEMINI_API_KEY`
   - `NEXT_PUBLIC_RAZORPAY_KEY_ID`
   - `RAZORPAY_KEY_ID`
   - `RAZORPAY_KEY_SECRET`
   - `NEXT_PUBLIC_APP_URL` (e.g., `https://usesettlr.in`)
4. Click **Deploy**.

### Step 4: Configure Custom Domain (Optional)
1. In Vercel -> **Project Settings** -> **Domains**, add your domain (e.g., `usesettlr.in`).
2. Add DNS records at your domain registrar:
   - **Apex (`@`)**: `A` record pointing to `76.76.21.21`
   - **Subdomain (`www`)**: `CNAME` record pointing to `cname.vercel-dns.com`

### Step 5: Whitelist Auth URLs in Supabase
In Supabase -> **Authentication** -> **URL Configuration**:
- **Site URL**: `https://usesettlr.in` (or your Vercel URL)
- **Redirect URLs**: Add `https://usesettlr.in/**` and `https://usesettlr.in/auth/callback`

---

## ⚖️ Indian Statutory Compliance Checklist

- [x] **GST Act 2017**: HSN/SAC directory, Intra/Inter-state tax splitting, GSTR-1 / GSTR-3B tax exports.
- [x] **Income Tax Act 1961 (Sections 194J & 194C)**: 10%/2%/1% TDS asset ledger and Form 26AS matching.
- [x] **Section 44ADA Presumptive Taxation**: 50% profit margin and Advance Tax quarterly calendar.
- [x] **NPCI UPI Protocols**: Verified deep-link generation for zero MDR merchant collections.

---

## 📄 License
Settlr is open-source software licensed under the [MIT License](LICENSE).

### Invoice deployment check

Apply `supabase/migrations/20261203000002_invoice_collections.sql` before deploying the invoice editor. After deployment, run `bash scripts/post-deploy-smoke.sh` with `SETTLR_APP_URL` set to the deployed origin and `PGDATABASE` set to the matching Postgres connection string in the environment. The runner needs Node, curl, psql and a database role that can create the temporary auth fixture and switch to the authenticated role.

The check calls the deployed readiness endpoint, then exercises invoice creation, retry, reminder history and payment settlement in a database transaction. It rolls back the fixture and makes no external delivery requests.

### Upgrading billing and collections

For an existing installation on the invoice-editor release, apply the five `20261205*.sql` files in `supabase/migrations/` in filename order before deploying the app. For a new installation, run the current `supabase/schema.sql` once.

If the earlier invoice-collections migration stopped with error `22P02` on `public.reminder_status`, run the following in a separate SQL Editor submission. Once it commits, rerun the failed migration before applying the five new files.

```sql
alter type public.reminder_status add value if not exists 'opened';
alter type public.reminder_status add value if not exists 'delivered';
```

**Native UPI subscription payments.** Billing shows the submitted reference as pending. An operator must match the payer and order to an actual bank credit, including the UTR, INR amount and destination account. After matching, run the following with a privileged database connection, substituting the verified values. Amounts are in rupees.

```sql
select public.reconcile_billing_order(
  '<order ID>', 'native_upi', '<verified UTR>', 499.00, 'INR'
);
```

Review legacy billing orders with an unknown gateway against the bank or provider records individually. Existing subscriptions keep their previously recorded entitlement. For YouPI, verify in staging that the deployed gateway delivers a signed `RECONCILED` event with the order ID, reference, amount in rupees and currency.

**Historical credit notes and proformas.** The upgrade recognizes documents that have both the original number prefix and the old editor's note marker. Review remaining CN-/PI-prefixed documents individually, since accounts could use those prefixes for ordinary invoices. Confirm the original invoice, client and remaining balance before applying a historical credit. Review any existing cash receipts on that note separately. The upgrade preserves historical receipts and leaves the original invoice balance intact until a credit is applied.
