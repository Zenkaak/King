import crypto from 'node:crypto';

type EmailInput = {
  to: string;
  subject: string;
  html: string;
  text: string;
  replyTo?: string;
  from?: string;
  apiKey?: string;
  idempotencyKey?: string;
  attachments?: Array<{ filename: string; content: string; contentType?: string }>;
};

const env = (key: string) => String((globalThis as any).process?.env?.[key] || '').trim();

export function escapeEmailHtml(value: unknown) {
  return String(value ?? '').replace(/[&<>"']/g, (character) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character] as string),
  );
}

function encryptionKey() {
  const rawEnv = (env('KINGSLEY_CREDENTIALS_ENCRYPTION_KEY') || env('DASNET_CREDENTIALS_ENCRYPTION_KEY'))
    .replace(/^hex:/i, '')
    .trim();
  const raw = /^[0-9a-f]{64}$/i.test(rawEnv)
    ? Buffer.from(rawEnv, 'hex')
    : Buffer.from(rawEnv.replace(/^base64:/i, ''), 'base64');
  if (raw.length !== 32) throw Error('Email credential encryption is not configured correctly.');
  return raw;
}

export function encryptTenantEmailConfig(value: any) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', encryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(JSON.stringify(value), 'utf8'), cipher.final()]);
  return {
    iv: iv.toString('base64'),
    tag: cipher.getAuthTag().toString('base64'),
    ciphertext: encrypted.toString('base64'),
  };
}

export function decryptTenantEmailConfig(blob: any) {
  const decipher = crypto.createDecipheriv('aes-256-gcm', encryptionKey(), Buffer.from(blob.iv, 'base64'));
  decipher.setAuthTag(Buffer.from(blob.tag, 'base64'));
  return JSON.parse(
    Buffer.concat([decipher.update(Buffer.from(blob.ciphertext, 'base64')), decipher.final()]).toString('utf8'),
  );
}

async function sendWithResend(input: EmailInput) {
  const apiKey = input.apiKey || env('RESEND_API_KEY');
  if (!apiKey) {
    console.warn('Transactional email skipped: no Resend API key is configured.');
    return { sent: false, reason: 'not_configured' } as const;
  }
  const from = input.from || env('RESEND_FROM_EMAIL') || 'KINGSLEY COLLECTION <notification@blackhole.co.ke>';
  const replyTo = input.replyTo || env('RESEND_REPLY_TO') || env('SUPPORT_EMAIL') || 'support@blackhole.co.ke';
  const headers: Record<string, string> = {
    Authorization: 'Bearer ' + apiKey,
    'Content-Type': 'application/json',
    Accept: 'application/json',
  };
  if (input.idempotencyKey) headers['Idempotency-Key'] = input.idempotencyKey.slice(0, 256);

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      from,
      to: [input.to],
      subject: input.subject,
      html: input.html,
      text: input.text,
      reply_to: replyTo,
      ...(input.attachments?.length ? { attachments: input.attachments } : {}),
    }),
    signal: AbortSignal.timeout(10000),
  });
  const result: any = await response.json().catch(() => ({}));
  if (!response.ok) {
    console.error('Resend email delivery failed', {
      status: response.status,
      error: String(result?.message || result?.name || 'Provider rejected email').slice(0, 240),
    });
    return { sent: false, reason: 'provider_error', status: response.status } as const;
  }
  return { sent: true, id: String(result?.id || '') } as const;
}

export async function sendTransactionalEmail(input: EmailInput) {
  return sendWithResend(input);
}

export async function sendUsingResendConfig(
  apiKey: string,
  fromEmail: string,
  fromName: string,
  replyTo: string,
  input: EmailInput,
) {
  return sendWithResend({
    ...input,
    apiKey,
    from: fromName.trim() ? fromName.trim() + ' <' + fromEmail + '>' : fromEmail,
    replyTo,
  });
}

