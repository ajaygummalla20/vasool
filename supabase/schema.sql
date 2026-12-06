-- ==============================================================================
-- SETTLR: MSME Financial Operating System - Complete Database Schema
-- Compatible with Supabase PostgreSQL (Standard & Cloud Free Tier)
-- ==============================================================================

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ------------------------------------------------------------------------------
-- 1. PROFILES TABLE (User Profile, Business KYC, Banking & MSME Settings)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT,
  business_name TEXT,
  phone TEXT,
  whatsapp TEXT,
  gst_number TEXT,
  pan_number TEXT,
  address TEXT,
  city TEXT,
  state TEXT DEFAULT 'Andhra Pradesh',
  pincode TEXT,
  invoice_prefix TEXT DEFAULT 'INV',
  invoice_counter INTEGER DEFAULT 1,
  upi_id TEXT,
  bank_name TEXT,
  bank_account TEXT,
  bank_ifsc TEXT,
  msme_udyam_number TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ------------------------------------------------------------------------------
-- 2. CLIENTS TABLE (Directory of B2B/B2C Customers)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.clients (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  company_name TEXT,
  email TEXT,
  phone TEXT,
  whatsapp TEXT,
  gst_number TEXT,
  pan TEXT,
  address TEXT,
  city TEXT,
  state TEXT DEFAULT 'Andhra Pradesh',
  pincode TEXT,
  notes TEXT,
  is_archived BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ------------------------------------------------------------------------------
-- 3. CONTRACTS TABLE (AI Legal Contract Analysis & MSMED Act Protections)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.contracts (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  client_id UUID REFERENCES public.clients(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  document_url TEXT,
  extracted_amount NUMERIC,
  extracted_due_date DATE,
  extracted_payment_terms TEXT,
  extracted_late_fee TEXT,
  extracted_scope TEXT,
  ai_analysis JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ------------------------------------------------------------------------------
-- 4. INVOICES TABLE (Tax Invoices, Proformas, Credit Notes & Payment Status)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.invoices (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  client_id UUID REFERENCES public.clients(id) ON DELETE SET NULL,
  contract_id UUID REFERENCES public.contracts(id) ON DELETE SET NULL,
  invoice_number TEXT NOT NULL,
  issue_date DATE NOT NULL DEFAULT CURRENT_DATE,
  due_date DATE NOT NULL,
  payment_terms TEXT DEFAULT 'Due on receipt',
  late_fee_terms TEXT,
  notes TEXT,
  client_notes TEXT,
  subtotal NUMERIC NOT NULL DEFAULT 0,
  discount_pct NUMERIC DEFAULT 0,
  discount_amount NUMERIC DEFAULT 0,
  taxable_amount NUMERIC NOT NULL DEFAULT 0,
  cgst_pct NUMERIC DEFAULT 0,
  sgst_pct NUMERIC DEFAULT 0,
  igst_pct NUMERIC DEFAULT 0,
  cgst_amount NUMERIC DEFAULT 0,
  sgst_amount NUMERIC DEFAULT 0,
  igst_amount NUMERIC DEFAULT 0,
  total_amount NUMERIC NOT NULL DEFAULT 0,
  amount_paid NUMERIC DEFAULT 0,
  amount_due NUMERIC NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'sent', 'viewed', 'paid', 'partially_paid', 'overdue', 'cancelled')),
  paid_at TIMESTAMPTZ,
  reminders_enabled BOOLEAN DEFAULT TRUE,
  payment_token TEXT UNIQUE DEFAULT encode(gen_random_bytes(16), 'hex'),
  razorpay_order_id TEXT,
  sent_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ------------------------------------------------------------------------------
-- 5. INVOICE ITEMS TABLE (Line items, quantities, rates & HSN/SAC codes)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.invoice_items (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  invoice_id UUID NOT NULL REFERENCES public.invoices(id) ON DELETE CASCADE,
  description TEXT NOT NULL,
  hsn_sac TEXT,
  quantity NUMERIC NOT NULL DEFAULT 1,
  unit TEXT DEFAULT 'hrs',
  unit_price NUMERIC NOT NULL DEFAULT 0,
  gst_rate NUMERIC DEFAULT 18,
  sort_order INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ------------------------------------------------------------------------------
-- 6. PAYMENTS TABLE (Reconciled Transactions, UPI, Cash & Razorpay)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.payments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  invoice_id UUID NOT NULL REFERENCES public.invoices(id) ON DELETE CASCADE,
  amount NUMERIC NOT NULL,
  paid_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  payment_date DATE NOT NULL DEFAULT CURRENT_DATE,
  method TEXT NOT NULL DEFAULT 'upi',
  payment_method TEXT NOT NULL DEFAULT 'upi',
  reference_number TEXT,
  razorpay_payment_id TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ------------------------------------------------------------------------------
-- 7. REMINDERS TABLE (Automated WhatsApp & Email Schedule Ledger)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.reminders (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  invoice_id UUID NOT NULL REFERENCES public.invoices(id) ON DELETE CASCADE,
  channel TEXT NOT NULL DEFAULT 'whatsapp' CHECK (channel IN ('whatsapp', 'email', 'sms')),
  status TEXT NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'sent', 'skipped', 'failed')),
  scheduled_at TIMESTAMPTZ NOT NULL,
  sent_at TIMESTAMPTZ,
  days_overdue INTEGER DEFAULT 0,
  used_contract_context BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ------------------------------------------------------------------------------
-- 8. EXPENSES TABLE (MSME Business Expenses, Vendor Invoices & ITC Tracking)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.expenses (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  category TEXT NOT NULL,
  description TEXT NOT NULL,
  amount NUMERIC NOT NULL,
  vendor_name TEXT,
  expense_date DATE NOT NULL DEFAULT CURRENT_DATE,
  payment_method TEXT DEFAULT 'upi',
  gst_amount NUMERIC DEFAULT 0,
  receipt_url TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ------------------------------------------------------------------------------
-- 9. PROPOSALS TABLE (Quotations, B2B Scopes & Deliverables)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.proposals (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  client_id UUID REFERENCES public.clients(id) ON DELETE SET NULL,
  proposal_number TEXT,
  title TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'sent', 'accepted', 'rejected', 'expired')),
  total_amount NUMERIC NOT NULL DEFAULT 0,
  valid_until DATE,
  items JSONB,
  scope_of_work TEXT,
  terms TEXT,
  scope_summary TEXT,
  deliverables JSONB,
  payment_schedule JSONB,
  notes TEXT,
  converted_invoice_id UUID REFERENCES public.invoices(id) ON DELETE SET NULL,
  sent_at TIMESTAMPTZ,
  accepted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ------------------------------------------------------------------------------
-- 10. RECURRING TEMPLATES TABLE (Automated Monthly/Quarterly Retainers)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.recurring_templates (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  client_id UUID REFERENCES public.clients(id) ON DELETE SET NULL,
  template_name TEXT NOT NULL,
  title TEXT,
  frequency TEXT NOT NULL DEFAULT 'monthly' CHECK (frequency IN ('weekly', 'monthly', 'quarterly', 'yearly')),
  amount NUMERIC NOT NULL DEFAULT 0,
  next_run_date DATE NOT NULL,
  next_due DATE,
  tax_rate NUMERIC DEFAULT 18,
  payment_terms TEXT DEFAULT 'Net 15',
  notes TEXT,
  is_active BOOLEAN DEFAULT TRUE,
  items JSONB,
  last_generated_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ------------------------------------------------------------------------------
-- 11. SUBSCRIPTIONS TABLE (SaaS Plan Tiers & Razorpay Verification)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.subscriptions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE UNIQUE,
  plan_id TEXT NOT NULL DEFAULT 'starter' CHECK (plan_id IN ('starter', 'pro', 'agency')),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'past_due', 'canceled', 'trialing')),
  billing_cycle TEXT NOT NULL DEFAULT 'monthly' CHECK (billing_cycle IN ('monthly', 'yearly')),
  amount NUMERIC NOT NULL DEFAULT 0,
  currency TEXT NOT NULL DEFAULT 'INR',
  razorpay_order_id TEXT,
  razorpay_payment_id TEXT UNIQUE,
  current_period_start TIMESTAMPTZ DEFAULT NOW(),
  current_period_end TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ------------------------------------------------------------------------------
-- 12. BILLING ORDERS TABLE (Pending Order Reconciliation & Idempotency)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.billing_orders (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  order_id TEXT NOT NULL UNIQUE,
  plan_id TEXT NOT NULL CHECK (plan_id IN ('pro', 'agency')),
  billing_cycle TEXT NOT NULL CHECK (billing_cycle IN ('monthly', 'yearly')),
  amount NUMERIC NOT NULL,
  currency TEXT NOT NULL DEFAULT 'INR',
  status TEXT NOT NULL DEFAULT 'created' CHECK (status IN ('created', 'paid', 'failed')),
  razorpay_payment_id TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ==============================================================================
-- INDEXES FOR MAXIMUM QUERY PERFORMANCE
-- ==============================================================================
CREATE INDEX IF NOT EXISTS idx_invoices_user_id ON public.invoices(user_id);
CREATE INDEX IF NOT EXISTS idx_invoices_client_id ON public.invoices(client_id);
CREATE INDEX IF NOT EXISTS idx_invoices_status ON public.invoices(status);
CREATE INDEX IF NOT EXISTS idx_invoices_payment_token ON public.invoices(payment_token);
CREATE UNIQUE INDEX IF NOT EXISTS idx_invoices_user_number ON public.invoices(user_id, invoice_number);
CREATE INDEX IF NOT EXISTS idx_clients_user_id ON public.clients(user_id);
CREATE INDEX IF NOT EXISTS idx_payments_invoice_id ON public.payments(invoice_id);
CREATE INDEX IF NOT EXISTS idx_reminders_user_id ON public.reminders(user_id);
CREATE INDEX IF NOT EXISTS idx_expenses_user_id ON public.expenses(user_id);
CREATE INDEX IF NOT EXISTS idx_contracts_user_id ON public.contracts(user_id);
CREATE INDEX IF NOT EXISTS idx_subscriptions_user_id ON public.subscriptions(user_id);
CREATE INDEX IF NOT EXISTS idx_billing_orders_order_id ON public.billing_orders(order_id);

-- ==============================================================================
-- STORED PROCEDURES & RPC FUNCTIONS
-- ==============================================================================

-- 1. Sequential Invoice Number Generator (Atomic, Concurrency-Safe with Row Locking)
CREATE OR REPLACE FUNCTION public.generate_invoice_number(p_user_id UUID DEFAULT NULL)
RETURNS TEXT AS $$
DECLARE
  v_prefix TEXT;
  v_counter INTEGER;
  v_invoice_number TEXT;
  v_target_user UUID;
BEGIN
  -- Security check: derive from authenticated session, preventing cross-user sequence tampering
  v_target_user := COALESCE(auth.uid(), p_user_id);
  IF auth.uid() IS NOT NULL AND p_user_id IS NOT NULL AND auth.uid() <> p_user_id THEN
    v_target_user := auth.uid();
  END IF;

  IF v_target_user IS NULL THEN
    RAISE EXCEPTION 'User ID is required to generate invoice number';
  END IF;

  SELECT COALESCE(invoice_prefix, 'INV'), COALESCE(invoice_counter, 1)
  INTO v_prefix, v_counter
  FROM public.profiles
  WHERE id = v_target_user
  FOR UPDATE; -- Row-level lock to prevent concurrency race conditions

  IF NOT FOUND THEN
    v_prefix := 'INV';
    v_counter := 1;
  END IF;

  v_invoice_number := v_prefix || '-' || LPAD(v_counter::TEXT, 4, '0');

  UPDATE public.profiles
  SET invoice_counter = v_counter + 1,
      updated_at = NOW()
  WHERE id = v_target_user;

  RETURN v_invoice_number;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 2. Auto-Profile Creation Trigger on Auth Signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, business_name, invoice_prefix, invoice_counter)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)),
    COALESCE(NEW.raw_user_meta_data->>'business_name', split_part(NEW.email, '@', 1) || ' Enterprise'),
    'INV',
    1
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 3. Automatic Bidirectional Sync for Payment Fields (method <-> payment_method, paid_at <-> payment_date)
CREATE OR REPLACE FUNCTION public.sync_payment_fields()
RETURNS TRIGGER AS $$
BEGIN
  -- Sync timestamp / date
  IF NEW.paid_at IS NULL AND NEW.payment_date IS NOT NULL THEN
    NEW.paid_at := NEW.payment_date::TIMESTAMPTZ;
  ELSIF NEW.paid_at IS NOT NULL AND (NEW.payment_date IS NULL OR NEW.payment_date = CURRENT_DATE) THEN
    NEW.payment_date := (NEW.paid_at AT TIME ZONE 'UTC')::DATE;
  END IF;

  -- Sync method / payment_method
  IF NEW.method IS NULL AND NEW.payment_method IS NOT NULL THEN
    NEW.method := NEW.payment_method;
  ELSIF NEW.payment_method IS NULL AND NEW.method IS NOT NULL THEN
    NEW.payment_method := NEW.method;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_sync_payment_fields ON public.payments;
