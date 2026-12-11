import { brandedEmail, sendTenantTransactionalEmail } from './email.js';
import { resolveSafeMediaUrl } from './storageUrl.js';

const env = (key: string) => String((globalThis as any).process?.env?.[key] || '').trim();
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isValidEmailAddress(value: unknown): value is string {
  return EMAIL_REGEX.test(String(value || '').trim());
}

export function shopEmailOrderUrl(_slug: string, orderNumber: string, seller = false) {
  const base = (env('APP_URL') || env('DASNET_PUBLIC_URL') || 'https://blackhole.co.ke').replace(/\/$/, '');
  return seller
    ? base + '/dashboard/' + encodeURIComponent(orderNumber)
    : base + '/order-detail?order=' + encodeURIComponent(orderNumber);
}

export async function orderEmailItems(sql: any, tenantId: string, orderId: string) {
  const rows = await sql`
    SELECT oi.product_name, oi.quantity, oi.line_total_minor, oi.unit_price_minor, p.images
    FROM public.order_items oi
    LEFT JOIN public.products p ON p.id = oi.product_id AND p.tenant_id = oi.tenant_id
    WHERE oi.tenant_id = ${tenantId} AND oi.order_id = ${orderId}
    ORDER BY oi.created_at ASC
    LIMIT 8
  `;
  return rows.map((row: any) => {
    let images: any[] = Array.isArray(row.images) ? row.images : [];
    if (typeof row.images === 'string') {
      try {
        const parsed = JSON.parse(row.images);
        images = Array.isArray(parsed) ? parsed : [];
      } catch {
        images = [];
      }
    }
    const first = images[0];
    const raw =
      typeof first === 'string'
        ? first
        : String(first?.url || first?.src || first?.publicUrl || first?.public_url || first?.key || first?.path || '');
    const imageUrl = resolveSafeMediaUrl(raw);
    const total = (
      Number(row.line_total_minor ?? Number(row.unit_price_minor || 0) * Number(row.quantity || 1)) / 100
    ).toLocaleString('en-KE', { style: 'currency', currency: 'KES' });
    return {
      name: String(row.product_name || 'Product'),
      quantity: Math.max(1, Number(row.quantity) || 1),
      lineTotal: total,
      imageUrl,
    };
  });
}

export async function sendOrderLifecycleEmails(params: {
  sql: any;
  tenantId: string;
  orderNumber: string;
  shopName: string;
  buyerEmail?: string | null;
  sellerEmail?: string | null;
  buyerSubject?: string;
  buyerHeading?: string;
  buyerIntro?: string;
  buyerDetails?: Record<string, string>;
  buyerButtonLabel?: string;
  buyerButtonUrl?: string;
  buyerIdempotencyKey?: string;
  sellerSubject?: string;
  sellerHeading?: string;
  sellerIntro?: string;
  sellerDetails?: Record<string, string>;
  sellerButtonLabel?: string;
  sellerButtonUrl?: string;
  sellerIdempotencyKey?: string;
  items?: Array<{ name: string; quantity: number; lineTotal: string; imageUrl?: string }>;
}) {
  const tasks: Array<{ role: 'buyer' | 'seller'; run: Promise<any> }> = [];
  const cleanBuyer = String(params.buyerEmail || '').trim();
  if (isValidEmailAddress(cleanBuyer) && params.buyerHeading && params.buyerIntro && params.buyerSubject) {
    const buyerMail = brandedEmail(params.shopName, params.buyerHeading, params.buyerIntro, params.buyerDetails || {}, {
      items: params.items,
      buttonLabel: params.buyerButtonLabel,
      buttonUrl: params.buyerButtonUrl,
    });
    tasks.push({
      role: 'buyer',
      run: sendTenantTransactionalEmail(params.sql, params.tenantId, {
        to: cleanBuyer,
        subject: params.buyerSubject,
        ...buyerMail,
        idempotencyKey: params.buyerIdempotencyKey,
      }),
    });
  }

  const cleanSeller = String(params.sellerEmail || '').trim();
  if (isValidEmailAddress(cleanSeller) && params.sellerHeading && params.sellerIntro && params.sellerSubject) {
    const sellerMail = brandedEmail(
      params.shopName,
      params.sellerHeading,
      params.sellerIntro,
      params.sellerDetails || {},
      {
        items: params.items,
        buttonLabel: params.sellerButtonLabel,
        buttonUrl: params.sellerButtonUrl,
      },
    );
    tasks.push({
      role: 'seller',
      run: sendTenantTransactionalEmail(params.sql, params.tenantId, {
        to: cleanSeller,
        subject: params.sellerSubject,
        ...sellerMail,
        idempotencyKey: params.sellerIdempotencyKey,
      }),
    });
  }

  if (!tasks.length) return;
  const settled = await Promise.allSettled(tasks.map((t) => t.run));
  settled.forEach((outcome, idx) => {
    const role = tasks[idx].role;
    if (outcome.status === 'rejected') {
      console.error('Order email failed', {
        role,
        orderNumber: params.orderNumber,
        error: String(outcome.reason?.message || outcome.reason).slice(0, 200),
      });
    } else if (!outcome.value?.sent) {
      console.warn('Order email not delivered', {
        role,
        orderNumber: params.orderNumber,
        reason: outcome.value?.reason || 'unknown',
      });
    }
  });
}