export async function sendTenantTransactionalEmail(sql: any, tenantId: string, input: EmailInput) {
  let shopInput = input;
  let shopFallbackFrom = '';
  try {
    await sql`CREATE TABLE IF NOT EXISTS public.tenant_email_configs (
      tenant_id uuid PRIMARY KEY REFERENCES public.tenants(id) ON DELETE CASCADE,
      encrypted_config jsonb NOT NULL,
      from_email text NOT NULL,
      reply_to_email text NOT NULL,
      notification_email text,
      enabled boolean NOT NULL DEFAULT true,
      updated_at timestamptz NOT NULL DEFAULT now()
    )`;
    const rows = await sql`SELECT encrypted_config,from_email,reply_to_email,enabled FROM public.tenant_email_configs WHERE tenant_id=${tenantId} LIMIT 1`;
    const row = rows[0];
    try {
      const branding = await sql`SELECT t.name AS shop_name,s.logo_url,s.contact_email FROM public.tenants t LEFT JOIN public.sites s ON s.tenant_id=t.id WHERE t.id=${tenantId} LIMIT 1`;
      const logo = safeHttpUrl(String(branding[0]?.logo_url || ''));
      const shopLabel = String(branding[0]?.shop_name || 'Shop').replace(/[<>\r\n]/g, '').slice(0, 80);
      const configuredFrom = env('RESEND_FROM_EMAIL') || 'KINGSLEY COLLECTION <notification@blackhole.co.ke>';
      const senderAddress = configuredFrom.match(/<([^>]+)>/)?.[1] || configuredFrom;
      shopFallbackFrom = shopLabel + ' via KINGSLEY COLLECTION <' + senderAddress + '>';
      if (logo && shopInput.html.includes('<!--SHOP_LOGO_SLOT-->')) {
        const logoMarkup =
          '<img src="' +
          escapeEmailHtml(logo) +
          '" alt="' +
          escapeEmailHtml(shopLabel) +
          ' logo" width="32" height="32" style="display:inline-block;width:32px;height:32px;object-fit:contain;vertical-align:middle;border-radius:6px;border:1px solid #e2e8f0;background:#ffffff">';
        shopInput = { ...shopInput, html: shopInput.html.replace('<!--SHOP_LOGO_SLOT-->', logoMarkup) };
      } else {
        shopInput = { ...shopInput, html: shopInput.html.replace('<!--SHOP_LOGO_SLOT-->', '') };
      }
      const shopContactEmail = String(branding[0]?.contact_email || '').trim();
      const shopSupportMarkup = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(shopContactEmail)
        ? '<tr><td style="padding:14px 28px 0;text-align:center;color:#64748b;font-size:12px;line-height:1.5">Questions about your order? Contact <a href="mailto:' +
          escapeEmailHtml(shopContactEmail) +
          '" style="color:#0068B5;text-decoration:underline;font-weight:600">' +
          escapeEmailHtml(shopContactEmail) +
          '</a></td></tr>'
        : '';
      shopInput = { ...shopInput, html: shopInput.html.replace('<!--SHOP_SUPPORT_SLOT-->', shopSupportMarkup) };
    } catch (error: any) {
      console.warn('Shop email branding lookup skipped', String(error?.message || error).slice(0, 160));
    }

    if (row?.enabled && row.encrypted_config?.ciphertext) {
      try {
        const secret = decryptTenantEmailConfig(row.encrypted_config);
        const result = await sendWithResend({
          ...shopInput,
          apiKey: String(secret.apiKey || ''),
          from: String(secret.fromName || '').trim()
            ? String(secret.fromName).trim() + ' <' + row.from_email + '>'
            : row.from_email,
          replyTo: row.reply_to_email,
        });
        if (result.sent) return result;
        console.warn('Seller Resend delivery failed; attempting platform sender fallback.', {
          tenantId,
          reason: result.reason,
        });
      } catch (decryptErr: any) {
        console.warn('Seller encrypted email credentials unavailable in this runtime; attempting platform fallback.', {
          tenantId,
          reason: String(decryptErr?.message || decryptErr).slice(0, 140),
        });
      }
    }
  } catch (error: any) {
    console.error(
      'Seller email configuration could not be loaded; using platform sender fallback.',
      String(error?.message || error).slice(0, 200),
    );
  }
  const platformFrom = env('RESEND_FROM_EMAIL') || 'KINGSLEY COLLECTION <notification@blackhole.co.ke>';
  return sendWithResend({
    ...shopInput,
    from: platformFrom,
    replyTo: (typeof shopContactEmail === 'string' && shopContactEmail) || platformFrom.match(/<([^>]+)>/)?.[1] || 'support@blackhole.co.ke',
  });
}