CREATE TRIGGER trg_sync_payment_fields
  BEFORE INSERT OR UPDATE ON public.payments
  FOR EACH ROW EXECUTE FUNCTION public.sync_payment_fields();

-- 4. Cross-Tenant Integrity Protection Trigger
CREATE OR REPLACE FUNCTION public.check_cross_tenant_payment()
RETURNS TRIGGER AS $$
DECLARE
  v_invoice_user UUID;
BEGIN
  SELECT user_id INTO v_invoice_user
  FROM public.invoices
  WHERE id = NEW.invoice_id;

  IF v_invoice_user IS NULL OR v_invoice_user <> NEW.user_id THEN
    RAISE EXCEPTION 'Cross-tenant violation: Invoice % does not belong to payment user %', NEW.invoice_id, NEW.user_id;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_check_payment_tenant ON public.payments;
CREATE TRIGGER trg_check_payment_tenant
  BEFORE INSERT OR UPDATE ON public.payments
  FOR EACH ROW EXECUTE FUNCTION public.check_cross_tenant_payment();

-- 5. Secure Public Invoice Lookup by Exact Token (Prevents IDOR via sequential/UUID IDs)
CREATE OR REPLACE FUNCTION public.get_public_invoice_by_token(p_token TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_invoice RECORD;
  v_items JSONB;
  v_sender RECORD;
  v_client JSONB;
  v_result JSONB;
BEGIN
  IF p_token IS NULL OR trim(p_token) = '' THEN
    RETURN NULL;
  END IF;

  -- Look up invoice strictly matching unique payment_token
  SELECT * INTO v_invoice
  FROM public.invoices
  WHERE payment_token = trim(p_token)
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  -- Fetch line items for this specific invoice
  SELECT COALESCE(jsonb_agg(to_jsonb(it) ORDER BY it.sort_order), '[]'::jsonb)
  INTO v_items
  FROM (
    SELECT id, description, quantity, unit, unit_price, sort_order
    FROM public.invoice_items
    WHERE invoice_id = v_invoice.id
  ) it;

  -- Fetch sender business profile (safe public fields only)
  SELECT
    COALESCE(business_name, full_name, 'Business') AS name,
    COALESCE(gst_number, '') AS gst,
    TRIM(CONCAT_WS(', ', NULLIF(address, ''), NULLIF(city, ''), NULLIF(state, ''))) AS address,
    COALESCE(phone, '') AS phone,
    COALESCE(upi_id, '') AS "upiId",
    COALESCE(bank_name, '') AS "bankName",
    COALESCE(bank_account, '') AS "bankAccount",
    COALESCE(bank_ifsc, '') AS "bankIfsc",
    COALESCE(msme_udyam_number, '') AS "msmeUdyam"
  INTO v_sender
  FROM public.profiles
  WHERE id = v_invoice.user_id;

  -- Fetch client details if attached
  IF v_invoice.client_id IS NOT NULL THEN
    SELECT to_jsonb(c) INTO v_client
    FROM (
      SELECT name, company_name, email, gst_number, city, state, address
      FROM public.clients
      WHERE id = v_invoice.client_id
    ) c;
  ELSE
    v_client := NULL;
  END IF;

  v_result := jsonb_build_object(
    'invoice', jsonb_build_object(
      'id', v_invoice.id,
      'invoice_number', v_invoice.invoice_number,
      'status', v_invoice.status,
      'total_amount', v_invoice.total_amount,
      'amount_due', v_invoice.amount_due,
      'discount_amount', v_invoice.discount_amount,
      'cgst_pct', v_invoice.cgst_pct,
      'sgst_pct', v_invoice.sgst_pct,
      'igst_pct', v_invoice.igst_pct,
      'issue_date', v_invoice.issue_date,
      'due_date', v_invoice.due_date,
      'paid_at', v_invoice.paid_at,
      'payment_terms', v_invoice.payment_terms,
      'late_fee_terms', v_invoice.late_fee_terms,
      'notes', v_invoice.notes
    ),
    'items', v_items,
    'sender', to_jsonb(v_sender),
    'client', v_client
  );

  RETURN v_result;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_public_invoice_by_token(TEXT) TO anon, authenticated, service_role;

-- ==============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES - 100% TENANT ISOLATION
-- ==============================================================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contracts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invoice_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reminders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.proposals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recurring_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.billing_orders ENABLE ROW LEVEL SECURITY;

-- Profiles: Users can view and update their own profile
CREATE POLICY "Users can view own profile" ON public.profiles FOR SELECT USING (auth.uid() = id);
CREATE POLICY "Users can update own profile" ON public.profiles FOR UPDATE USING (auth.uid() = id);
CREATE POLICY "Users can insert own profile" ON public.profiles FOR INSERT WITH CHECK (auth.uid() = id);

-- Clients: Owner isolation
CREATE POLICY "Users manage own clients" ON public.clients FOR ALL USING (auth.uid() = user_id);

-- Contracts: Owner isolation
CREATE POLICY "Users manage own contracts" ON public.contracts FOR ALL USING (auth.uid() = user_id);

-- Invoices: Strictly owner-isolated. Public reads MUST validate token via get_public_invoice_by_token() RPC
CREATE POLICY "Users manage own invoices" ON public.invoices FOR ALL USING (auth.uid() = user_id);

-- Invoice Items: Strictly owner-isolated via parent invoice
CREATE POLICY "Users manage invoice items" ON public.invoice_items FOR ALL USING (
  EXISTS (SELECT 1 FROM public.invoices WHERE public.invoices.id = public.invoice_items.invoice_id AND public.invoices.user_id = auth.uid())
);

-- Payments: Owner isolation
CREATE POLICY "Users manage own payments" ON public.payments FOR ALL USING (auth.uid() = user_id);

-- Reminders: Owner isolation
CREATE POLICY "Users manage own reminders" ON public.reminders FOR ALL USING (auth.uid() = user_id);

-- Expenses: Owner isolation
CREATE POLICY "Users manage own expenses" ON public.expenses FOR ALL USING (auth.uid() = user_id);

-- Proposals: Owner isolation
CREATE POLICY "Users manage own proposals" ON public.proposals FOR ALL USING (auth.uid() = user_id);

-- Recurring Templates: Owner isolation
CREATE POLICY "Users manage own recurring templates" ON public.recurring_templates FOR ALL USING (auth.uid() = user_id);

-- Subscriptions: Owner read-only isolation (Writes strictly restricted to backend service_role)
CREATE POLICY "Users can view own subscription" ON public.subscriptions FOR SELECT USING (auth.uid() = user_id);

-- Billing Orders: Owner isolation
CREATE POLICY "Users can view own billing orders" ON public.billing_orders FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can create own billing orders" ON public.billing_orders FOR INSERT WITH CHECK (auth.uid() = user_id);


alter table public.profiles
  add column if not exists privacy_notice_version text,
  add column if not exists privacy_accepted_at timestamptz;

alter table public.payments add column if not exists withheld_amount numeric;
alter table public.payments add column if not exists withheld_section text;

-- Record the remaining balance once, together with its receipt and reminder changes.
create or replace function public.settle_invoice(p_invoice_id uuid, p_method text, p_paid_at timestamptz,
  p_withheld numeric default 0, p_section text default null)
returns public.payments
language plpgsql security invoker set search_path = ''
as $$
declare
  bill public.invoices;
  receipt public.payments;
begin
  select * into strict bill from public.invoices
    where id = p_invoice_id and user_id = auth.uid() for update;
  if bill.status = 'paid' then
    select * into strict receipt from public.payments
      where invoice_id = bill.id and user_id = auth.uid() order by created_at desc, id desc limit 1;
    return receipt;
  end if;
  if bill.status in ('draft','cancelled') or bill.amount_due <= 0
    or p_withheld is null or p_withheld < 0 or p_withheld >= bill.amount_due or p_withheld <> round(p_withheld,2)
    or (p_withheld > 0 and (p_section is null or p_section not in ('194J','194C')))
    or p_method is null or p_method not in ('upi','bank_transfer','cash','cheque','other') or p_paid_at is null then
    raise exception 'An issued invoice with a balance, payment date and valid method is required';
  end if;
  insert into public.payments(user_id, invoice_id, amount, method, payment_method, paid_at, payment_date, withheld_amount, withheld_section)
    values (bill.user_id, bill.id, bill.amount_due - p_withheld, p_method, p_method, p_paid_at,
            (p_paid_at at time zone 'Asia/Kolkata')::date, p_withheld, case when p_withheld > 0 then p_section end) returning * into receipt;
  update public.invoices set status = 'paid', paid_at = p_paid_at, amount_due = 0,
    amount_paid = coalesce(bill.amount_paid,0) + bill.amount_due where id = bill.id;
  update public.reminders set status = 'skipped'
    where invoice_id = bill.id and user_id = bill.user_id and status = 'scheduled';
  return receipt;
end;
$$;
revoke all on function public.settle_invoice(uuid,text,timestamptz,numeric,text) from public, anon;
grant execute on function public.settle_invoice(uuid,text,timestamptz,numeric,text) to authenticated;
alter table public.invoices add column if not exists issue_request uuid,
  add column if not exists promised_on date, add column if not exists collection_blocker text;
create unique index if not exists invoices_issue_request on public.invoices(user_id,issue_request);
alter table public.reminders add column if not exists last_opened_at timestamptz,
  add column if not exists open_count integer not null default 0;

create or replace function public.issue_invoice(p_request uuid,p_details jsonb,p_items jsonb)
returns uuid language plpgsql security invoker set search_path = public, pg_temp as $$
declare
  owner_id uuid := auth.uid();
  bill public.invoices;
  reference text;
  kind text := p_details->>'kind';
  net numeric;
  reduction numeric;
begin
  if owner_id is null or p_request is null then raise exception 'Missing account or request'; end if;
  perform pg_advisory_xact_lock(hashtextextended(owner_id::text || p_request::text,0));
  select id into bill.id from public.invoices where user_id=owner_id and issue_request=p_request;
  if found then return bill.id; end if;
  bill := jsonb_populate_record(null::public.invoices,p_details);
  if bill.status is null or bill.status not in ('draft','sent') or kind is null or kind not in ('tax_invoice','credit_note','proforma')
     or bill.client_id is null or bill.issue_date is null or bill.due_date is null or bill.due_date < bill.issue_date
     or jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items)=0 then raise exception 'Check client, dates and line items'; end if;
  if not exists(select from public.clients where id=bill.client_id and user_id=owner_id) or
     (bill.contract_id is not null and not exists(select from public.contracts where id=bill.contract_id and user_id=owner_id and client_id=bill.client_id))
     then raise exception 'Invalid client or contract'; end if;
  if exists(select from jsonb_to_recordset(p_items) i(description text,qty numeric,rate numeric)
            where nullif(trim(description),'') is null or qty is null or qty<=0 or rate is null or rate<0)
     then raise exception 'Check item description, quantity and rate'; end if;
  select sum(round(i.qty*i.rate,2)) into net from jsonb_to_recordset(p_items) i(qty numeric,rate numeric);
  if bill.discount_pct not between 0 and 100 or bill.discount_amount not between 0 and net
    or bill.cgst_pct not between 0 and 100 or bill.sgst_pct not between 0 and 100 or bill.igst_pct not between 0 and 100
    then raise exception 'Check discount and tax rates'; end if;
  reduction := case when bill.discount_pct>0 then round(net*bill.discount_pct/100,2) else round(coalesce(bill.discount_amount,0),2) end;
  bill.taxable_amount := net-reduction;
  bill.cgst_amount := round(bill.taxable_amount*coalesce(bill.cgst_pct,0)/100,2);
  bill.sgst_amount := round(bill.taxable_amount*coalesce(bill.sgst_pct,0)/100,2);
  bill.igst_amount := round(bill.taxable_amount*coalesce(bill.igst_pct,0)/100,2);
  bill.total_amount := bill.taxable_amount+bill.cgst_amount+bill.sgst_amount+bill.igst_amount;
  if bill.total_amount<=0 then raise exception 'Invoice total must be positive'; end if;
  reference := public.generate_invoice_number(owner_id);
  if kind<>'tax_invoice' then reference := (case when kind='proforma' then 'PI-' else 'CN-' end)||regexp_replace(reference,'^[A-Z]+-',''); end if;
  insert into public.invoices(user_id,issue_request,invoice_number,client_id,contract_id,issue_date,due_date,payment_terms,late_fee_terms,
    notes,client_notes,subtotal,discount_pct,discount_amount,taxable_amount,cgst_pct,sgst_pct,igst_pct,cgst_amount,sgst_amount,igst_amount,
    total_amount,amount_due,status,reminders_enabled,sent_at)
  values(owner_id,p_request,reference,bill.client_id,bill.contract_id,bill.issue_date,bill.due_date,bill.payment_terms,bill.late_fee_terms,
    bill.notes,bill.notes,net,coalesce(bill.discount_pct,0),reduction,bill.taxable_amount,coalesce(bill.cgst_pct,0),coalesce(bill.sgst_pct,0),coalesce(bill.igst_pct,0),
    bill.cgst_amount,bill.sgst_amount,bill.igst_amount,bill.total_amount,bill.total_amount,bill.status,bill.status='sent',case when bill.status='sent' then now() end)
  returning id into bill.id;
  insert into public.invoice_items(invoice_id,description,quantity,unit,unit_price,sort_order)
    select bill.id,trim(item->>'description'),(item->>'qty')::numeric,item->>'unit',(item->>'rate')::numeric,position-1
    from jsonb_array_elements(p_items) with ordinality as lines(item,position);
  if bill.status='sent' then
    insert into public.reminders(user_id,invoice_id,channel,status,scheduled_at,days_overdue,used_contract_context)
      select owner_id,bill.id,'whatsapp','scheduled',(bill.due_date+days+time '09:00') at time zone 'Asia/Kolkata',days,bill.contract_id is not null
      from unnest(array[7,14,30]) days;
  end if;
  return bill.id;
