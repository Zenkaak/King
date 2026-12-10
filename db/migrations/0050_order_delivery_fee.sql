-- Keep checkout delivery fees available on existing Kingsley databases.
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS delivery_fee_minor bigint NOT NULL DEFAULT 0;
