import postgres from 'postgres';

const env = (key: string) => (process.env[key] || '').trim();

const clientCache = new Map<string, any>();
const runtimeSchemaPromises = new Map<string, Promise<void>>();

export const KINGSLEY_HOSTS = new Set([
  'blackhole.co.ke',
  'www.blackhole.co.ke',
  'adm.blackhole.co.ke',
]);

export function getKingsleyDatabaseUrl(): string {
  return (
    env('KINGSLEY_DATABASE_URL') ||
    env('SUPABASE_DATABASE_URL') ||
    env('DATABASE_URL') ||
    env('POSTGRES_URL')
  );
}

export function getDatabaseUrl(): string {
  return getKingsleyDatabaseUrl();
}

export function hasKingsleyDatabaseConfig(): boolean {
  return Boolean(getKingsleyDatabaseUrl());
}

export function hasPrimaryDatabaseConfig(): boolean {
  return hasKingsleyDatabaseConfig();
}

export function hasDatabaseConfig(): boolean {
  return hasKingsleyDatabaseConfig();
}

export function hasDatabaseForRequest(
  _req?: any,
  _opts?: { slug?: string; path?: string; token?: string },
): boolean {
  return hasKingsleyDatabaseConfig();
}

export function extractRequestHost(req: any): string {
  return String(req?.headers?.['x-forwarded-host'] || req?.headers?.host || '')
    .split(',')[0]
    .trim()
    .split(':')[0]
    .toLowerCase();
}

export function extractCookieToken(req: any, name: string): string {
  const raw = String(req?.headers?.cookie || '')
    .split(';')
    .map((v: string) => v.trim())
    .find((v: string) => v.startsWith(name + '='));
  if (!raw) return '';
  try {
    return decodeURIComponent(raw.slice(name.length + 1));
  } catch {
    return '';
  }
}

export function isKingsleyHost(host: string): boolean {
  const normalized = String(host || '')
    .split(',')[0]
    .trim()
    .split(':')[0]
    .toLowerCase();
  return KINGSLEY_HOSTS.has(normalized);
}

export function isKingsleySlug(slug: unknown): boolean {
  const s = String(slug || '').trim().toLowerCase();
  return !s || s === 'kingsley';
}

export function isKingsleyToken(token: unknown): boolean {
  return String(token || '').startsWith('kg_');
}

export function isKingsleyRequest(
  _req?: any,
  _opts?: { slug?: string; path?: string; token?: string },
): boolean {
  return true;
}

function isLocalDbHost(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1';
  } catch {
    return false;
  }
}