end;
$$;

create or replace function public.record_whatsapp_open(p_invoice uuid,p_reminder uuid default null)
returns void language plpgsql security invoker set search_path = '' as $$
begin
  perform 1 from public.invoices where id=p_invoice and user_id=auth.uid() and amount_due>0
    and status not in ('paid','draft','cancelled') for update;
  if not found then raise exception 'Invoice is no longer outstanding'; end if;
  if p_reminder is not null then
    update public.reminders set last_opened_at=now(), open_count=open_count+1
      where id=p_reminder and invoice_id=p_invoice and user_id=auth.uid() and channel='whatsapp';
    if not found then raise exception 'Reminder unavailable'; end if;
  else
    insert into public.reminders(user_id,invoice_id,channel,status,scheduled_at,last_opened_at,open_count)
      values(auth.uid(),p_invoice,'whatsapp','opened',now(),now(),1);
  end if;
end;
$$;
alter table public.reminders drop constraint if exists reminders_status_check;
alter table public.reminders add constraint reminders_status_check check(status in ('scheduled','sent','skipped','failed','opened','delivered'));
revoke all on function public.issue_invoice(uuid,jsonb,jsonb),public.record_whatsapp_open(uuid,uuid) from public, anon;
grant execute on function public.issue_invoice(uuid,jsonb,jsonb),public.record_whatsapp_open(uuid,uuid) to authenticated;

