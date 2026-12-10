import crypto from 'node:crypto';
import { storefrontCategories } from '../src/storefrontCatalog.js';
import { parseSearchIntent } from './search.js';

function svgProductArt(title: string, bg: string, accent: string, shape: 'phone' | 'laptop' | 'tv' | 'watch' | 'speaker' | 'bag' | 'appliance' | 'console'): string {
  const iconMap: Record<string, string> = {
    phone: `<rect x="260" y="95" width="120" height="230" rx="18" fill="${accent}" opacity="0.14" stroke="${accent}" stroke-width="4"/><rect x="274" y="118" width="92" height="175" rx="6" fill="#ffffff" stroke="${accent}" stroke-width="2"/><circle cx="320" cy="308" r="7" fill="${accent}"/>`,
    laptop: `<rect x="210" y="115" width="220" height="145" rx="12" fill="${accent}" opacity="0.14" stroke="${accent}" stroke-width="4"/><rect x="224" y="129" width="192" height="115" rx="6" fill="#ffffff" stroke="${accent}" stroke-width="2"/><path d="M185 272h270l-16 24H201z" fill="${accent}" opacity="0.85"/>`,
    tv: `<rect x="185" y="105" width="270" height="165" rx="10" fill="${accent}" opacity="0.14" stroke="${accent}" stroke-width="4"/><rect x="200" y="120" width="240" height="135" rx="4" fill="#ffffff" stroke="${accent}" stroke-width="2"/><path d="M295 270v22M345 270v22M260 294h120" stroke="${accent}" stroke-width="5" stroke-linecap="round"/>`,
    watch: `<rect x="288" y="88" width="64" height="52" rx="10" fill="${accent}" opacity="0.25"/><rect x="288" y="275" width="64" height="52" rx="10" fill="${accent}" opacity="0.25"/><rect x="260" y="126" width="120" height="164" rx="28" fill="#ffffff" stroke="${accent}" stroke-width="5"/><circle cx="320" cy="208" r="34" fill="${accent}" opacity="0.14"/><path d="M320 186v24l16 10" stroke="${accent}" stroke-width="5" stroke-linecap="round" fill="none"/>`,
    speaker: `<rect x="245" y="95" width="150" height="225" rx="20" fill="${accent}" opacity="0.14" stroke="${accent}" stroke-width="4"/><circle cx="320" cy="155" r="24" fill="#ffffff" stroke="${accent}" stroke-width="3"/><circle cx="320" cy="245" r="44" fill="#ffffff" stroke="${accent}" stroke-width="4"/><circle cx="320" cy="245" r="16" fill="${accent}"/>`,
    bag: `<path d="M265 150v-22c0-30 24-54 55-54s55 24 55 54v22" fill="none" stroke="${accent}" stroke-width="6"/><rect x="215" y="150" width="210" height="165" rx="18" fill="${accent}" opacity="0.16" stroke="${accent}" stroke-width="4"/><path d="M215 198h210" stroke="${accent}" stroke-width="3"/>`,
    appliance: `<rect x="225" y="96" width="190" height="222" rx="14" fill="${accent}" opacity="0.14" stroke="${accent}" stroke-width="4"/><circle cx="320" cy="214" r="56" fill="#ffffff" stroke="${accent}" stroke-width="4"/><circle cx="320" cy="214" r="34" fill="${accent}" opacity="0.18"/><path d="M250 128h140" stroke="${accent}" stroke-width="3"/>`,
    console: `<rect x="195" y="140" width="250" height="130" rx="26" fill="${accent}" opacity="0.16" stroke="${accent}" stroke-width="4"/><path d="M250 185v40M230 205h40" stroke="${accent}" stroke-width="6" stroke-linecap="round"/><circle cx="375" cy="192" r="9" fill="${accent}"/><circle cx="398" cy="215" r="9" fill="${accent}"/>`,
  };
  const safeTitle = title.replace(/[<>&"]/g, '').slice(0, 36);
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="480" viewBox="0 0 640 480">` +
    `<rect width="640" height="480" fill="${bg}"/>` +
    (iconMap[shape] || iconMap.phone) +
    `<text x="320" y="388" font-family="system-ui,sans-serif" font-size="20" font-weight="600" fill="#0f172a" text-anchor="middle">${safeTitle}</text>` +
    `<text x="320" y="418" font-family="system-ui,sans-serif" font-size="14" fill="#64748b" text-anchor="middle">KINGSLEY COLLECTION</text>` +
    `</svg>`;
  return 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(svg);
}

export type MockProduct = {
  id: string;
  sku: string;
  name: string;
  description: string;
  category: string;
  parentCategory: string;
  categoryPath: string;
  brand: string;
  seoKeywords: string;
  spotlight: boolean;
  testProduct: boolean;
  type: string;
  price: number;
  currency: string;
  stockQuantity: number;
  active: boolean;
  images: string[];
  imageUrl: string;
  ratingAverage: number;
  ratingCount: number;
  catalogRating: number;
  catalogRatingCount: number;
  condition: string;
};

export const MOCK_SHOP = {
  id: '9a64d0d4-f4da-4ab2-9260-eeeb0ab01371',
  name: 'KINGSLEY COLLECTION',
  slug: 'kingsley',
  description:
    'Shop electronics, smartphones, laptops, home appliances, and fashion at KINGSLEY COLLECTION with M-PESA and card checkout across Kenya.',
  logoUrl: '/kingsley-logo.jpg',
  whatsappNumber: '+254719841370',
  contactPhone: '+254719841370',
  contactEmail: 'support@blackhole.co.ke',
  termsAndConditions: '',
  privacyPolicy: '',
  returnPolicy: '',
  deliveryPolicy: '',
  deliveryHomeFee: 250,
  deliveryPickupFee: 100,
  cashOnDeliveryEnabled: true,
  cashOnPickupEnabled: true,
  faqs: [] as Array<{ question: string; answer: string }>,
  theme: '#0068B5',
};

const rawProducts: Array<Omit<MockProduct, 'imageUrl' | 'testProduct' | 'type' | 'currency' | 'active' | 'catalogRating' | 'catalogRatingCount' | 'condition'>> = [
  {
    id: '11111111-1111-4111-8111-111111111101',
    sku: 'KC-SAM-A55-256',
    name: 'Samsung Galaxy A55 5G 256GB Smartphone',
    description:
      'Samsung Galaxy A55 5G featuring a 6.6-inch Super AMOLED 120Hz display, 8GB RAM, 256GB storage, 50MP OIS triple camera, and 5000mAh fast-charging battery.',
    category: 'Samsung Phones',
    parentCategory: 'Mobile phones',
    categoryPath: 'Mobile phones > Samsung Phones',
    brand: 'Samsung',
    seoKeywords: 'samsung galaxy a55 5g smartphone kenya',
    spotlight: true,
    price: 46500,
    stockQuantity: 18,
    images: [svgProductArt('Galaxy A55 5G', '#f0f7ff', '#0068B5', 'phone')],
    ratingAverage: 4.8,
    ratingCount: 34,
  },
  {
    id: '11111111-1111-4111-8111-111111111102',
    sku: 'KC-APP-IP15-128',
    name: 'Apple iPhone 15 128GB Factory Unlocked',
    description:
      'Apple iPhone 15 with Dynamic Island, 48MP main camera, A16 Bionic chip, USB-C connectivity, and Super Retina XDR OLED display.',
    category: 'iPhones',
    parentCategory: 'Mobile phones',
    categoryPath: 'Mobile phones > iPhones',
    brand: 'Apple',
    seoKeywords: 'iphone 15 128gb nairobi apple',
    spotlight: true,
    price: 98500,
    stockQuantity: 10,
    images: [svgProductArt('iPhone 15 128GB', '#f8fafc', '#0f172a', 'phone')],
    ratingAverage: 4.9,
    ratingCount: 27,
  },
  {
    id: '11111111-1111-4111-8111-111111111103',
    sku: 'KC-HP-EB840-G8',
    name: 'HP EliteBook 840 G8 Core i7 16GB 512GB SSD',
    description:
      'Slim aluminum 14-inch business ultrabook powered by 11th Gen Intel Core i7, 16GB DDR4 RAM, 512GB NVMe SSD, backlit keyboard, and Bang & Olufsen audio.',
    category: 'Laptops',
    parentCategory: 'Computers & Laptops',
    categoryPath: 'Computers & Laptops > Laptops',
    brand: 'HP',
    seoKeywords: 'hp elitebook 840 g8 laptop core i7',
    spotlight: true,
    price: 54000,
    stockQuantity: 12,
    images: [svgProductArt('HP EliteBook 840', '#eff6ff', '#1d4ed8', 'laptop')],
    ratingAverage: 4.7,
    ratingCount: 19,
  },
  {
    id: '11111111-1111-4111-8111-111111111104',
    sku: 'KC-LG-OLED-55',
    name: 'Hisense 55-Inch 4K UHD Smart VIDAA TV',
    description:
      '55-inch 4K Ultra HD frameless smart television with Dolby Vision, HDR10+, built-in Wi-Fi, YouTube, Netflix, and crisp DTS Virtual:X audio.',
    category: 'TVs',
    parentCategory: 'TV, Audio & Cameras',
    categoryPath: 'TV, Audio & Cameras > TVs',
    brand: 'Hisense',
    seoKeywords: 'hisense 55 inch 4k smart tv',
    spotlight: true,
    price: 49900,
    stockQuantity: 8,
    images: [svgProductArt('55" 4K Smart TV', '#f5f3ff', '#4f46e5', 'tv')],
    ratingAverage: 4.6,
    ratingCount: 22,
  },
  {
    id: '11111111-1111-4111-8111-111111111105',
    sku: 'KC-TEC-CAM30-256',
    name: 'Tecno Camon 30 256GB 8GB RAM',
    description:
      'AMOLED 120Hz display, 50MP ultra-steady camera, 70W ultra charge, and generous 256GB storage built for creators and everyday multitaskers.',
    category: 'Tecno Phones',
    parentCategory: 'Mobile phones',
    categoryPath: 'Mobile phones > Tecno Phones',
    brand: 'Tecno',
    seoKeywords: 'tecno camon 30 256gb',
    spotlight: false,
    price: 27500,
    stockQuantity: 25,
    images: [svgProductArt('Tecno Camon 30', '#ecfdf5', '#059669', 'phone')],
    ratingAverage: 4.5,
    ratingCount: 15,
  },
  {
    id: '11111111-1111-4111-8111-111111111106',
    sku: 'KC-XIA-RN13-256',
    name: 'Xiaomi Redmi Note 13 Pro 256GB',
    description:
      '200MP OIS camera system, 1.5K AMOLED display, Snapdragon processor, and 67W turbo charging.',
    category: 'Xiaomi Phones',
    parentCategory: 'Mobile phones',
    categoryPath: 'Mobile phones > Xiaomi Phones',
    brand: 'Xiaomi',
    seoKeywords: 'redmi note 13 pro xiaomi',
    spotlight: false,
    price: 33900,
    stockQuantity: 14,
    images: [svgProductArt('Redmi Note 13 Pro', '#fff7ed', '#ea580c', 'phone')],
    ratingAverage: 4.7,
    ratingCount: 21,
  },
  {
    id: '11111111-1111-4111-8111-111111111107',
    sku: 'KC-JBL-CH5-BLK',
    name: 'JBL Charge 5 Portable Waterproof Bluetooth Speaker',
    description:
      'Bold JBL Original Pro Sound with up to 20 hours of playtime, IP67 waterproof and dustproof build, and built-in powerbank USB port.',
    category: 'Speakers & Home Audio',
    parentCategory: 'TV, Audio & Cameras',
    categoryPath: 'TV, Audio & Cameras > Speakers & Home Audio',
    brand: 'JBL',
    seoKeywords: 'jbl charge 5 bluetooth speaker',
    spotlight: false,
    price: 18500,
    stockQuantity: 20,
    images: [svgProductArt('JBL Charge 5', '#fef2f2', '#dc2626', 'speaker')],
    ratingAverage: 4.9,
    ratingCount: 41,
  },
  {
    id: '11111111-1111-4111-8111-111111111108',
    sku: 'KC-SAM-GW6-44',
    name: 'Samsung Galaxy Watch 6 44mm Bluetooth',
    description:
      'Sapphire crystal glass, sleep coaching, heart rate & body composition tracking, and seamless Android notifications.',
    category: 'Smart Watches & Trackers',
    parentCategory: 'Phones & Tablets',
    categoryPath: 'Phones & Tablets > Smart Watches & Trackers',
    brand: 'Samsung',
    seoKeywords: 'galaxy watch 6 smartwatch',
    spotlight: false,
    price: 29500,
    stockQuantity: 11,
    images: [svgProductArt('Galaxy Watch 6', '#f0fdf4', '#16a34a', 'watch')],
    ratingAverage: 4.6,
    ratingCount: 13,
  },
  {
    id: '11111111-1111-4111-8111-111111111109',
    sku: 'KC-SONY-PS5-SLIM',
    name: 'Sony PlayStation 5 Slim 1TB Disc Edition',
    description:
      'Ultra-high speed 1TB SSD, 4K 120Hz gaming output, DualSense wireless controller with haptic feedback and adaptive triggers.',
    category: 'Video Game Consoles',
    parentCategory: 'Gaming',
    categoryPath: 'Gaming > Video Game Consoles',
    brand: 'Sony',
    seoKeywords: 'ps5 slim playstation 5 console',
    spotlight: false,
    price: 78000,
    stockQuantity: 6,
    images: [svgProductArt('PlayStation 5 Slim', '#eff6ff', '#2563eb', 'console')],
    ratingAverage: 5.0,
    ratingCount: 16,
  },
  {
    id: '11111111-1111-4111-8111-111111111110',
    sku: 'KC-RAM-FRIDGE-210',
    name: 'Ramtons 210L Double Door Frost-Free Fridge',
    description:
      'Energy-efficient double-door refrigerator with adjustable tempered glass shelves, vegetable crisper, and silent compressor.',
    category: 'Fridges & Freezers',
    parentCategory: 'Home Appliances',
    categoryPath: 'Home Appliances > Fridges & Freezers',
    brand: 'Ramtons',
    seoKeywords: 'ramtons fridge 210l double door',
    spotlight: false,
    price: 38500,
    stockQuantity: 7,
    images: [svgProductArt('Ramtons 210L Fridge', '#f8fafc', '#0284c7', 'appliance')],
    ratingAverage: 4.5,
    ratingCount: 9,
  },
  {
    id: '11111111-1111-4111-8111-111111111111',
    sku: 'KC-PHIL-AIRFRY-6L',
    name: 'Philips Essential 6.2L Digital Air Fryer',
    description:
      'Rapid Air technology for crispy frying with up to 90% less fat, digital touch display with 7 presets, and dishwasher-safe basket.',
    category: 'Small Kitchen Appliances',
    parentCategory: 'Home Appliances',
    categoryPath: 'Home Appliances > Small Kitchen Appliances',
    brand: 'Philips',
    seoKeywords: 'philips air fryer 6.2l kitchen',
    spotlight: false,
    price: 14900,
    stockQuantity: 19,
    images: [svgProductArt('Philips 6.2L Air Fryer', '#fffbeb', '#d97706', 'appliance')],
    ratingAverage: 4.8,
    ratingCount: 28,
  },
  {
    id: '11111111-1111-4111-8111-111111111112',
    sku: 'KC-FASH-TOTE-BLK',
    name: 'Classic Structured Leather Executive Laptop Tote',
    description:
      'Padded 15.6-inch laptop compartment, durable full-grain finish, zip-top closure, and reinforced shoulder straps.',
    category: 'Bags',
    parentCategory: 'Fashion',
    categoryPath: 'Fashion > Bags',
    brand: 'Kingsley',
    seoKeywords: 'leather laptop bag tote',
    spotlight: false,
    price: 4800,
    stockQuantity: 30,
    images: [svgProductArt('Executive Tote Bag', '#fdf2f8', '#be185d', 'bag')],
    ratingAverage: 4.7,
    ratingCount: 12,
  },
];

export const MOCK_PRODUCTS: MockProduct[] = rawProducts.map((item) => ({
  ...item,
  imageUrl: item.images[0] || '',
  testProduct: false,
  type: 'physical',
  currency: 'KES',
  active: true,
  catalogRating: item.ratingAverage,
  catalogRatingCount: item.ratingCount,
  condition: 'new',
}));

const mockBuyerUsers = new Map<string, any>();
const mockBuyerSessions = new Map<string, any>();
const mockCarts = new Map<string, Record<string, number>>();
const mockWishlists = new Map<string, Set<string>>();
const mockOrders = new Map<string, any[]>();
const mockReviews = new Map<string, any[]>();
const mockCartShares = new Map<string, Record<string, number>>();

function categoryMatches(p: MockProduct, selectedCategory: string): boolean {
  const selected = selectedCategory.trim().toLowerCase();
  if (!selected || selected === 'all products') return true;
  const parts = selected.split('|').map((v) => v.trim().toLowerCase()).filter(Boolean);
  const pCat = p.category.toLowerCase();
  const pParent = p.parentCategory.toLowerCase();
  const pPathParts = p.categoryPath.split('>').map((v) => v.trim().toLowerCase());
  for (const val of parts) {
    if (pParent === val || pCat === val || pPathParts.includes(val)) return true;
    const group = storefrontCategories.find(
      (c) => c.name.toLowerCase() === val || c.subcategories.some((s) => s.toLowerCase() === val),
    );
    if (group && (group.name.toLowerCase() === val || val.startsWith('all '))) {
      const allowed = [group.name, ...group.subcategories].map((x) => x.toLowerCase());
      if (allowed.includes(pParent) || allowed.includes(pCat)) return true;
    }
  }
  return false;
}

function searchMatches(p: MockProduct, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const intent = parseSearchIntent(query);
  if (intent.maxPriceKes !== null && p.price > intent.maxPriceKes) return false;
  if (intent.minPriceKes !== null && p.price < intent.minPriceKes) return false;
  const hay = [p.name, p.description, p.category, p.parentCategory, p.brand, p.seoKeywords, p.sku]
    .join(' ')
    .toLowerCase();
  if (hay.includes(q)) return true;
  const tokens = q
    .replace(/\b(?:under|below|above|over)\s*(?:kes|ksh|sh\.?)?\s*\d[\d,]*\s*k?\b/gi, ' ')
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2);
  if (!tokens.length) return true;
  return tokens.every((t) => hay.includes(t));
}

function cookieValue(req: any, name: string): string {
  const item = String(req.headers?.cookie || '')
    .split(';')
    .map((x: string) => x.trim())
    .find((x: string) => x.startsWith(name + '='));
  try {
    return item ? decodeURIComponent(item.slice(name.length + 1)) : '';
  } catch {
    return '';
  }
}

export function handleMockStorefront(req: any, res: any) {
  const send = (s: number, b: unknown) => res.status(s).json(b);
  if (String(req.query?.manifest || '') === '1') {
    const kind = String(req.query?.type || 'store');
    const icons = [
      { src: '/kingsley-icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/kingsley-icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/kingsley-icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ];
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
    if (kind === 'seller') {
      return send(200, {
        id: '/dashboard',
        name: 'KINGSLEY COLLECTION Seller Dashboard',
        short_name: 'KINGSLEY Seller',
        description: 'Manage KINGSLEY COLLECTION products, orders and M-PESA payments.',
        theme_color: '#0f52ba',
        background_color: '#f8fafc',
        display: 'standalone',
        start_url: '/dashboard',
        scope: '/',
        icons,
      });
    }
    return send(200, {
      id: '/',
      name: MOCK_SHOP.name,
      short_name: 'KINGSLEY',
      description: MOCK_SHOP.description,
      theme_color: MOCK_SHOP.theme,
      background_color: '#f8fafc',
      display: 'standalone',
      start_url: '/',
      scope: '/',
      icons,
    });
  }

  const requestedLimit = Math.max(1, Math.min(60, Number(req.query?.limit) || 24));
  const requestedOffset = Math.max(0, Number(req.query?.offset) || 0);
  const requestedSearch = String(req.query?.search || '').trim().slice(0, 140);
  const requestedCategory = String(req.query?.category || '').trim().slice(0, 100);
  const requestedProductKey = String(req.query?.productKey || '').trim().slice(0, 120);
  const requestedIds = String(req.query?.ids || '')
    .split(',')
    .map((id) => id.trim())
    .filter(Boolean);

  let filtered = MOCK_PRODUCTS.filter((p) => {
    if (requestedProductKey && p.sku !== requestedProductKey && p.id !== requestedProductKey) return false;
    if (requestedIds.length && !requestedIds.includes(p.id)) return false;
    if (requestedCategory && !categoryMatches(p, requestedCategory)) return false;
    if (requestedSearch && !searchMatches(p, requestedSearch)) return false;
    return true;
  });

  const totalProducts = filtered.length;
  const page = filtered.slice(requestedOffset, requestedOffset + requestedLimit);
  res.setHeader('Cache-Control', 'no-store');
  return send(200, {
    shop: {
      name: MOCK_SHOP.name,
      slug: MOCK_SHOP.slug,
      description: MOCK_SHOP.description,
      logoUrl: MOCK_SHOP.logoUrl,
      whatsappNumber: MOCK_SHOP.whatsappNumber,
      contactPhone: MOCK_SHOP.contactPhone,
      contactEmail: MOCK_SHOP.contactEmail,
      termsAndConditions: MOCK_SHOP.termsAndConditions,
      privacyPolicy: MOCK_SHOP.privacyPolicy,
      returnPolicy: MOCK_SHOP.returnPolicy,
      deliveryPolicy: MOCK_SHOP.deliveryPolicy,
      deliveryHomeFee: MOCK_SHOP.deliveryHomeFee,
      deliveryPickupFee: MOCK_SHOP.deliveryPickupFee,
      cashOnDeliveryEnabled: MOCK_SHOP.cashOnDeliveryEnabled,
      cashOnPickupEnabled: MOCK_SHOP.cashOnPickupEnabled,
      faqs: MOCK_SHOP.faqs,
      theme: MOCK_SHOP.theme,
    },
    products: page,
    totalProducts,
    nextOffset: requestedOffset + page.length,
    hasMore: requestedOffset + page.length < totalProducts,
  });
}

function cookieAttrs(req: any, maxAge: number): string {
  const proto = String(req.headers?.['x-forwarded-proto'] || '').split(',')[0].trim().toLowerCase();
  const origin = String(req.headers?.origin || '').trim().toLowerCase();
  const isHttps = proto === 'https' || Boolean(req.secure) || origin.startsWith('https://');
  return isHttps
    ? `Path=/; HttpOnly; Secure; SameSite=None; Partitioned; Max-Age=${maxAge}`
    : `Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}`;
}

export function handleMockBuyerAuth(req: any, res: any) {
  const send = (s: number, b: unknown) => res.status(s).json(b);
  const body = req.body || {};
  const action = String(req.query?.action || body.action || '');
  const token = cookieValue(req, 'das_buyer_auth') || cookieValue(req, 'das_session');

  if (req.method === 'GET' && action === 'session') {
    const user = token ? mockBuyerSessions.get(token) : null;
    if (!user) return send(401, { error: 'Sign in required' });
    return send(200, { customer: user });
  }

  if (req.method === 'POST' && action === 'logout') {
    if (token) mockBuyerSessions.delete(token);
    res.setHeader('Set-Cookie', [`das_buyer_auth=; ${cookieAttrs(req, 0)}`]);
    return send(200, { ok: true });
  }

  if (req.method === 'POST' && (action === 'send-code' || action === 'send-reset-code')) {
    return send(200, { ok: true, message: 'Preview mode: use code 123456 to continue.' });
  }

  if (req.method === 'POST' && action === 'signup') {
    const name = String(body.name || 'Preview Shopper').trim();
    const email = String(body.email || '').trim().toLowerCase();
    const phone = String(body.phone || '+254700000000').trim();
    const customer = {
      id: crypto.randomUUID(),
      name,
      email,
      phone,
      alternativePhone: String(body.alternativePhone || ''),
      address: String(body.address || 'Nairobi, Kenya'),
    };
    mockBuyerUsers.set(email || phone, customer);
    const newTok = 'kg_mock_' + crypto.randomBytes(16).toString('hex');
    mockBuyerSessions.set(newTok, customer);
    res.setHeader('Set-Cookie', [`das_buyer_auth=${encodeURIComponent(newTok)}; ${cookieAttrs(req, 604800)}`]);
    return send(201, { ok: true, customer });
  }

  if (req.method === 'POST' && (action === 'login' || action === 'begin-login' || action === 'verify-login')) {
    const identifier = String(body.email || body.phone || '').trim().toLowerCase();
    if (action === 'begin-login') {
      return send(200, { ok: true, message: 'Preview mode: use code 123456 to sign in.' });
    }
    const existing = mockBuyerUsers.get(identifier) || {
      id: crypto.randomUUID(),
      name: 'Kingsley Shopper',
      email: identifier.includes('@') ? identifier : 'shopper@blackhole.co.ke',
      phone: identifier.includes('@') ? '+254700000000' : identifier || '+254700000000',
      alternativePhone: '',
      address: 'Nairobi, Kenya',
    };
    mockBuyerUsers.set(identifier || existing.phone, existing);
    const newTok = 'kg_mock_' + crypto.randomBytes(16).toString('hex');
    mockBuyerSessions.set(newTok, existing);
    res.setHeader('Set-Cookie', [`das_buyer_auth=${encodeURIComponent(newTok)}; ${cookieAttrs(req, 604800)}`]);
    return send(200, { ok: true, customer: existing });
  }

  if (req.method === 'POST' && action === 'update-profile') {
    const user = token ? mockBuyerSessions.get(token) : null;
    if (!user) return send(401, { error: 'Sign in to update your profile.' });
    const updated = {
      ...user,
      name: String(body.name || user.name),
      email: String(body.email || user.email),
      alternativePhone: String(body.alternativePhone || ''),
      address: String(body.address || user.address),
    };
    mockBuyerSessions.set(token, updated);
    return send(200, { ok: true, customer: updated });
  }

  return send(401, { error: 'Sign in required' });
}

export function handleMockSellerAuth(req: any, res: any) {
  const send = (s: number, b: unknown) => res.status(s).json(b);
  const action = String(req.query?.action || req.body?.action || '');
  if (req.method === 'GET' && action === 'session') {
    return send(401, { error: 'Sign in required' });
  }
  if (req.method === 'POST' && action === 'logout') {
    res.setHeader('Set-Cookie', `das_session=; ${cookieAttrs(req, 0)}`);
    return send(200, { ok: true });
  }
  return send(503, { error: 'Seller authentication requires a connected database (DATABASE_URL).' });
}

export function handleMockCommerce(req: any, res: any) {
  const send = (s: number, b: unknown) => res.status(s).json(b);
  const action = String(req.query?.action || req.body?.action || '');
  const body = req.body || {};
  const token = cookieValue(req, 'das_buyer_auth') || cookieValue(req, 'das_session');
  const buyer = token ? mockBuyerSessions.get(token) : null;
  const buyerKey = buyer?.phone || 'guest';

  if (action === 'coupons-public') {
    return send(200, { coupons: [] });
  }
  if (action === 'coupon-validate') {
    return send(404, { error: 'Coupon not found or expired.' });
  }
  if (action === 'product-reviews') {
    const productId = String(req.query?.productId || body.productId || '');
    if (req.method === 'GET') {
      const list = mockReviews.get(productId) || [];
      return send(200, { reviews: list, averageRating: 4.8, totalReviews: list.length });
    }
    if (!buyer) return send(401, { error: 'Sign in to leave a review.' });
    const entry = {
      id: crypto.randomUUID(),
      reviewer_name: buyer.name,
      rating: Math.max(1, Math.min(5, Number(body.rating) || 5)),
      comment: String(body.comment || '').slice(0, 600),
      created_at: new Date().toISOString(),
    };
    const prev = mockReviews.get(productId) || [];
    mockReviews.set(productId, [entry, ...prev]);
    return send(201, { ok: true, review: entry });
  }
  if (action === 'buyer-cart') {
    if (!buyer) return send(401, { error: 'Sign in required' });
    if (req.method === 'GET') {
      const cart = mockCarts.get(buyerKey) || {};
      const items = Object.entries(cart)
        .map(([id, quantity]) => ({ id, quantity, product: MOCK_PRODUCTS.find((p) => p.id === id) }))
        .filter((x) => x.product);
      return send(200, { cart, items });
    }
    const mode = String(body.mode || 'sync');
    if (mode === 'clear') {
      mockCarts.set(buyerKey, {});
      return send(200, { ok: true, cart: {}, items: [] });
    }
    const current = mode === 'merge' ? { ...(mockCarts.get(buyerKey) || {}) } : {};
    const incoming = body.cart && typeof body.cart === 'object' ? body.cart : {};
    for (const [id, qty] of Object.entries(incoming)) {
      const n = Number(qty);
      if (Number.isInteger(n) && n > 0) current[id] = Math.min(99, (current[id] || 0) + n);
    }
    mockCarts.set(buyerKey, current);
    const items = Object.entries(current)
      .map(([id, quantity]) => ({ id, quantity, product: MOCK_PRODUCTS.find((p) => p.id === id) }))
      .filter((x) => x.product);
    return send(200, { ok: true, cart: current, items });
  }
  if (action === 'buyer-wishlist') {
    if (!buyer) return send(401, { error: 'Sign in required' });
    const set = mockWishlists.get(buyerKey) || new Set<string>();
    if (body.enabled) set.add(String(body.productId));
    else set.delete(String(body.productId));
    mockWishlists.set(buyerKey, set);
    return send(200, { ok: true });
  }
  if (action === 'buyer-account-data') {
    if (!buyer) return send(401, { error: 'Sign in required' });
    const wish = Array.from(mockWishlists.get(buyerKey) || []).map((id) => ({ id }));
    return send(200, { wishlist: wish, followedShops: [], preferences: { deliveryMode: 'home' } });
  }
  if (action === 'buyer-notifications') {
    return send(200, { notifications: [] });
  }
  if (action === 'buyer-delivery-preference') {
    return send(200, { preference: { deliveryMode: 'home', address: buyer?.address || '' } });
  }
  if (action === 'customer-orders') {
    return send(200, { orders: mockOrders.get(buyerKey) || [] });
  }
  if (action === 'order') {
    const itemsIn = Array.isArray(body.items) ? body.items : [];
    const lines = itemsIn
      .map((item: any) => {
        const p = MOCK_PRODUCTS.find((x) => x.id === item.productId);
        if (!p) return null;
        const quantity = Math.max(1, Number(item.quantity) || 1);
        return { productId: p.id, name: p.name, quantity, unitPrice: p.price, lineTotal: p.price * quantity };
      })
      .filter(Boolean) as any[];
    if (!lines.length) return send(400, { error: 'Add at least one item to place an order.' });
    const subtotal = lines.reduce((sum, l) => sum + l.lineTotal, 0);
    const deliveryFee = body.deliveryMethod === 'pickup' ? MOCK_SHOP.deliveryPickupFee : MOCK_SHOP.deliveryHomeFee;
    const orderNumber = 'KC-' + Math.random().toString(36).slice(2, 8).toUpperCase();
    const order = {
      id: crypto.randomUUID(),
      orderNumber,
      status: 'pending',
      deliveryStatus: 'pending',
      paymentMethod: String(body.paymentMethod || 'cash_on_delivery'),
      paymentStatus: 'pending',
      total: subtotal + deliveryFee,
      currency: 'KES',
      createdAt: new Date().toISOString(),
      items: lines,
    };
    const prev = mockOrders.get(buyerKey) || [];
    mockOrders.set(buyerKey, [order, ...prev]);
    mockCarts.set(buyerKey, {});
    return send(201, {
      ok: true,
      orderNumber,
      orderId: order.id,
      chatToken: 'mock_chat_' + orderNumber,
      order,
    });
  }
  if (action === 'customer-chat-threads' || action === 'customer-chat') {
    return send(200, { threads: [], messages: [], attachments: [], order: null });
  }
  if (action === 'buyer-reports') {
    return send(200, { reports: [] });
  }
  return send(200, { ok: true });
}

export function handleMockAi(req: any, res: any) {
  const send = (s: number, b: unknown) => res.status(s).json(b);
  const body = req.body || {};
  const assistant = String(body.assistant || 'jack').toLowerCase();

  if (body.action === 'cart-share-create') {
    const cart = body.cart && typeof body.cart === 'object' ? body.cart : {};
    const token = crypto.randomBytes(24).toString('base64url');
    mockCartShares.set(token, cart);
    const host = String(req.headers['x-forwarded-host'] || req.headers.host || 'localhost:3000').split(',')[0].trim();
    const proto = String(req.headers['x-forwarded-proto'] || 'http').split(',')[0].trim();
    return send(200, { ok: true, url: `${proto}://${host}/?das_cart_share=${encodeURIComponent(token)}`, expiresInDays: 7, itemCount: Object.keys(cart).length });
  }
  if (body.action === 'cart-share-get') {
    const cart = mockCartShares.get(String(body.token || ''));
    if (!cart) return send(404, { error: 'This cart link has expired or is no longer available.' });
    return send(200, { ok: true, cart, shop: MOCK_SHOP.name });
  }
  if (body.action === 'conversation-load' || body.action === 'conversation-clear') {
    return send(401, { error: 'Sign in to save conversations across devices.' });
  }

  const messages = Array.isArray(body.messages) ? body.messages : [];
  const last = String(messages[messages.length - 1]?.content || '').trim();
  if (!last) return send(400, { error: 'Send a message to continue.' });

  if (assistant === 'jack') {
    const matches = MOCK_PRODUCTS.filter((p) => searchMatches(p, last)).slice(0, 4);
    const reply = matches.length
      ? `Here are top matches from ${MOCK_SHOP.name} for "${last}":`
      : `Welcome to ${MOCK_SHOP.name}! Ask me about phones, laptops, TVs, gaming, home appliances, or fashion and I will help you find the right item.`;
    return send(200, {
      ok: true,
      assistant,
      reply,
      products: matches.map((p) => ({
        id: p.id,
        name: p.name,
        description: p.description,
        price: p.price,
        currency: p.currency,
        stock: p.stockQuantity,
        image: p.imageUrl,
      })),
      contact: {
        phone: MOCK_SHOP.contactPhone,
        whatsapp: MOCK_SHOP.whatsappNumber,
        email: MOCK_SHOP.contactEmail,
      },
      conversationId: null,
    });
  }

  return send(200, {
    ok: true,
    assistant,
    reply: `KINGSLEY COLLECTION support is available at ${MOCK_SHOP.contactEmail} or ${MOCK_SHOP.contactPhone}. Connect a database via DATABASE_URL for live merchant order and inventory management.`,
    contact: {
      phone: MOCK_SHOP.contactPhone,
      whatsapp: MOCK_SHOP.whatsappNumber,
      email: MOCK_SHOP.contactEmail,
    },
  });
}