type EmailLineItem = { name: string; quantity: number; lineTotal: string; imageUrl?: string };
type EmailTemplateOptions = {
  logoUrl?: string;
  accentColor?: string;
  buttonLabel?: string;
  buttonUrl?: string;
  productImageUrl?: string;
  productName?: string;
  items?: EmailLineItem[];
  preheader?: string;
  supportEmail?: string;
};

function safeHttpUrl(value: string | undefined) {
  const v = String(value || '').trim();
  return /^https?:\/\/[^\s"'<>]+$/i.test(v) ? v : '';
}

function templateKind(heading: string, brand: string) {
  const h = String(heading || '').toLowerCase();
  const b = String(brand || '').toLowerCase();
  if (h.includes('new report received') || h.includes('dispute requires')) return 'admin-report';
  if (h.includes('password reset') || h.includes('reset code')) return 'password';
  if (h.includes('welcome')) return 'welcome';
  if (h.includes('shipped') || h.includes('dispatch') || h.includes('in transit') || h.includes('delivered')) return 'shipped';
  if (h.includes('report') || h.includes('support case') || h.includes('support ticket')) return 'report';
  if (h.includes('low stock') || h.includes('stock alert')) return 'low-stock';
  if (h.includes('new message') || h.includes('message from a buyer')) return 'message';
  if (h.includes('payout')) return 'payout';
  if (h.includes('subscription') || h.includes('renewal') || h.includes('licence')) return 'subscription';
  if (h.includes('new order received') || h.includes('new cash order') || h.includes('new order')) return 'seller-order';
  if (h.includes('payment received')) return 'seller-payment';
  if (
    h.includes('order confirmed') ||
    h.includes('order received') ||
    h.includes('cash order') ||
    h.includes('we received your order') ||
    h.includes('payment confirmed')
  ) {
    return 'order';
  }
  if (h.includes('order updated') || h.includes('order status')) return 'order-update';
  return b === 'kingsley collection' || b === 'kingsley' ? 'platform' : 'shop';
}

function toneForKind(kind: string, heading: string) {
  const lower = heading.toLowerCase();
  if (kind === 'seller-payment' || kind === 'payout' || lower.includes('payment confirmed') || lower.includes('delivered') || lower.includes('working')) {
    return {
      eyebrowColor: '#15803d',
      buttonBg: '#0a1628',
      eyebrow:
        kind === 'payout'
          ? 'Payout Update'
          : kind === 'seller-payment'
          ? 'Payment Received'
          : lower.includes('delivered')
          ? 'Delivered'
          : 'Payment Confirmed',
    };
  }
  if (kind === 'low-stock' || kind === 'admin-report') {
    return {
      eyebrowColor: '#b91c1c',
      buttonBg: '#b91c1c',
      eyebrow: kind === 'low-stock' ? 'Inventory Alert' : 'Attention Required',
    };
  }
  if (kind === 'password') {
    return {
      eyebrowColor: '#0068B5',
      buttonBg: '#0a1628',
      eyebrow: 'Security Verification',
    };
  }
  if (kind === 'subscription') {
    return {
      eyebrowColor: '#0068B5',
      buttonBg: '#0a1628',
      eyebrow: 'Account & Plan',
    };
  }
  if (kind === 'seller-order') {
    return {
      eyebrowColor: '#0068B5',
      buttonBg: '#0a1628',
      eyebrow: 'New Seller Order',
    };
  }
  if (kind === 'shipped') {
    return {
      eyebrowColor: '#0068B5',
      buttonBg: '#0068B5',
      eyebrow: 'Delivery Update',
    };
  }
  if (kind === 'order') {
    return {
      eyebrowColor: '#0068B5',
      buttonBg: '#0a1628',
      eyebrow: 'Order Confirmation',
    };
  }
  if (kind === 'report') {
    return {
      eyebrowColor: '#0068B5',
      buttonBg: '#0a1628',
      eyebrow: 'Support Case',
    };
  }
  if (kind === 'message') {
    return {
      eyebrowColor: '#0068B5',
      buttonBg: '#0068B5',
      eyebrow: 'Order Message',
    };
  }
  if (kind === 'order-update') {
    return {
      eyebrowColor: '#0068B5',
      buttonBg: '#0a1628',
      eyebrow: 'Order Update',
    };
  }
  return {
    eyebrowColor: '#0068B5',
    buttonBg: '#0a1628',
    eyebrow: 'Store Notification',
  };
}

function emailShell(
  brand: string,
  heading: string,
  intro: string,
  details: Record<string, string>,
  options: EmailTemplateOptions,
  platform: boolean,
) {
  const kind = templateKind(heading, brand);
  const safeBrand = escapeEmailHtml(brand || 'KINGSLEY COLLECTION');
  const title = escapeEmailHtml(heading);
  const message = escapeEmailHtml(intro);
  const tone = toneForKind(kind, String(heading || ''));
  const customAccent = /^#[0-9a-f]{6}$/i.test(String(options.accentColor || '')) ? String(options.accentColor) : '';
  const buttonBg = customAccent || tone.buttonBg;
  const buttonUrl = safeHttpUrl(options.buttonUrl);
  const buttonLabel = escapeEmailHtml(options.buttonLabel || 'View details');
  const logo = safeHttpUrl(options.logoUrl);
  const productImage = safeHttpUrl(options.productImageUrl);
  const preheader = escapeEmailHtml(options.preheader || intro);
  const items = options.items || [];
  const firstImage = productImage || (items.length ? safeHttpUrl(items[0].imageUrl) : '');

  const headerMark = logo
    ? '<img src="' +
      escapeEmailHtml(logo) +
      '" alt="' +
      safeBrand +
      '" height="32" style="display:inline-block;max-width:168px;max-height:32px;object-fit:contain;vertical-align:middle">'
    : '<table role="presentation" cellspacing="0" cellpadding="0" border="0"><tr>' +
      '<td style="vertical-align:middle;padding-right:8px">' +
      '<span style="display:inline-block;width:9px;height:20px;border-radius:2px;background:#0068B5;vertical-align:middle"></span>' +
      '</td>' +
      '<td style="vertical-align:middle">' +
      '<span style="font-size:16px;line-height:1.15;font-weight:800;letter-spacing:-0.02em;color:#0a1628">' +
      safeBrand +
      '</span>' +
      (platform
        ? '<span style="display:block;margin-top:2px;font-size:10px;letter-spacing:0.08em;text-transform:uppercase;color:#64748b;font-weight:600">Quality You Can Trust</span>'
        : '') +
      '</td>' +
      '</tr></table>';

  const shopLogoSlot = platform ? '' : '<!--SHOP_LOGO_SLOT-->';
  const topHeader =
    '<tr><td style="padding:18px 28px;background:#ffffff;border-bottom:1px solid #e2e8f0">' +
    '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0"><tr>' +
    '<td style="vertical-align:middle">' +
    headerMark +
    '</td>' +
    '<td align="right" style="vertical-align:middle;font-size:11px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:#64748b">' +
    shopLogoSlot +
    (!platform && !shopLogoSlot ? '' : '') +
    '<div style="margin-top:2px">' +
    escapeEmailHtml(tone.eyebrow) +
    '</div>' +
    '</td></tr></table></td></tr>';

  const codeMatch = String(intro || '').match(/\b\d{6}\b/);
  const codeBlock =
    kind === 'password' && codeMatch
      ? '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:20px 0 8px"><tr><td align="center">' +
        '<div style="display:inline-block;padding:16px 28px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:10px;font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;font-size:30px;font-weight:800;letter-spacing:8px;color:#0a1628;font-variant-numeric:tabular-nums">' +
        codeMatch[0] +
        '</div></td></tr></table>'
      : '';

  const introBlock =
    '<tr><td style="padding:26px 28px 6px;background:#ffffff">' +
    '<div style="font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:' +
    tone.eyebrowColor +
    ';margin:0 0 8px">' +
    escapeEmailHtml(tone.eyebrow) +
    '</div>' +
    '<h1 style="margin:0 0 10px;font-size:22px;line-height:1.28;font-weight:800;letter-spacing:-0.02em;color:#0a1628">' +
    title +
    '</h1>' +
    '<p style="margin:0;font-size:14.5px;line-height:1.65;color:#334155">' +
    message +
    '</p>' +
    codeBlock +
    '</td></tr>';

  const entries = Object.entries(details || {}).filter(([, v]) => String(v ?? '').trim() !== '');
  const detailRows = entries
    .map(([key, value], idx) => {
      const border = idx === entries.length - 1 ? '' : 'border-bottom:1px solid #e2e8f0;';
      return (
        '<tr>' +
        '<td style="padding:10px 14px;color:#64748b;font-size:13px;line-height:1.45;' +
        border +
        '">' +
        escapeEmailHtml(key) +
        '</td>' +
        '<td align="right" style="padding:10px 14px;color:#0a1628;font-size:13px;line-height:1.45;font-weight:600;font-variant-numeric:tabular-nums;' +
        border +
        '">' +
        escapeEmailHtml(value) +
        '</td>' +
        '</tr>'
      );
    })
    .join('');

  const detailCard = detailRows
    ? '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="border-collapse:collapse;margin:18px 0 0;background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;overflow:hidden">' +
      detailRows +
      '</table>'
    : '';

  const productRows = items
    .slice(0, 8)
    .map((item, idx) => {
      const image = safeHttpUrl(item.imageUrl);
      const border = idx === Math.min(items.length, 8) - 1 ? '' : 'border-bottom:1px solid #e2e8f0;';
      const qty = Math.max(1, Math.min(999, Math.floor(Number(item.quantity) || 1)));
      return (
        '<tr>' +
        '<td width="64" style="padding:10px 12px;vertical-align:middle;' +
        border +
        '">' +
        (image
          ? '<img src="' +
            escapeEmailHtml(image) +
            '" alt="" width="52" height="52" style="display:block;width:52px;height:52px;object-fit:contain;border-radius:8px;border:1px solid #e2e8f0;background:#ffffff">'
          : '<div style="width:52px;height:52px;border-radius:8px;border:1px solid #e2e8f0;background:#f1f5f9"></div>') +
        '</td>' +
        '<td style="padding:10px 6px;vertical-align:middle;' +
        border +
        '">' +
        '<div style="color:#0a1628;font-size:13.5px;font-weight:600;line-height:1.35">' +
        escapeEmailHtml(item.name) +
        '</div>' +
        '<div style="color:#64748b;font-size:12px;margin-top:3px;font-variant-numeric:tabular-nums">Qty ' +
        qty +
        '</div>' +
        '</td>' +
        '<td align="right" style="padding:10px 12px;vertical-align:middle;color:#0a1628;font-size:13.5px;font-weight:700;white-space:nowrap;font-variant-numeric:tabular-nums;' +
        border +
        '">' +
        escapeEmailHtml(item.lineTotal) +
        '</td>' +
        '</tr>'
      );
    })
    .join('');

  const productsBlock = productRows
    ? '<div style="margin:20px 0 8px;font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#475569">Items</div>' +
      '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="border-collapse:collapse;background:#ffffff;border:1px solid #e2e8f0;border-radius:10px;overflow:hidden">' +
      productRows +
      '</table>'
    : firstImage
    ? '<div style="margin:18px 0 0;padding:12px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;text-align:center"><img src="' +
      escapeEmailHtml(firstImage) +
      '" alt="' +
      escapeEmailHtml(options.productName || 'Product') +
      '" width="128" style="display:inline-block;width:128px;height:auto;border-radius:8px"></div>'
    : '';

  const contextNote =
    kind === 'low-stock'
      ? '<div style="margin:16px 0 0;padding:12px 14px;background:#fef2f2;border:1px solid #fecaca;border-radius:8px;color:#991b1b;font-size:13px;font-weight:600">Low inventory warning: replenish stock to avoid missed orders.</div>'
      : '';

  const cta = buttonUrl
    ? '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:24px 0 4px"><tr><td align="left">' +
      '<a href="' +
      escapeEmailHtml(buttonUrl) +
      '" style="display:inline-block;background:' +
      buttonBg +
      ';color:#ffffff;text-decoration:none;font-size:13.5px;font-weight:700;letter-spacing:0.01em;padding:12px 24px;border-radius:8px">' +
      buttonLabel +
      '</a></td></tr></table>'
    : '';

  const isSellerSalutation =
    kind === 'seller-order' ||
    kind === 'seller-payment' ||
    kind === 'message' ||
    kind === 'payout' ||
    kind === 'low-stock' ||
    kind === 'subscription';
  const recipientLabel = String(details?.Shop || details?.Seller || brand || '').trim();
  const greetingBlock =
    isSellerSalutation && recipientLabel
      ? '<p style="margin:12px 0 0;font-size:13.5px;font-weight:600;color:#0a1628">Hello ' +
        escapeEmailHtml(recipientLabel) +
        ',</p>'
      : '';

  const bodyRow =
    '<tr><td style="padding:2px 28px 26px;background:#ffffff">' +
    greetingBlock +
    detailCard +
    productsBlock +
    contextNote +
    cta +
    '</td></tr>';

  const support = String(options.supportEmail || '').trim();
  const supportRow = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(support)
    ? '<tr><td style="padding:14px 28px 0;text-align:center;color:#64748b;font-size:12px;line-height:1.5">Need assistance? Contact <a href="mailto:' +
      escapeEmailHtml(support) +
      '" style="color:#0068B5;text-decoration:underline;font-weight:600">' +
      escapeEmailHtml(support) +
      '</a></td></tr>'
    : platform
    ? ''
    : '<!--SHOP_SUPPORT_SLOT-->';

  const footerRow =
    '<tr><td style="padding:16px 28px;background:#f8fafc;border-top:1px solid #e2e8f0;text-align:center">' +
    '<div style="font-size:12px;font-weight:700;color:#0a1628">' +
    (platform ? 'KINGSLEY COLLECTION' : safeBrand) +
    '</div>' +
    '<div style="margin-top:3px;font-size:11px;color:#64748b">' +
    (platform ? 'Quality You Can Trust' : 'Powered by KINGSLEY COLLECTION') +
    '</div>' +
    '</td></tr>';

  const html =
    '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' +
    title +
    '</title></head><body style="margin:0;padding:0;background:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,\'Segoe UI\',Roboto,Arial,sans-serif;color:#0a1628">' +
    '<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent">' +
    preheader +
    '</div>' +
    '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background:#f8fafc;padding:28px 12px"><tr><td align="center">' +
    '<table role="presentation" width="600" cellspacing="0" cellpadding="0" border="0" style="width:100%;max-width:600px;background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden">' +
    topHeader +
    introBlock +
    bodyRow +
    footerRow +
    '</table>' +
    '<table role="presentation" width="600" cellspacing="0" cellpadding="0" border="0" style="width:100%;max-width:600px">' +
    supportRow +
    '<tr><td style="padding:10px 28px 0;text-align:center;font-size:11px;line-height:1.5;color:#94a3b8">' +
    'This is an automated transactional message from ' +
    safeBrand +
    '. Please verify order actions inside your account before replying.' +
    '</td></tr></table>' +
    '</td></tr></table></body></html>';

  const text = [
    brand ? brand.toUpperCase() : '',
    heading,
    intro,
    ...entries.map(([k, v]) => k + ': ' + v),
    ...items.map((item) => item.name + ' × ' + item.quantity + ' — ' + item.lineTotal),
    buttonUrl ? (options.buttonLabel || 'View details') + ': ' + buttonUrl : '',
    support ? 'Support: ' + support : '',
    platform ? 'KINGSLEY COLLECTION · Quality You Can Trust' : 'Powered by KINGSLEY COLLECTION',
  ]
    .filter(Boolean)
    .join('\n\n');

  return { html, text };
}

export function platformBrandedEmail(
  heading: string,
  intro: string,
  details: Record<string, string> = {},
  options: EmailTemplateOptions = {},
) {
  return emailShell(
    'KINGSLEY COLLECTION',
    heading,
    intro,
    details,
    { ...options, supportEmail: options.supportEmail || env('SUPPORT_EMAIL') || 'support@blackhole.co.ke' },
    true,
  );
}

export function shopBrandedEmail(
  shopName: string,
  heading: string,
  intro: string,
  details: Record<string, string> = {},
  options: EmailTemplateOptions = {},
) {
  return emailShell(shopName, heading, intro, details, options, false);
}

export function brandedEmail(
  brandName: string,
  heading: string,
  intro: string,
  details: Record<string, string> = {},
  options: EmailTemplateOptions = {},
) {
  const normalized = String(brandName || '').trim().toLowerCase();
  return normalized === 'dasmarket' || normalized === 'kingsley collection' || normalized === 'kingsley'
    ? platformBrandedEmail(heading, intro, details, options)
    : shopBrandedEmail(brandName || 'KINGSLEY COLLECTION', heading, intro, details, options);
}