-- 20261205000001_billing.sql
-- NULL gateway identifies orders created before exclusive server-side creation.
alter table public.billing_orders
  add column if not exists gateway text check (gateway in ('native_upi', 'youpi', 'razorpay')),
  add column if not exists submitted_reference text,
  add column if not exists reconciled_at timestamptz,
  add column if not exists fulfilled_period_end timestamptz;

drop policy if exists "Users can create own billing orders" on public.billing_orders;
revoke insert, update, delete, truncate on public.billing_orders, public.subscriptions from public, anon, authenticated;
grant select on public.billing_orders, public.subscriptions to authenticated;
grant select, insert, update on public.billing_orders, public.subscriptions to service_role;

-- Old releases could record duplicated references. Keep those records readable
-- while enforcing uniqueness for every newly reconciled order.
create unique index if not exists billing_orders_reconciled_reference
  on public.billing_orders (razorpay_payment_id) where reconciled_at is not null;

create or replace function public.reconcile_billing_order(
  p_order_id text, p_gateway text, p_reference text, p_received_amount numeric, p_currency text
) returns timestamptz language plpgsql security invoker set search_path = '' as $$
declare
  purchase public.billing_orders;
  current_sub public.subscriptions;
  end_date timestamptz;
begin
  if nullif(btrim(p_reference), '') is null or p_reference <> btrim(p_reference) then
    raise exception 'A verified payment reference is required';
  end if;
  select * into strict purchase from public.billing_orders where order_id=p_order_id for update;
  if purchase.gateway is null or purchase.gateway is distinct from p_gateway then
    raise exception 'Payment gateway mismatch or legacy order requires review';
  end if;
  if p_received_amount is distinct from purchase.amount or p_received_amount <= 0
     or p_currency is distinct from purchase.currency or p_currency <> 'INR' then
    raise exception 'Payment amount or currency does not match the order';
  end if;
  if purchase.status='paid' and purchase.razorpay_payment_id=p_reference then
    return purchase.fulfilled_period_end;
  end if;
  if purchase.status <> 'created' then raise exception 'Order is already closed'; end if;
  if p_gateway='native_upi' and purchase.submitted_reference is distinct from p_reference then
    raise exception 'Reference does not match the submitted bank reference';
  end if;

  -- Serialize confirmations for one account and reject reuse including legacy receipts.
  perform 1 from public.profiles where id=purchase.user_id for update;
  if exists (select from public.billing_orders where status='paid' and razorpay_payment_id=p_reference)
     or exists (select from public.subscriptions where razorpay_payment_id=p_reference) then
    raise exception 'Payment already applied to an order';
  end if;
  select * into current_sub from public.subscriptions where user_id=purchase.user_id;
  end_date := (case when current_sub.plan_id=purchase.plan_id and current_sub.status='active'
                    then greatest(now(),current_sub.current_period_end) else now() end)
      + case when purchase.billing_cycle='yearly' then interval '365 days' else interval '30 days' end;
  insert into public.subscriptions(user_id,plan_id,status,billing_cycle,amount,currency,
    razorpay_order_id,razorpay_payment_id,current_period_start,current_period_end)
    values (purchase.user_id,purchase.plan_id,'active',purchase.billing_cycle,purchase.amount,
            purchase.currency,p_order_id,p_reference,now(),end_date)
    on conflict(user_id) do update set plan_id=excluded.plan_id,status=excluded.status,
      billing_cycle=excluded.billing_cycle,amount=excluded.amount,currency=excluded.currency,
      razorpay_order_id=excluded.razorpay_order_id,razorpay_payment_id=excluded.razorpay_payment_id,
      current_period_start=excluded.current_period_start,current_period_end=excluded.current_period_end,updated_at=now();
  update public.billing_orders set status='paid',razorpay_payment_id=p_reference,
    reconciled_at=now(),fulfilled_period_end=end_date,updated_at=now() where id=purchase.id;
  return end_date;
