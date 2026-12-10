-- Support idempotent buyer checkout and secure order chat token storage.
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS checkout_idempotency_key text,
  ADD COLUMN IF NOT EXISTS checkout_fingerprint text,
  ADD COLUMN IF NOT EXISTS customer_chat_token_hash text;

CREATE UNIQUE INDEX IF NOT EXISTS orders_tenant_checkout_idempotency_uidx
  ON public.orders (tenant_id, checkout_idempotency_key)
  WHERE checkout_idempotency_key IS NOT NULL;
