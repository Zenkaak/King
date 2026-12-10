-- Ensure dual Till & PayBill payout destination columns exist on payment_configs
ALTER TABLE public.payment_configs
  ADD COLUMN IF NOT EXISTS payout_method text NOT NULL DEFAULT 'till',
  ADD COLUMN IF NOT EXISTS account_reference text,
  ADD COLUMN IF NOT EXISTS till_party_b text,
  ADD COLUMN IF NOT EXISTS paybill_party_b text,
  ADD COLUMN IF NOT EXISTS default_payout_method text NOT NULL DEFAULT 'till';

UPDATE public.payment_configs
SET
  default_payout_method = CASE
    WHEN COALESCE(default_payout_method, payout_method, 'till') = 'paybill' OR account_type = 'CustomerPayBillOnline' THEN 'paybill'
    ELSE 'till'
  END,
  payout_method = CASE
    WHEN COALESCE(payout_method, default_payout_method, 'till') = 'paybill' OR account_type = 'CustomerPayBillOnline' THEN 'paybill'
    ELSE 'till'
  END,
  till_party_b = COALESCE(
    till_party_b,
    CASE WHEN COALESCE(payout_method, 'till') <> 'paybill' AND account_type IS DISTINCT FROM 'CustomerPayBillOnline' THEN party_b ELSE NULL END
  ),
  paybill_party_b = COALESCE(
    paybill_party_b,
    CASE WHEN COALESCE(payout_method, 'till') = 'paybill' OR account_type = 'CustomerPayBillOnline' THEN party_b ELSE NULL END
  )
WHERE party_b IS NOT NULL
  AND (till_party_b IS NULL OR paybill_party_b IS NULL);