end;
$$;
revoke all on function public.reconcile_billing_order(text,text,text,numeric,text) from public, anon, authenticated;
grant execute on function public.reconcile_billing_order(text,text,text,numeric,text) to service_role;

-- 20261205000002_credit_notes.sql
-- Linked credit documents reduce the original receivable and never create a cash receipt.
alter table public.invoices
  add column if not exists document_kind text not null default 'tax_invoice'
    check (document_kind in ('tax_invoice','proforma','credit_note')),
  add column if not exists original_invoice_id uuid references public.invoices(id) deferrable initially deferred,
  add column if not exists credit_applied_at timestamptz,
  add column if not exists credited_amount numeric not null default 0 check (credited_amount >= 0);
create index if not exists invoices_original_invoice_idx on public.invoices(original_invoice_id);

-- Preserve historical receipts and original balances. An operator can link and apply an old note
-- after confirming the adjustment has not already been accounted for outside Settlr.
update public.invoices set document_kind='proforma', amount_due=0, reminders_enabled=false
where document_kind='tax_invoice' and invoice_number like 'PI-%'
  and coalesce(notes,'') like 'PROFORMA INVOICE:%';
update public.invoices set document_kind='credit_note', amount_due=0, reminders_enabled=false
where document_kind='tax_invoice' and invoice_number like 'CN-%'
  and (coalesce(notes,'') like '[Credit Note for Invoice #%' or coalesce(notes,'') like 'GST CREDIT NOTE%');