export async function reconcilePaymentJob(sql: any, jobId: string) {
  try {
    const result = await sql`
      WITH claimed AS (
        UPDATE public.payment_reconciliation_jobs
        SET status='completed', attempts=attempts+1, processed_at=now(), updated_at=now(), last_error=NULL
        WHERE id=${jobId} AND status='pending'
        RETURNING id, tenant_id, order_id, payment_id
      ),
      order_update AS (
        UPDATE public.orders o
        SET status='confirmed', updated_at=now()
        FROM claimed j
        JOIN public.payments p ON p.id=j.payment_id
        WHERE o.id=j.order_id AND o.tenant_id=j.tenant_id AND o.status='pending'
          AND COALESCE(p.provider_result->>'inventoryIssue','')=''
        RETURNING o.id
      ),
      payment_notice AS (
        INSERT INTO public.buyer_notifications(tenant_id,buyer_phone,order_id,notification_type,title,detail)
        SELECT j.tenant_id, o.customer_phone, j.order_id, 'payment_update',
          CASE WHEN COALESCE(p.provider_result->>'inventoryIssue','')<>'' THEN 'Payment received — stock review required' ELSE 'Payment confirmed' END,
          CASE
            WHEN COALESCE(p.provider_result->>'inventoryIssue','')<>'' THEN
              CASE WHEN p.provider='paystack' THEN 'Your card payment was confirmed, but stock changed during checkout. The shop must review availability before dispatch.'
              ELSE 'Your M-PESA payment was confirmed, but stock changed during checkout. The shop must review availability before dispatch.' END
            ELSE
              CASE WHEN p.provider='paystack' THEN 'Your card payment was confirmed.' ELSE 'Your M-PESA payment was confirmed.' END
          END
        FROM claimed j
        JOIN public.orders o ON o.id=j.order_id AND o.tenant_id=j.tenant_id
        JOIN public.payments p ON p.id=j.payment_id
        WHERE NULLIF(o.customer_phone,'') IS NOT NULL
        RETURNING id
      ),
      order_notice AS (
        INSERT INTO public.buyer_notifications(tenant_id,buyer_phone,order_id,notification_type,title,detail)
        SELECT j.tenant_id, o.customer_phone, j.order_id, 'order_update', 'Order confirmed', 'Your order has been confirmed by the shop.'
        FROM claimed j
        JOIN public.orders o ON o.id=j.order_id AND o.tenant_id=j.tenant_id
        JOIN public.payments p ON p.id=j.payment_id
        WHERE NULLIF(o.customer_phone,'') IS NOT NULL AND COALESCE(p.provider_result->>'inventoryIssue','')=''
        RETURNING id
      ),
      coupon_update AS (
        UPDATE public.store_coupons c
        SET used_count=c.used_count+1, updated_at=now()
        FROM claimed j
        JOIN public.orders o ON o.id=j.order_id AND o.tenant_id=j.tenant_id
        JOIN public.payments p ON p.id=j.payment_id
        WHERE o.coupon_code IS NOT NULL AND c.tenant_id=j.tenant_id AND c.code=o.coupon_code
          AND COALESCE(p.provider_result->>'inventoryIssue','')=''
        RETURNING c.id
      ),
      callback_update AS (
        UPDATE public.payment_configs pc
        SET callback_verified_at=now()
        FROM claimed j
        WHERE pc.tenant_id=j.tenant_id
        RETURNING pc.tenant_id
      )
      SELECT
        (SELECT COUNT(*) FROM claimed)::integer AS claimed,
        (SELECT COUNT(*) FROM order_update)::integer AS orders_updated,
        (SELECT COUNT(*) FROM payment_notice)::integer AS payment_notifications,
        (SELECT COUNT(*) FROM order_notice)::integer AS order_notifications,
        (SELECT COUNT(*) FROM coupon_update)::integer AS coupons_updated,
        (SELECT COUNT(*) FROM callback_update)::integer AS configs_updated
    `;
    const claimed = Number(result[0]?.claimed || 0) > 0;
    if (claimed) {
      try {
        await sql`CREATE TABLE IF NOT EXISTS public.tenant_email_configs (tenant_id uuid PRIMARY KEY REFERENCES public.tenants(id) ON DELETE CASCADE, encrypted_config jsonb NOT NULL, from_email text NOT NULL, reply_to_email text NOT NULL, notification_email text, enabled boolean NOT NULL DEFAULT true, updated_at timestamptz NOT NULL DEFAULT now())`;
        await sql`ALTER TABLE public.tenant_email_configs ADD COLUMN IF NOT EXISTS notification_email text`;
        const details = await sql`
          SELECT j.tenant_id, j.order_id, o.order_number, o.customer_name, o.customer_email, o.total_minor,
            p.provider, p.provider_receipt, t.name AS shop_name, t.slug AS shop_slug,
            COALESCE(NULLIF(ec.notification_email,''), NULLIF(u.email,''), NULLIF(ec.reply_to_email,''), NULLIF(si.contact_email,'')) AS seller_email
          FROM public.payment_reconciliation_jobs j
          JOIN public.orders o ON o.id=j.order_id AND o.tenant_id=j.tenant_id
          JOIN public.payments p ON p.id=j.payment_id AND p.tenant_id=j.tenant_id
          JOIN public.tenants t ON t.id=j.tenant_id
          LEFT JOIN public.users u ON u.id=t.created_by
          LEFT JOIN public.sites si ON si.tenant_id=t.id
          LEFT JOIN public.tenant_email_configs ec ON ec.tenant_id=t.id AND ec.enabled=true
          WHERE j.id=${jobId}
          LIMIT 1
        `;
        const order = details[0];
        if (order) {
          const tenantId = String(order.tenant_id || '');
          const name = String(order.customer_name || 'Customer');
          const shop = String(order.shop_name || 'KINGSLEY COLLECTION');
          const number = String(order.order_number || '');
          const amount = (Number(order.total_minor || 0) / 100).toLocaleString('en-KE', {
            style: 'currency',
            currency: 'KES',
          });
          const receipt = String(order.provider_receipt || '');
          const receiptLabel = String(order.provider || '') === 'paystack' ? 'Payment reference' : 'M-PESA receipt';
          const emailItems = await orderEmailItems(sql, tenantId, String(order.order_id || ''));
          const shopSlug = String(order.shop_slug || '');

          await sendOrderLifecycleEmails({
            sql,
            tenantId,
            orderNumber: number,
            shopName: shop,
            buyerEmail: order.customer_email,
            sellerEmail: order.seller_email,
            items: emailItems,
            buyerSubject: 'Payment confirmed — order ' + number,
            buyerHeading: 'Payment confirmed',
            buyerIntro:
              'Your payment has been confirmed. Review your order summary and follow delivery progress using the link below.',
            buyerDetails: {
              'Order number': number,
              'Total paid': amount,
              ...(receipt ? { [receiptLabel]: receipt } : {}),
            },
            buyerButtonLabel: 'View my order',
            buyerButtonUrl: shopEmailOrderUrl(shopSlug, number),
            buyerIdempotencyKey: 'order-payment-confirmed-' + number,
            sellerSubject: 'Payment received — order ' + number,
            sellerHeading: 'Payment received',
            sellerIntro:
              'A customer payment has been confirmed. Review the order details and prepare fulfilment from your seller dashboard.',
            sellerDetails: {
              Shop: shop,
              'Order number': number,
              Customer: name,
              'Amount received': amount,
              ...(receipt ? { [receiptLabel]: receipt } : {}),
            },
            sellerButtonLabel: 'Open order',
            sellerButtonUrl: shopEmailOrderUrl(shopSlug, number, true),
            sellerIdempotencyKey: 'seller-order-payment-confirmed-' + number,
          });
        }
      } catch (emailError: any) {
        console.error('Order confirmation email could not be sent', String(emailError?.message || emailError).slice(0, 240));
      }
    }
    return claimed;
  } catch (error: any) {
    const message = String(error?.message || 'Reconciliation failed').slice(0, 1000);
    await sql`UPDATE public.payment_reconciliation_jobs SET attempts=attempts+1, last_error=${message}, updated_at=now() WHERE id=${jobId} AND status='pending'`;
    throw error;
  }
}

export async function reconcilePendingJobsForPayment(sql: any, paymentId: string) {
  if (!paymentId) return;
  try {
    const jobs = await sql`SELECT id FROM public.payment_reconciliation_jobs WHERE payment_id=${paymentId} AND status='pending' LIMIT 1`;
    if (jobs.length) {
      await reconcilePaymentJob(sql, String(jobs[0].id));
    }
  } catch (err: any) {
    console.error('Immediate payment email/order reconciliation failed; queued for retry', {
      paymentId,
      error: String(err?.message || err).slice(0, 200),
    });
  }
}