function wrapPostgresClient(rawSql: postgres.Sql, dbKey: string) {
  const sqlTag = function (strings: TemplateStringsArray, ...values: any[]) {
    const mapped = values.map((val, idx) => {
      if (val === undefined) return null;
      const next = strings[idx + 1] || '';
      if (typeof val === 'string' && /^\s*::\s*jsonb?(?![\[\w])/i.test(next)) {
        try {
          return rawSql.json(JSON.parse(val));
        } catch {
          return val;
        }
      }
      if (Array.isArray(val) && /^\s*::\s*jsonb?\[\]/i.test(next)) {
        return val.map((item) => {
          if (item === undefined || item === null) return null;
          if (typeof item === 'string') {
            try {
              return rawSql.json(JSON.parse(item));
            } catch {
              return item;
            }
          }
          return rawSql.json(item);
        });
      }
      return val;
    });
    return rawSql(strings, ...mapped);
  };
  return Object.assign(sqlTag, {
    __dbKey: dbKey,
    json: rawSql.json.bind(rawSql),
    end: rawSql.end.bind(rawSql),
  });
}

function createSqlClient(url: string, dbKey: string): any {
  const cacheKey = `${dbKey}:${url}`;
  const existing = clientCache.get(cacheKey);
  if (existing) return existing;

  try {
    const rawSql = postgres(url, {
      ssl: isLocalDbHost(url) ? false : 'require',
      prepare: false,
      max: 6,
      idle_timeout: 20,
      connect_timeout: 10,
      onnotice: () => {},
    });
    const client = wrapPostgresClient(rawSql, dbKey);

    clientCache.set(cacheKey, client);
    return client;
  } catch (err) {
    console.warn('[KINGSLEY COLLECTION] Database not connected — mock active', (err as any)?.message || '');
    return mockSqlClient;
  }
}

const mockSqlClient = Object.assign(
  async () => [] as any[],
  {
    __dbKey: 'mock',
    json: (val: any) => val,
    end: async () => {},
  },
);

let warnedKingsleyMissing = false;
const unconfiguredKingsleyClient = Object.assign(
  async () => {
    throw new Error('DB_CONFIG');
  },
  {
    __dbKey: 'kingsley-unconfigured',
    json: (val: any) => val,
    end: async () => {},
  },
);

export function getKingsleyDb(): any {
  const kingsleyUrl = getKingsleyDatabaseUrl();
  if (kingsleyUrl) {
    return createSqlClient(kingsleyUrl, 'kingsley');
  }
  if (!warnedKingsleyMissing) {
    warnedKingsleyMissing = true;
    console.warn('[KINGSLEY COLLECTION] Supabase database not connected. Set KINGSLEY_DATABASE_URL or DATABASE_URL.');
  }
  return unconfiguredKingsleyClient;
}

export function getDb(): any {
  return getKingsleyDb();
}

export function getDbForRequest(
  _req?: any,
  _opts?: { slug?: string; path?: string; token?: string },
): any {
  return getKingsleyDb();
}

export function getDbForSlug(_slug: string, _req?: any): any {
  return getKingsleyDb();
}

export function getDbForHost(_host: string, _slug = '', _rawPath = ''): any {
  return getKingsleyDb();
}

export function isKingsleyDbClient(sql: any): boolean {
  return Boolean(sql && (sql.__dbKey === 'kingsley' || sql.__dbKey === 'kingsley-unconfigured'));
}

export function getConfiguredDbTargets(): Array<{ key: 'kingsley'; sql: any }> {
  if (!hasKingsleyDatabaseConfig()) return [];
  return [{ key: 'kingsley', sql: getKingsleyDb() }];
}

export function ensureRuntimeSchema(sql: any): Promise<void> {
  const dbKey = String(sql?.__dbKey || 'kingsley');
  if (dbKey === 'mock' || dbKey === 'kingsley-unconfigured') return Promise.resolve();
  if (!hasKingsleyDatabaseConfig()) return Promise.resolve();

  let promise = runtimeSchemaPromises.get(dbKey);
  if (!promise) {
    promise = (async () => {
      try {
        const schemaReady = await sql`
          SELECT
            to_regclass('public.buyer_delivery_preferences') IS NOT NULL AS has_prefs,
            to_regclass('public.products_tenant_active_created_idx') IS NOT NULL AS has_idx,
            EXISTS (
              SELECT 1 FROM information_schema.columns
              WHERE table_schema = 'public' AND table_name = 'orders' AND column_name = 'delivery_fee_minor'
            ) AS has_orders_col
        `;
        if (schemaReady[0]?.has_prefs && schemaReady[0]?.has_idx && schemaReady[0]?.has_orders_col) {
          return;
        }
      } catch {
        // Fall through to full schema verification
      }
      await sql`ALTER TABLE public.domains
        ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'pending',
        ADD COLUMN IF NOT EXISTS verification_data jsonb NOT NULL DEFAULT '{}'::jsonb,
        ADD COLUMN IF NOT EXISTS last_checked_at timestamptz,
        ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now()`;
      await sql`ALTER TABLE public.payment_configs
        ADD COLUMN IF NOT EXISTS payout_method text NOT NULL DEFAULT 'till',
        ADD COLUMN IF NOT EXISTS account_reference text,
        ADD COLUMN IF NOT EXISTS till_party_b text,
        ADD COLUMN IF NOT EXISTS paybill_party_b text,
        ADD COLUMN IF NOT EXISTS default_payout_method text NOT NULL DEFAULT 'till'`;
      await sql`UPDATE public.payment_configs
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
        WHERE party_b IS NOT NULL AND (till_party_b IS NULL OR paybill_party_b IS NULL)`;
      await sql`ALTER TABLE public.sites
        ADD COLUMN IF NOT EXISTS whatsapp_number text,
        ADD COLUMN IF NOT EXISTS storefront_theme text NOT NULL DEFAULT '#e47a13',
        ADD COLUMN IF NOT EXISTS contact_phone text,
        ADD COLUMN IF NOT EXISTS contact_email text,
        ADD COLUMN IF NOT EXISTS terms_and_conditions text NOT NULL DEFAULT '',
        ADD COLUMN IF NOT EXISTS privacy_policy text NOT NULL DEFAULT '',
        ADD COLUMN IF NOT EXISTS return_policy text NOT NULL DEFAULT '',
        ADD COLUMN IF NOT EXISTS delivery_policy text NOT NULL DEFAULT '',
        ADD COLUMN IF NOT EXISTS storefront_faqs jsonb NOT NULL DEFAULT '[]'::jsonb,
        ADD COLUMN IF NOT EXISTS cash_on_delivery_enabled boolean NOT NULL DEFAULT false,
        ADD COLUMN IF NOT EXISTS cash_on_pickup_enabled boolean NOT NULL DEFAULT false,
        ADD COLUMN IF NOT EXISTS delivery_home_fee_minor bigint NOT NULL DEFAULT 0,
        ADD COLUMN IF NOT EXISTS delivery_pickup_fee_minor bigint NOT NULL DEFAULT 0`;
      await sql`ALTER TABLE public.tenants ADD COLUMN IF NOT EXISTS billing_email text`;
      await sql`ALTER TABLE public.users ADD COLUMN IF NOT EXISTS avatar_url text`;
      await sql`CREATE TABLE IF NOT EXISTS public.support_tickets (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
        user_id uuid REFERENCES public.users(id) ON DELETE SET NULL,
        ticket_number text NOT NULL,
        subject text NOT NULL,
        category text NOT NULL DEFAULT 'general',
        priority text NOT NULL DEFAULT 'normal',
        status text NOT NULL DEFAULT 'open',
        message text NOT NULL,
        response text,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        UNIQUE (tenant_id, ticket_number)
      )`;
      await sql`CREATE TABLE IF NOT EXISTS public.store_coupons (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
        code text NOT NULL,
        discount_type text NOT NULL CHECK (discount_type IN ('percentage','fixed')),
        discount_value numeric(12,2) NOT NULL CHECK (discount_value > 0),
        minimum_order_minor bigint NOT NULL DEFAULT 0 CHECK (minimum_order_minor >= 0),
        max_uses integer CHECK (max_uses IS NULL OR max_uses > 0),
        used_count integer NOT NULL DEFAULT 0 CHECK (used_count >= 0),
        starts_at timestamptz,
        expires_at timestamptz,
        is_active boolean NOT NULL DEFAULT true,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        UNIQUE (tenant_id, code)
      )`;
      await sql`CREATE TABLE IF NOT EXISTS public.tenant_paystack_configs (
        tenant_id uuid PRIMARY KEY REFERENCES public.tenants(id) ON DELETE CASCADE,
        account_mode text NOT NULL DEFAULT 'central_subaccount',
        encrypted_credentials jsonb NOT NULL DEFAULT '{}'::jsonb,
        account_email text,
        connection_status text NOT NULL DEFAULT 'not_connected',
        paystack_subaccount_code text,
        subaccount_status text NOT NULL DEFAULT 'not_created',
        encrypted_bank_details jsonb NOT NULL DEFAULT '{}'::jsonb,
        settlement_status text NOT NULL DEFAULT 'not_submitted',
        connected_at timestamptz,
        last_verified_at timestamptz,
        last_error_code text,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      )`;
      await sql`ALTER TABLE public.tenant_paystack_configs
        ADD COLUMN IF NOT EXISTS encrypted_bank_details jsonb NOT NULL DEFAULT '{}'::jsonb,
        ADD COLUMN IF NOT EXISTS settlement_status text NOT NULL DEFAULT 'not_submitted'`;
      await sql`CREATE TABLE IF NOT EXISTS public.ai_cart_shares (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
        token_hash text NOT NULL UNIQUE,
        cart jsonb NOT NULL,
        expires_at timestamptz NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now()
      )`;
      await sql`CREATE INDEX IF NOT EXISTS ai_cart_shares_expiry_idx ON public.ai_cart_shares (expires_at)`;
      await sql`CREATE TABLE IF NOT EXISTS public.ai_conversations (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
        user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
        assistant_key text NOT NULL CHECK (assistant_key IN ('dasbot','jack','seller')),
        messages jsonb NOT NULL DEFAULT '[]'::jsonb,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      )`;
      await sql`CREATE INDEX IF NOT EXISTS ai_conversations_user_recent_idx ON public.ai_conversations (user_id, tenant_id, assistant_key, updated_at DESC)`;
      await sql`CREATE TABLE IF NOT EXISTS public.ai_pending_actions (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
        user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
        token_hash text NOT NULL UNIQUE,
        action_type text NOT NULL CHECK (action_type IN ('set_stock','set_price')),
        payload jsonb NOT NULL,
        expires_at timestamptz NOT NULL,
        confirmed_at timestamptz,
        created_at timestamptz NOT NULL DEFAULT now()
      )`;
      await sql`CREATE INDEX IF NOT EXISTS ai_pending_actions_expiry_idx ON public.ai_pending_actions (expires_at)`;
      await sql`CREATE TABLE IF NOT EXISTS public.tenant_email_configs (tenant_id uuid PRIMARY KEY REFERENCES public.tenants(id) ON DELETE CASCADE,encrypted_config jsonb NOT NULL,from_email text NOT NULL,reply_to_email text NOT NULL,notification_email text,enabled boolean NOT NULL DEFAULT true,updated_at timestamptz NOT NULL DEFAULT now())`;
      await sql`ALTER TABLE public.tenant_email_configs ADD COLUMN IF NOT EXISTS notification_email text`;
      await sql`CREATE TABLE IF NOT EXISTS public.buyer_delivery_preferences (
        buyer_user_id uuid PRIMARY KEY REFERENCES public.users(id) ON DELETE CASCADE,
        delivery_method text NOT NULL CHECK (delivery_method IN ('home','pickup')),
        delivery_county text NOT NULL,
        delivery_sub_county text NOT NULL DEFAULT '',
        delivery_estate text NOT NULL DEFAULT '',
        delivery_address text NOT NULL DEFAULT '',
        delivery_directions text,
        pickup_station text,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      )`;
      await sql`ALTER TABLE public.orders
        ADD COLUMN IF NOT EXISTS customer_email text,
        ADD COLUMN IF NOT EXISTS delivery_method text NOT NULL DEFAULT 'home',
        ADD COLUMN IF NOT EXISTS delivery_county text,
        ADD COLUMN IF NOT EXISTS delivery_sub_county text,
        ADD COLUMN IF NOT EXISTS delivery_estate text,
        ADD COLUMN IF NOT EXISTS delivery_address text,
        ADD COLUMN IF NOT EXISTS delivery_directions text,
        ADD COLUMN IF NOT EXISTS pickup_station text,
        ADD COLUMN IF NOT EXISTS delivery_fee_minor bigint NOT NULL DEFAULT 0,
        ADD COLUMN IF NOT EXISTS coupon_code text,
        ADD COLUMN IF NOT EXISTS discount_minor bigint NOT NULL DEFAULT 0`;
      await sql`CREATE INDEX IF NOT EXISTS products_tenant_active_created_idx ON public.products (tenant_id, is_active, created_at DESC, id DESC)`;
      await sql`CREATE INDEX IF NOT EXISTS products_tenant_created_idx ON public.products (tenant_id, created_at DESC, id DESC)`;
      await sql`CREATE INDEX IF NOT EXISTS products_tenant_sku_idx ON public.products (tenant_id, sku) WHERE sku IS NOT NULL`;
      await sql`CREATE INDEX IF NOT EXISTS products_tenant_lower_name_idx ON public.products (tenant_id, lower(btrim(name)))`;
      try {
        await sql`CREATE EXTENSION IF NOT EXISTS pg_trgm`;
        await sql`CREATE INDEX IF NOT EXISTS products_search_trgm_idx ON public.products USING gin ((name || ' ' || COALESCE(sku, '') || ' ' || COALESCE(metadata->>'category', '') || ' ' || COALESCE(metadata->>'parent_category', '')) gin_trgm_ops)`;
      } catch {
        // Ignore extension privilege limits on managed roles
      }
    })().catch((err) => {
      runtimeSchemaPromises.delete(dbKey);
      throw err;
    });
    runtimeSchemaPromises.set(dbKey, promise);
  }
  return promise;
}