update public.reminders r set status='skipped'
from public.invoices i where i.id=r.invoice_id and i.document_kind in ('credit_note','proforma') and r.status='scheduled';

alter table public.invoices drop constraint if exists invoices_noncollectible_balance;
alter table public.invoices add constraint invoices_noncollectible_balance
  check(document_kind='tax_invoice' or (amount_due=0 and not coalesce(reminders_enabled,false)));

-- Estimates become collectible only on conversion. Preserve receipts on historical estimates.
create or replace function public.convert_proforma(p_invoice uuid)
returns text language plpgsql security invoker set search_path = '' as $$
declare
  estimate public.invoices;
  reference text;
  balance numeric;
begin
  select * into strict estimate from public.invoices
    where id=p_invoice and user_id=auth.uid() for update;
  if estimate.document_kind='tax_invoice' then return estimate.invoice_number; end if;
  if estimate.document_kind<>'proforma' or estimate.status='cancelled' then
    raise exception 'Choose a current proforma invoice';
  end if;
  reference := public.generate_invoice_number(estimate.user_id);
  balance := case when estimate.status='paid' then 0 else greatest(estimate.total_amount -
    greatest(coalesce(estimate.amount_paid,0),(select coalesce(sum(amount+coalesce(withheld_amount,0)),0)
      from public.payments where invoice_id=estimate.id)),0) end;
  update public.invoices set document_kind='tax_invoice',invoice_number=reference,amount_due=balance,
    status=case when status='draft' then 'sent' else status end,sent_at=coalesce(sent_at,now()),
    reminders_enabled=balance>0,notes=regexp_replace(notes,'^PROFORMA INVOICE:[^\n]*(\n|$)','')
    where id=estimate.id;
  if balance>0 then
    insert into public.reminders(user_id,invoice_id,channel,status,scheduled_at,days_overdue,used_contract_context)
      select estimate.user_id,estimate.id,'whatsapp','scheduled',
             (estimate.due_date+days+time '09:00') at time zone 'Asia/Kolkata',days,estimate.contract_id is not null
      from unnest(array[7,14,30]) days
      where not exists(select from public.reminders where invoice_id=estimate.id and days_overdue=days
        and status in ('scheduled','sent','delivered'));
  end if;
  return reference;
end;
$$;
revoke all on function public.convert_proforma(uuid) from public, anon;
grant execute on function public.convert_proforma(uuid) to authenticated;

-- Posting, including a saved draft, is serialized against both other credits and payment settlement.
create or replace function public.post_credit_note(p_credit uuid,p_original_number text)
returns uuid language plpgsql security invoker set search_path = '' as $$
declare
  credit public.invoices;
  original public.invoices;
begin
  select * into strict credit from public.invoices
    where id=p_credit and user_id=auth.uid() and document_kind='credit_note' for update;
  if credit.credit_applied_at is not null then return credit.id; end if;
  if credit.status in ('cancelled','paid','partially_paid') or credit.total_amount<=0
    or exists(select from public.payments where invoice_id=credit.id) then
    raise exception 'Only an unsettled credit note can be applied';
  end if;
  select * into original from public.invoices
    where user_id=auth.uid() and client_id=credit.client_id and document_kind='tax_invoice'
      and ((credit.original_invoice_id is not null and id=credit.original_invoice_id)
        or (credit.original_invoice_id is null and invoice_number=trim(p_original_number))) for update;
  if not found or original.status in ('draft','cancelled','paid') then
    raise exception 'Choose an issued invoice for the same client';
  end if;
  if credit.total_amount>original.amount_due then
    raise exception 'Credit exceeds the outstanding balance on %',original.invoice_number;
  end if;
  update public.invoices set amount_due=amount_due-credit.total_amount,
    credited_amount=credited_amount+credit.total_amount,
    reminders_enabled=case when amount_due=credit.total_amount then false else reminders_enabled end where id=original.id;
  update public.invoices set original_invoice_id=original.id,credit_applied_at=now(),
    status='sent',sent_at=coalesce(sent_at,now()),amount_due=0,reminders_enabled=false where id=credit.id;
  if original.amount_due=credit.total_amount then
    update public.reminders set status='skipped' where invoice_id=original.id and status='scheduled';
  end if;
  return credit.id;
end;
$$;

create or replace function public.issue_invoice(p_request uuid,p_details jsonb,p_items jsonb)
returns uuid language plpgsql security invoker set search_path = public, pg_temp as $$
declare
  owner_id uuid := auth.uid();
  bill public.invoices;
  reference text;
  kind text := p_details->>'kind';
  net numeric;
  reduction numeric;
  original_id uuid;
  original_number text;
begin
  if owner_id is null or p_request is null then raise exception 'Missing account or request'; end if;
  perform pg_advisory_xact_lock(hashtextextended(owner_id::text || p_request::text,0));
  select id into bill.id from public.invoices where user_id=owner_id and issue_request=p_request;
  if found then return bill.id; end if;
  bill := jsonb_populate_record(null::public.invoices,p_details);
  if bill.status is null or bill.status not in ('draft','sent') or kind is null or kind not in ('tax_invoice','credit_note','proforma')
     or bill.client_id is null or bill.issue_date is null or bill.due_date is null or bill.due_date < bill.issue_date
     or jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items)=0 then raise exception 'Check client, dates and line items'; end if;
  if not exists(select from public.clients where id=bill.client_id and user_id=owner_id) or
     (bill.contract_id is not null and not exists(select from public.contracts where id=bill.contract_id and user_id=owner_id and client_id=bill.client_id))
     then raise exception 'Invalid client or contract'; end if;
  if exists(select from jsonb_to_recordset(p_items) i(description text,qty numeric,rate numeric)
            where nullif(trim(description),'') is null or qty is null or qty<=0 or rate is null or rate<0)
     then raise exception 'Check item description, quantity and rate'; end if;
  select sum(round(i.qty*i.rate,2)) into net from jsonb_to_recordset(p_items) i(qty numeric,rate numeric);
  if bill.discount_pct not between 0 and 100 or bill.discount_amount not between 0 and net
    or bill.cgst_pct not between 0 and 100 or bill.sgst_pct not between 0 and 100 or bill.igst_pct not between 0 and 100
    then raise exception 'Check discount and tax rates'; end if;
  reduction := case when bill.discount_pct>0 then round(net*bill.discount_pct/100,2) else round(coalesce(bill.discount_amount,0),2) end;
  bill.taxable_amount := net-reduction;
  bill.cgst_amount := round(bill.taxable_amount*coalesce(bill.cgst_pct,0)/100,2);
  bill.sgst_amount := round(bill.taxable_amount*coalesce(bill.sgst_pct,0)/100,2);
  bill.igst_amount := round(bill.taxable_amount*coalesce(bill.igst_pct,0)/100,2);
  bill.total_amount := bill.taxable_amount+bill.cgst_amount+bill.sgst_amount+bill.igst_amount;
  if bill.total_amount<=0 then raise exception 'Invoice total must be positive'; end if;
  if kind='credit_note' then
    -- Older clients included the invoice number in the note prefix.
    original_number := coalesce(nullif(trim(p_details->>'original_number'),''),
      substring(bill.notes from '^\[Credit Note for Invoice #([^|]+) \| Reason:'));
    select i.id into original_id from public.invoices i
      where i.user_id=owner_id and i.client_id=bill.client_id and i.invoice_number=trim(original_number)
        and i.document_kind='tax_invoice' and i.status not in ('draft','cancelled','paid') and i.amount_due>0;
    if not found then raise exception 'Select an outstanding invoice for the same client'; end if;
  end if;
  reference := public.generate_invoice_number(owner_id);
  if kind<>'tax_invoice' then reference := (case when kind='proforma' then 'PI-' else 'CN-' end)||regexp_replace(reference,'^[A-Z]+-',''); end if;
  insert into public.invoices(document_kind,original_invoice_id,user_id,issue_request,invoice_number,client_id,contract_id,issue_date,due_date,payment_terms,late_fee_terms,
    notes,client_notes,subtotal,discount_pct,discount_amount,taxable_amount,cgst_pct,sgst_pct,igst_pct,cgst_amount,sgst_amount,igst_amount,
    total_amount,amount_due,status,reminders_enabled,sent_at)
  values(kind,original_id,owner_id,p_request,reference,bill.client_id,bill.contract_id,bill.issue_date,bill.due_date,bill.payment_terms,bill.late_fee_terms,
    bill.notes,bill.notes,net,coalesce(bill.discount_pct,0),reduction,bill.taxable_amount,coalesce(bill.cgst_pct,0),coalesce(bill.sgst_pct,0),coalesce(bill.igst_pct,0),
    bill.cgst_amount,bill.sgst_amount,bill.igst_amount,bill.total_amount,case when kind='tax_invoice' then bill.total_amount else 0 end,bill.status,bill.status='sent' and kind='tax_invoice',case when bill.status='sent' then now() end)
  returning id into bill.id;
  insert into public.invoice_items(invoice_id,description,quantity,unit,unit_price,sort_order)
    select bill.id,trim(item->>'description'),(item->>'qty')::numeric,item->>'unit',(item->>'rate')::numeric,position-1
    from jsonb_array_elements(p_items) with ordinality as lines(item,position);
  if bill.status='sent' and kind='credit_note' then
    perform public.post_credit_note(bill.id,original_number);
  elsif bill.status='sent' and kind='tax_invoice' then
    insert into public.reminders(user_id,invoice_id,channel,status,scheduled_at,days_overdue,used_contract_context)
      select owner_id,bill.id,'whatsapp','scheduled',(bill.due_date+days+time '09:00') at time zone 'Asia/Kolkata',days,bill.contract_id is not null
      from unnest(array[7,14,30]) days;
  end if;
  return bill.id;
end;
$$;

revoke all on function public.post_credit_note(uuid,text) from public, anon;
grant execute on function public.post_credit_note(uuid,text) to authenticated;

CREATE OR REPLACE FUNCTION public.get_public_invoice_by_token(p_token TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_invoice RECORD;
  v_items JSONB;
  v_sender RECORD;
  v_client JSONB;
  v_result JSONB;
BEGIN
  IF p_token IS NULL OR trim(p_token) = '' THEN
    RETURN NULL;
  END IF;

  -- Look up invoice strictly matching unique payment_token
  SELECT * INTO v_invoice
  FROM public.invoices
  WHERE payment_token = trim(p_token)
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  -- Fetch line items for this specific invoice
  SELECT COALESCE(jsonb_agg(to_jsonb(it) ORDER BY it.sort_order), '[]'::jsonb)
  INTO v_items
  FROM (
    SELECT id, description, quantity, unit, unit_price, sort_order
    FROM public.invoice_items
    WHERE invoice_id = v_invoice.id
  ) it;

  -- Fetch sender business profile (safe public fields only)
  SELECT
    COALESCE(business_name, full_name, 'Business') AS name,
    COALESCE(gst_number, '') AS gst,
    TRIM(CONCAT_WS(', ', NULLIF(address, ''), NULLIF(city, ''), NULLIF(state, ''))) AS address,
    COALESCE(phone, '') AS phone,
    COALESCE(upi_id, '') AS "upiId",
    COALESCE(bank_name, '') AS "bankName",
    COALESCE(bank_account, '') AS "bankAccount",
    COALESCE(bank_ifsc, '') AS "bankIfsc",
    COALESCE(msme_udyam_number, '') AS "msmeUdyam"
  INTO v_sender
  FROM public.profiles
  WHERE id = v_invoice.user_id;

  -- Fetch client details if attached
  IF v_invoice.client_id IS NOT NULL THEN
    SELECT to_jsonb(c) INTO v_client
    FROM (
      SELECT name, company_name, email, gst_number, city, state, address
      FROM public.clients
      WHERE id = v_invoice.client_id
    ) c;
  ELSE
    v_client := NULL;
  END IF;

  v_result := jsonb_build_object(
    'invoice', jsonb_build_object(
      'id', v_invoice.id,
      'invoice_number', v_invoice.invoice_number,
      'document_kind', v_invoice.document_kind,
      'credited_amount', v_invoice.credited_amount,
      'credit_applied_at', v_invoice.credit_applied_at,
      'status', v_invoice.status,
      'total_amount', v_invoice.total_amount,
      'amount_due', v_invoice.amount_due,
      'discount_amount', v_invoice.discount_amount,
      'cgst_pct', v_invoice.cgst_pct,
      'sgst_pct', v_invoice.sgst_pct,
      'igst_pct', v_invoice.igst_pct,
      'issue_date', v_invoice.issue_date,
      'due_date', v_invoice.due_date,
      'paid_at', v_invoice.paid_at,
      'payment_terms', v_invoice.payment_terms,
      'late_fee_terms', v_invoice.late_fee_terms,
      'notes', v_invoice.notes
    ),
    'items', v_items,
    'sender', to_jsonb(v_sender),
    'client', v_client
  );

  RETURN v_result;
END;
$$;

-- 20261205000003_proposals.sql
-- Lock the accepted proposal until its issued invoice and back-reference commit together.
create or replace function public.convert_proposal_invoice(p_proposal uuid, p_details jsonb, p_items jsonb)
returns uuid language plpgsql security invoker set search_path = '' as $$
declare
  quote public.proposals;
  invoice_id uuid;
begin
  select * into strict quote from public.proposals
    where id = p_proposal and user_id = auth.uid() for update;
  if quote.status <> 'accepted' then
    raise exception 'Accept this proposal before converting it.';
  end if;
  if quote.converted_invoice_id is not null then
    return quote.converted_invoice_id;
  end if;
  if p_details->>'kind' is distinct from 'tax_invoice' or p_details->>'status' is distinct from 'sent' then
    raise exception 'Conversion requires an issued invoice.';
  end if;
  if quote.client_id is not null and (p_details->>'client_id')::uuid is distinct from quote.client_id then
    raise exception 'The invoice must use the client on the accepted proposal.';
  end if;
  invoice_id := public.issue_invoice(gen_random_uuid(), p_details, p_items);
  update public.proposals set converted_invoice_id = invoice_id where id = quote.id;
  return invoice_id;
end;
$$;
revoke all on function public.convert_proposal_invoice(uuid,jsonb,jsonb) from public, anon;
grant execute on function public.convert_proposal_invoice(uuid,jsonb,jsonb) to authenticated;

-- 20261205000004_client_balances.sql
-- Summarize documents and receipts separately so split payments never duplicate an invoice.
create or replace function public.client_balances(p_client_id uuid default null)
returns table (
  id uuid, name text, company_name text, email text, phone text, whatsapp text, city text,
  created_at timestamptz, invoice_count bigint, net_invoiced numeric, credits_applied numeric,
  cash_received numeric, outstanding numeric, overdue_count bigint
)
language sql stable security invoker set search_path = '' as $$
  with issued as (
    select i.* from public.invoices i
    where i.user_id = auth.uid() and (p_client_id is null or i.client_id = p_client_id)
      and i.document_kind = 'tax_invoice' and i.status not in ('draft','cancelled')
  ), totals as (
    select i.client_id, count(*) as invoice_count, sum(i.total_amount - i.credited_amount) as net_invoiced,
      sum(i.credited_amount) as credits_applied,
      coalesce(sum(i.amount_due) filter (where i.status <> 'paid'), 0) as outstanding,
      count(*) filter (where i.status <> 'paid' and i.amount_due > 0
        and (i.status = 'overdue' or i.due_date < (now() at time zone 'Asia/Kolkata')::date)) as overdue_count
    from issued i group by i.client_id
  ), receipts as (
    select i.client_id, sum(p.amount) as cash_received
    from public.invoices i join public.payments p on p.invoice_id = i.id and p.user_id = i.user_id
    where i.user_id = auth.uid() and (p_client_id is null or i.client_id = p_client_id)
    group by i.client_id
  )
  select c.id, c.name, c.company_name, c.email, c.phone, c.whatsapp, c.city, c.created_at,
    coalesce(t.invoice_count, 0), coalesce(t.net_invoiced, 0), coalesce(t.credits_applied, 0),
    coalesce(r.cash_received, 0), coalesce(t.outstanding, 0), coalesce(t.overdue_count, 0)
  from public.clients c
  left join totals t on t.client_id = c.id left join receipts r on r.client_id = c.id
  where c.user_id = auth.uid() and ((p_client_id is null and c.is_archived is not true) or c.id = p_client_id);
$$;
revoke all on function public.client_balances(uuid) from public, anon;
grant execute on function public.client_balances(uuid) to authenticated;

-- 20261205000005_receivables.sql
-- Calculate totals before PostgREST limits the number of returned rows.
create or replace function public.receivable_summary()
returns table (outstanding numeric, overdue numeric, collected numeric)
language sql stable security invoker set search_path = '' as $$
  with clock as (select now() at time zone 'Asia/Kolkata' as local_now),
  open_invoices as (
    select i.amount_due, i.status, i.due_date from public.invoices i
    where i.user_id = auth.uid() and i.document_kind = 'tax_invoice'
      and i.status not in ('paid','cancelled','draft') and i.amount_due > 0
  )
  select
    coalesce((select sum(amount_due) from open_invoices),0),
    coalesce((select sum(amount_due) from open_invoices where status = 'overdue' or due_date < local_now::date),0),
    coalesce((select sum(amount) from public.payments where user_id = auth.uid()
      and paid_at >= date_trunc('month',local_now) at time zone 'Asia/Kolkata' and paid_at <= now()),0)
  from clock;
$$;
revoke all on function public.receivable_summary() from public, anon;
grant execute on function public.receivable_summary() to authenticated;
