export interface PolishProductInput {
  id?: string;
  name: string;
  description?: string | null;
  category?: string | null;
  brand?: string | null;
  condition?: string | null;
  sku?: string | null;
  stockQuantity?: number | null;
  price?: number | null;
  variants?: Array<{ name: string; options: Array<{ label: string }> }> | null;
}

export type NormalizedCondition = 'Brand New' | 'Certified Refurbished' | 'Pre-Owned';

export interface ProductSpecItem {
  label: string;
  value: string;
}

export interface EnrichedProductDetails {
  title: string;
  cardTitle: string;
  brand: string;
  condition: NormalizedCondition;
  warranty: string;
  overview: string;
  highlights: ProductSpecItem[];
  inTheBox: string[];
  specs: ProductSpecItem[];
  deliveryNote: string;
  paymentNote: string;
}

const NOISE_BRAND_RE =
  /^(?:generic|unbranded|fashion|oem|renewed|ladies everything|no\s*brand|unknown|null|undefined|n\/?a|none|-)$/i;

const KNOWN_MODEL_SPECS: Array<[RegExp, ProductSpecItem[]]> = [
  [
    /\bvivo\s+x60\s+pro\b/i,
    [
      { label: 'Display', value: '6.56" FHD+ AMOLED 120Hz' },
      { label: 'Processor', value: 'Snapdragon 870 5G Octa-Core' },
      { label: 'Memory & Storage', value: '12GB RAM · 256GB UFS 3.1 Storage' },
      { label: 'Camera', value: '48MP ZEISS Gimbal Triple Rear · 32MP Selfie' },
      { label: 'Battery & Power', value: '4,200mAh · 33W FlashCharge' },
    ],
  ],
  [
    /\boneplus\s+13s\b/i,
    [
      { label: 'Display', value: '6.32" LTPO AMOLED 120Hz' },
      { label: 'Processor', value: 'Snapdragon 8 Elite Octa-Core' },
      { label: 'Memory & Storage', value: '12GB / 16GB RAM · 256GB / 512GB Storage' },
      { label: 'Camera', value: '50MP Dual Rear Camera System · 32MP Front' },
      { label: 'Battery & Power', value: '5,850mAh Silicon-Carbon · 80W SUPERVOOC' },
    ],
  ],
  [
    /\boneplus\s+13\s+5g\b/i,
    [
      { label: 'Display', value: '6.82" 2K LTPO AMOLED 120Hz' },
      { label: 'Processor', value: 'Snapdragon 8 Elite 5G' },
      { label: 'Memory & Storage', value: '12GB / 16GB RAM · 256GB / 512GB Storage' },
      { label: 'Camera', value: '50MP Hasselblad Triple Camera · 32MP Selfie' },
      { label: 'Battery & Power', value: '6,000mAh · 100W Wired & 50W Wireless' },
    ],
  ],
  [
    /\bsamsung\s+galaxy\s+m36\s+5g\b/i,
    [
      { label: 'Display', value: '6.7" FHD+ Super AMOLED 120Hz' },
      { label: 'Processor', value: 'Exynos 1380 5G Octa-Core' },
      { label: 'Memory & Storage', value: '6GB / 8GB RAM · 128GB / 256GB Storage' },
      { label: 'Camera', value: '50MP OIS Triple Rear Camera · 13MP Front' },
      { label: 'Battery & Power', value: '5,000mAh · 25W Fast Charging' },
    ],
  ],
  [
    /\bxiaomi\s+15t\b/i,
    [
      { label: 'Display', value: '6.67" 1.5K AMOLED 120Hz' },
      { label: 'Processor', value: 'MediaTek Dimensity 8400-Ultra 5G' },
      { label: 'Memory & Storage', value: '12GB RAM · 256GB / 512GB Storage' },
      { label: 'Camera', value: '50MP Leica Triple Camera System' },
      { label: 'Battery & Power', value: '5,500mAh · 67W HyperCharge' },
    ],
  ],
  [
    /\binfinix\s+hot\s+70\s+pro\s+5g\b/i,
    [
      { label: 'Display', value: '6.78" FHD+ 120Hz Punch-Hole Display' },
      { label: 'Processor', value: '5G Octa-Core Processor' },
      { label: 'Memory & Storage', value: '8GB RAM (+Extended) · 256GB Storage' },
      { label: 'Camera', value: '50MP AI Dual Rear Camera · Dual-LED Flash' },
      { label: 'Battery & Power', value: '5,000mAh · 33W Fast Charging (USB-C)' },
    ],
  ],
  [
    /\btecno\s+pop\s+20\b/i,
    [
      { label: 'Display', value: '6.67" HD+ 120Hz Smooth Display' },
      { label: 'Memory & Storage', value: '4GB RAM (+Extended) · 64GB / 128GB Storage' },
      { label: 'Camera', value: '13MP AI Rear Camera · 8MP Selfie' },
      { label: 'Battery & Power', value: '5,000mAh All-Day Battery · Type-C' },
      { label: 'Operating System', value: 'Android (Go / HiOS) · Side Fingerprint' },
    ],
  ],
  [
    /\bvivo\s+y11d\b/i,
    [
      { label: 'Display', value: '6.68" HD+ Eye-Care Display' },
      { label: 'Memory & Storage', value: '4GB RAM · 128GB Storage (microSD Support)' },
      { label: 'Camera', value: '50MP Main Rear Camera · 5MP Front' },
      { label: 'Battery & Power', value: '5,500mAh Long-Life Battery · Fast Charge' },
    ],
  ],
  [
    /\bitel\s+2160\b/i,
    [
      { label: 'Display', value: '1.77" Bright QQVGA Screen' },
      { label: 'SIM & Network', value: 'Dual SIM 2G GSM · Unlocked' },
      { label: 'Battery & Power', value: '1,000mAh Long-Standby Removable Battery' },
      { label: 'Extras', value: 'Wireless FM Radio, LED Torch & 3.5mm Audio Jack' },
    ],
  ],
  [
    /\bbontel\s+t1000\b/i,
    [
      { label: 'Display', value: '2.4" Clear Feature Phone Screen' },
      { label: 'SIM & Network', value: 'Dual SIM · Loud Speaker & Torchlight' },
      { label: 'Battery & Power', value: '2,500mAh Extended Standby Battery' },
      { label: 'Extras', value: 'FM Radio, MP3 Playback & MicroSD Slot' },
    ],
  ],
  [
    /\blato\s+nonna\s+gold\s*2\b/i,
    [
      { label: 'Stage & Age', value: 'Stage 2 Follow-On Milk Formula (6–12 Months)' },
      { label: 'Nutrition', value: 'Enriched with DHA, ARA, Prebiotics, Iron & Vitamins' },
      { label: 'Preparation', value: 'Dissolves smoothly in warm boiled water' },
      { label: 'Packaging', value: 'Factory-sealed airtight tin for freshness' },
    ],
  ],
  [
    /\blato\s+nonna\s+gold\s*3\b/i,
    [
      { label: 'Stage & Age', value: 'Stage 3 Growing-Up Milk Formula (1–3 Years)' },
      { label: 'Nutrition', value: 'Supports immunity, bone growth & brain development' },
      { label: 'Preparation', value: 'Easy-mix formula with balanced calcium & iron' },
      { label: 'Packaging', value: 'Factory-sealed airtight tin for freshness' },
    ],
  ],
];

function normSpace(v: unknown): string {
  return String(v ?? '')
    .replace(/[\uFEFF\u200B-\u200D]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function smartCapWords(text: string): string {
  const trimmed = text.trim();
  if (!trimmed) return '';
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
}

export function formatKes(amount: unknown): string {
  const num = Number(amount);
  const safe = Number.isFinite(num) ? Math.max(0, Math.round(num)) : 0;
  return `KES ${safe.toLocaleString('en-KE', { maximumFractionDigits: 0 })}`;
}

export function truncateWholeWords(text: string, maxLength = 38): string {
  const clean = normSpace(text);
  if (!clean) return '';
  if (clean.length <= maxLength) return clean;
  const budget = Math.max(8, maxLength - 3);
  const slice = clean.slice(0, budget);
  const lastSpace = slice.lastIndexOf(' ');
  const candidate = lastSpace > 10 ? slice.slice(0, lastSpace) : slice;
  const trimmed = trimTrailingDanglingWords(candidate) || candidate;
  const finalBase = trimmed.replace(/[.,;:\-·/|&+\s]+$/g, '').trim();
  if (!finalBase) return `${clean.slice(0, budget).trim()}...`;
  return `${finalBase}...`;
}

export function normalizeBrandName(rawBrand: string | null | undefined, title = ''): string {
  const b = normSpace(rawBrand);
  if (b && !NOISE_BRAND_RE.test(b)) {
    if (/^smartraha\s*life$/i.test(b)) return 'Smartraha Life';
    if (/^mojo\s+skincare$/i.test(b)) return 'Mojo Skincare';
    if (/^oneplus$/i.test(b)) return 'OnePlus';
    if (/^motorola$/i.test(b)) return 'Motorola';
    if (/^synix$/i.test(b)) return 'Syinix';
    if (/^vivo$/i.test(b)) return 'Vivo';
    if (/^itel$/i.test(b)) return 'Itel';
    if (/^realme$/i.test(b)) return 'Realme';
    if (/^honor$/i.test(b)) return 'Honor';
    return b;
  }
  const t = title.toLowerCase();
  if (/\bthinkpad\b|\bideapad\b|\bchromebook\s*300e\b|\blenovo\b/.test(t)) return 'Lenovo';
  if (/\bprobook\b|\belitebook\b|\bchromebook\s*11a\b|\bhp\b/.test(t)) return 'HP';
  if (/\blatitude\b|\bdell\b/.test(t)) return 'Dell';
  if (/\bversapro\b/.test(t)) return 'NEC';
  if (/\bapple\b|\biphone\b|\bmacbook\b|\bipad\b/.test(t)) return 'Apple';
  if (/\bsamsung\b|\bgalaxy\b/.test(t)) return 'Samsung';
  if (/\bgoogle\s+pixel\b/.test(t)) return 'Google';
  if (/\bxiaomi\b|\bredmi\b|\bpoco\b/.test(t)) return 'Xiaomi';
  if (/\bhuawei\b/.test(t)) return 'Huawei';
  if (/\bulefone\b/.test(t)) return 'Ulefone';
  if (/\bblackview\b/.test(t)) return 'Blackview';
  if (/\boukitel\b/.test(t)) return 'Oukitel';
  if (/\bunihertz\b/.test(t)) return 'Unihertz';
  return '';
}

export function resolveProductCondition(
  rawCondition: string | null | undefined,
  rawName: string,
  description?: string | null,
  rawBrand?: string | null,
): NormalizedCondition {
  const cond = normSpace(rawCondition).toLowerCase();
  if (cond) {
    if (/refurb|renew/.test(cond)) return 'Certified Refurbished';
    if (/used|pre-?owned|second/.test(cond)) return 'Pre-Owned';
    if (/new|brand\s*new|sealed/.test(cond)) return 'Brand New';
  }
  const combined = `${rawName} ${description || ''} ${rawBrand || ''}`;
  if (/\b(?:refurbished|renewed|ex-?uk|uk\s*used|certified\s+pre-?owned)\b/i.test(combined)) {
    return 'Certified Refurbished';
  }
  if (/\b(?:second\s*hand|pre-?owned|\bused\b)\b/i.test(combined)) {
    return 'Pre-Owned';
  }
  return 'Brand New';
}

export function extractWarrantyLabel(
  rawName: string,
  description: string | null | undefined,
  category: string | null | undefined,
  condition: NormalizedCondition,
): string {
  const hay = `${rawName}\n${description || ''}`;
  const yrMatch =
    hay.match(/\b(\d+)\s*(?:yrs?|years?)\s*(?:wrty|warranty)\b/i) ||
    hay.match(/\((\d+)\s*(?:yr|yrs)\s*(?:wrty|warranty)\b[^)]*\)?/i);
  if (yrMatch) {
    const n = Number(yrMatch[1]);
    if (n > 0 && n <= 10) return n === 1 ? '1 Year Warranty' : `${n} Years Warranty`;
  }
  const moMatch =
    hay.match(/\b(\d+)\s*(?:mos?|months?)\s*(?:wrty|warranty)\b/i) ||
    hay.match(/\((\d+)\s*(?:months?)\s*(?:wrty|warranty)[^)]*\)?/i);
  if (moMatch) {
    const n = Number(moMatch[1]);
    if (n > 0 && n <= 36) return n === 1 ? '1 Month Warranty' : `${n} Months Warranty`;
  }

  if (condition === 'Certified Refurbished') return '6 Months Seller Warranty';
  if (condition === 'Pre-Owned') return '3 Months Seller Warranty';

  const cat = `${category || ''} ${rawName}`.toLowerCase();
  if (
    /\b(phones?|iphone|smartphones?|tablets?|ipads?|laptops?|notebooks?|ultrabooks?|chromebooks?|tvs?|televisions?|microwaves?|kettles?|blenders?|refrigerators?|fridges?|cookers?|soundbars?|speakers?|subwoofers?|printers?|monitors?|amplifiers?|crossovers?)\b/.test(
      cat,
    )
  ) {
    return '1 Year Manufacturer Warranty';
  }
  if (/\b(watch(?:es)?|smartwatch(?:es)?|earbuds?|headphones?|chargers?|power\s*banks?|routers?|cameras?|pumps?|tools?|repair\s*kits?)\b/.test(cat)) {
    return '6 Months Warranty';
  }
  return '7-Day Quality Guarantee';
}

function cleanUnitTypos(text: string): string {
  return text
    .replace(/\b(\d+)\s*(GB|TB|MB)GB\b/gi, (_, n, u) => `${n}${u.toUpperCase()}`)
    .replace(/\b(\d+)\s*(gb|tb|mb)\b/gi, (_, n, u) => `${n}${u.toUpperCase()}`)
    .replace(/\b(\d+)\s*Gb\b/g, '$1GB')
    .replace(/\b50M\b(?=\s+\d+GB)/gi, '50MP')
    .replace(/\bSnapdargon\b/gi, 'Snapdragon')
    .replace(/\bOrignal\b/gi, 'Original')
    .replace(/\bTelephon\b/gi, 'Camera')
    .replace(/\bMobil\s+Phone\b/gi, '')
    .replace(/\bSmartphon\b/gi, 'Smartphone')
    .replace(/\bFMRadio\b/gi, 'FM Radio')
    .replace(/\bSubwoofer\s+Woofer\b/gi, 'Subwoofer')
    .replace(/\bSmartraha\s*life\s+Smartrahalife\b/gi, 'Smartraha Life')
    .replace(/\bSmartrahalife\b/gi, 'Smartraha Life')
    .replace(/\bSmartraha\s+life\b/gi, 'Smartraha Life')
    .replace(/\bSynix\b/gi, 'Syinix')
    .replace(/\bWindows\s*10\s*pro\b/gi, 'Windows 10 Pro')
    .replace(/\bWindows\s*11\s*pro\b/gi, 'Windows 11 Pro')
    .replace(/\bWin\s*11\b/gi, 'Windows 11')
    .replace(/\bWin\s*10\b/gi, 'Windows 10')
    .replace(/\bChrome\s*OS\b/gi, 'ChromeOS')
    .replace(/\bintel\s+celeron\b/gi, 'Intel Celeron')
    .replace(/\bWi-?fi\b/gi, 'Wi-Fi')
    .replace(/\b120HZ\b/g, '120Hz')
    .replace(/\b144HZ\b/g, '144Hz')
    .replace(/\b165HZ\b/g, '165Hz')
    .replace(/\bram\b/gi, 'RAM')
    .replace(/\bssd\b/gi, 'SSD')
    .replace(/\bemmc\b/gi, 'eMMC')
    .replace(/\bWarranty0\b/gi, 'Warranty')
    .replace(/”|″|''/g, '"')
    .replace(/(\d+(?:\.\d+)?)\s*"(?=\s*[A-Za-z])/g, '$1" ')
    .replace(/(\d+(?:\.\d+)?)\s+(?=")/g, '$1')
    .replace(/\b(\d+(?:\.\d+)?)\s*(?:inch(?:es)?|-inch)\b/gi, '$1"');
}

function trimTrailingDanglingWords(s: string): string {
  return s
    .replace(/[\s,·—\-/|&+]+$/g, '')
    .replace(/\bDimensity\s+\d\s*$/i, '')
    .replace(/\b(?:for|with|and|or|to|of|in|on|by|from|mtk|dim|batter|smartphon|telephon|wate|andr|snapdrag|cooling|sm|open|free)\s*$/i, '')
    .replace(/[\s,·—\-/|&+]+$/g, '')
    .trim();
}

export function cleanProductTitle(
  rawName: string,
  opts?: { brand?: string | null; category?: string | null; maxLength?: number },
): string {
  let s = normSpace(rawName);
  if (!s) return 'Storefront Product';

  if (/^baby\s+rocker$/i.test(s)) {
    return 'Convertible Baby Rocker & Stationary Seat';
  }

  s = cleanUnitTypos(s);

  const isRefurb = /\b(?:refurbished|renewed)\b/i.test(s) || /\brenewed\b/i.test(normSpace(opts?.brand));

  // Strip warranty tags & noisy parentheticals cleanly without leaving "()"
  s = s
    .replace(/\(\s*\d+\s*(?:yr|yrs|years?|mos?|months?)\s*(?:wrty|warranty)[^)]*\)?/gi, ' ')
    .replace(/\|\s*\d+\s*(?:yr|yrs|years?|mos?|months?)\s*(?:wrty|warranty)\b/gi, ' ')
    .replace(/,\s*\d+\s*(?:yr|yrs|years?|mos?|months?)\s*(?:wrty|warranty)\b/gi, ' ')
    .replace(/\b\d+\s*(?:yr|yrs|years?|mos?|months?)\s*(?:wrty|warranty)\b/gi, ' ')
    .replace(/\(\s*(?:refurbished|renewed|used)\s*\)/gi, ' ')
    .replace(/[-\s]*\bRefurbished\b[-\s]*/gi, ' ')
    .replace(/\(\s*\)/g, ' ');

  // Specific cleanups for ultra-long or broken supplier listings
  if (/Half[- ]Finger\s+Cycling\s+Gloves/i.test(s)) {
    const color = /\bRED\b/i.test(s) ? 'Red' : /\bBLACK\b/i.test(s) ? 'Black' : '';
    const model = /\bHG-1\b/i.test(s) ? 'HG-1 ' : '';
    s = `${model}Breathable Half-Finger Tactical Cycling & Gym Gloves${color ? ` — ${color}` : ''}`;
  } else if (/Extra\s+Large\s+Moving\s+Luggage\s+Bags/i.test(s)) {
    s = 'Extra-Large Foldable Heavy-Duty Storage & Moving Bag';
  } else if (/Portable\s+Mini\s+Hand\s+Air\s+Pump\s+20cm/i.test(s)) {
    s = '20cm Portable Steel Hand Air Pump — Ball & Tyre Inflator';
  } else if (/Pink\s+Collagen\s+Volume\s+Multi\s+Balm/i.test(s)) {
    s = 'Pink Collagen Volume Multi-Balm Stick — Eye, Lip & Face Care';
  } else if (/Turmeric\s*&\s*Kojic\s+Acid\s+Cleansing\s+Pads/i.test(s)) {
    s = 'Turmeric & Kojic Acid Gentle Facial Cleansing Pads (20pcs, Set of 2)';
  } else if (/Turmeric\s+Kojic\s+Acid\s+Anti\s+Acne\s+Whitening/i.test(s)) {
    s = 'Turmeric & Kojic Acid Foaming Facial Cleanser with Silicone Brush';
  } else if (/Inflatable\s+baby\s+seat/i.test(s)) {
    s = 'Flushrenic Inflatable Baby Floor Seat with Built-In Pump (3M+)';
  } else if (/Baby\s+walking\s+cart/i.test(s)) {
    s = 'Flushrenic Multifunctional Anti-Rollover Baby Walker & Push Cart (5–18M)';
  } else if (/Men\s+Woman\s+Facial\s+Cleaning\s+Brush/i.test(s)) {
    s = 'Silicone Mini Facial Cleansing & Exfoliating Scrub Brush';
  } else if (/Face\s+Roller,\s*Oily\s+Skin\s+Control/i.test(s)) {
    s = 'Volcanic Stone Oil-Control Facial Roller — Reusable Matte Skincare';
  } else if (/Children’s\s+Safety\s+Car\s+Seat\s+Cushion/i.test(s)) {
    s = "Children's Non-Slip Travel Car Booster Seat Cushion (6M–10 Yrs)";
  } else if (/5\s+in\s+1\s+Baby\s+Rocker/i.test(s)) {
    s = '5-in-1 Musical Convertible Baby Rocker & Bassinet Chair (0–3 Yrs)';
  } else if (/Momeasy\s+(?:Momeasy\s+)?2-in-1\s+Baby\s+Rocker/i.test(s)) {
    s = 'Momeasy 2-in-1 Musical Vibrating Baby Rocker & Stationary Seat';
  } else if (/Women's\s+Simple\s+Tote\s+(?:Fashion\s+)?Bag/i.test(s)) {
    s = "Smartraha Life Women's Everyday Shoulder Tote Handbag";
  } else if (/Fashionable\s+Ladies\s+Shoulder\s+Bag/i.test(s)) {
    s = "Women's Crossbody & Shoulder Handbag with Coin Purse";
  } else if (/Travel\s+Duffel\s+Bag,\s*Large\s+Capacity\s+Waterproof\s+Gym/i.test(s)) {
    s = 'Waterproof Large-Capacity Gym & Travel Duffel Bag with Shoe Pocket (Grey)';
  } else if (/Sports\s+Barrel\s+Duffle\s+Bag/i.test(s)) {
    s = 'Lightweight Oxford Sports & Travel Barrel Duffel Bag';
  } else if (/AILYONS\s+SB401K\s+2\.1CH/i.test(s)) {
    s = 'AILYONS SB401K 2.1CH Soundbar & Subwoofer — Bluetooth, HDMI, AUX (Grey)';
  } else if (/Vitron\s+V42SB\s+2\.1/i.test(s)) {
    s = 'Vitron V42SB 2.1CH Soundbar & Subwoofer — 6000W PMPO, Bluetooth & Remote';
  } else if (/Vitron\s+V646\s+3\.1CH/i.test(s)) {
    s = 'Vitron V646 3.1CH Home Theatre Subwoofer — 10,000W PMPO, Bluetooth & FM';
  } else if (/Desktop\s+Cosmetic\s*&\s*Cologne\s+Organizer/i.test(s)) {
    s = 'Desktop Cosmetic, Perfume & Skincare Vanity Storage Organizer';
  } else if (/Ladies\s+Black\s+Cycling\s+Footwear/i.test(s)) {
    s = "Women's Black Casual & Active Cycling Shoes";
  } else if (/Ladies\s+Brown\s+Cycling\s+Footwear/i.test(s)) {
    s = "Women's Brown Casual & Active Cycling Shoes";
  } else if (/Women's\s+Black\s+Cycling\s+Shoes/i.test(s)) {
    s = "Women's Black Active Cycling & Outdoor Sneakers";
  } else if (/Women's\s+Brown\s+Shoes\s+for\s+Cycling/i.test(s)) {
    s = "Women's Brown Active Cycling & Outdoor Sneakers";
  } else if (/Ladies\s+Everything\s+ladies\s+shoe\s+for\s+work/i.test(s)) {
    s = "Women's Black Canvas Casual Work Sneakers";
  } else if (/Ladies\s+Everything\s+Ladies\s+Black\s+Casual\s+Slip-On\s+Shoes/i.test(s)) {
    s = "Women's Black Breathable Slip-On Casual Sneakers";
  } else if (/Fall-proof\s+Motorcycle\s+Men's\s+Riding\s+Pants/i.test(s)) {
    s = "Men's Windproof Thermal Protective Motorcycle Riding Pants";
  } else if (/Automotive\s+oxygen\s+sensor\s+bias\s+sleeve/i.test(s)) {
    s = '5-Piece CR-V Steel Oxygen Sensor Socket & Thread Repair Kit';
  } else if (/6Pcs\s+Spa\s+Headband\s+Set/i.test(s)) {
    s = '6-Piece Soft Spa Headband & Wristband Set for Skincare & Makeup';
  } else if (/6Pcs\s+Acoustic\s+Foam/i.test(s)) {
    s = '6-Piece 12"×12"×2" Studio Acoustic Soundproofing Foam Wedges (Black & Red)';
  } else if (/13-Piece\s+Satin\s+Silk\s+Beauty\s+Sleep\s+Set/i.test(s)) {
    s = '13-Piece Satin Silk Beauty Sleep & Hair Protection Set';
  } else if (/The\s+Ordinary\s+3-in-1\s+Skincare\s+Trio/i.test(s)) {
    s = 'The Ordinary 3-in-1 Skincare Trio — AHA Peel, Niacinamide & Caffeine Eye';
  } else if (/Nokia\s+2720\s+FLIP\s+4G\s+IS\s+A\s+DUAL-SCREEN/i.test(s)) {
    s = 'Nokia 2720 Flip 4G Dual-Screen KaiOS Feature Phone';
  } else if (/Apple\s+iPhone\s+SE\s+2022\s+SE3.*?\+\s*(\d+GB)\s+Storage/i.test(s)) {
    const cap = s.match(/\+\s*(\d+GB)\s+Storage/i)?.[1] || '128GB';
    s = `Apple iPhone SE (2022) 5G — ${cap}, 4.7" Retina Display`;
  } else if (/Apple\s+iPhone\s+13\s+Pro\b.*?Phone\s+13\s+Pro\s+Max/i.test(s)) {
    s = 'Apple iPhone 13 Pro / 13 Pro Max 5G — Super Retina XDR, Face ID';
  } else if (/Apple\s+iPhone\s+6\s+Unlocked\s+4\.7".*?Can't\s+Use\s+icloud/i.test(s)) {
    s = 'Apple iPhone 6 — 4.7" Display, Unlocked 4G LTE';
  } else if (/Chromebook\s+11A\s+G8\s+EE/i.test(s)) {
    s = 'HP Chromebook 11A G8 EE — Celeron N4020, 4GB RAM + 32GB eMMC, 11.6" HD';
  } else if (/Chromebook\s+300e/i.test(s)) {
    s = 'Lenovo Chromebook 300e x360 Touch — 4GB RAM + 32GB, ChromeOS';
  } else if (/ProBook\s+640\s+G4\/G5/i.test(s)) {
    s = 'HP ProBook 640 G4/G5 — Core i5 8th Gen, 8GB RAM + 256GB SSD, 14" (Silver)';
  } else if (/ThinkPad\s+T440\/S/i.test(s)) {
    s = 'Lenovo ThinkPad T440/s — Core i5, 8GB RAM + 256GB SSD, 14" (Black)';
  } else if (/IdeaPad\s+D330/i.test(s)) {
    s = 'Lenovo IdeaPad D330 2-in-1 Touch — 4GB RAM + 64GB SSD, Windows 10 Pro';
  } else if (/Latitude\s+7280/i.test(s)) {
    s = 'Dell Latitude 7280 — Core i5, 8GB DDR4 + 256GB SSD, Windows 10 Pro';
  } else if (/X1\s+Tablet\s+Core\s+i5/i.test(s)) {
    s = 'Lenovo ThinkPad X1 Tablet — Core i5 8th Gen, 8GB RAM + 256GB SSD Touch';
  } else if (/VersaPro\s+2-in-1\s+Tablet\s+PC/i.test(s)) {
    s = 'NEC VersaPro 2-in-1 Touch Laptop — Core i5 7th Gen, 8GB + 128GB SSD, 12.5"';
  } else if (/10th\s+Generation\s+Core\s+i5,\s*12\.5"/i.test(s)) {
    s = 'Compact Business Laptop — Core i5 10th Gen, 12.5", Windows 11 Pro';
  } else if (/Sonar\s+X2\s+Stainless\s+Steel/i.test(s)) {
    s = 'Sonar X2 2.0L Stainless Steel Electric Kettle — 1500W, Silver & Black';
  } else if (/Sonar\s+Stainless\s+Steel\s+1\.8Ltr/i.test(s)) {
    s = 'Sonar 1.8L Stainless Steel Electric Kettle — 1500W, Silver & Black';
  } else if (/Sonar\s+2L\s+Cordless\s+Electric\s+Kettle/i.test(s)) {
    s = 'Sonar 2.0L Cordless Electric Kettle — 1500W, Black';
  } else if (/AILYONS\s+2L\s+Stainless\s+Steel\s+Electric\s+Kettle/i.test(s)) {
    s = 'AILYONS 2.0L Stainless Steel Electric Kettle — 1500W Fast Boil';
  } else {
    // General cleaning for phones & other listings
    s = s
      .replace(/\+\s*free\s+pen\b/gi, '')
      .replace(/^(?:1\s*pcs?|2\s*pcs?)\s+/i, '')
      .replace(/^(?:Ladies\s+Everything\s+ladies|Ladies\s+Everything)\s+/i, '')
      .replace(/^High\s+[Qq]uality\s+/i, '')
      .replace(/^Imported\s+Premium\s+/i, '')
      .replace(/\b(?:DHL\s+Fast\s+Delivery|Global\s+Firmware|Global\s+Version|Global\s+Rom|Off?ical\s+New|Official\s+New|2026\s+New|Original|Wholesale|Unlocked(?=\s+(?:Apple|Samsung|Xiaomi|Google|Sony|Redmi))|Can't\s+Use\s+icloud\s+ID.*$)\b/gi, ' ')
      .replace(/^MOTOROLA\s+(?:MOTOROLA\s+)?Lenovo\s+/i, 'Motorola ')
      .replace(/^Google\s+Pixel\s+Google\s+Pixel\b/i, 'Google Pixel')
      .replace(/^Oneplus\s+Oneplus\b/i, 'OnePlus')
      .replace(/^Oneplus\b/gi, 'OnePlus')
      .replace(/^Honor\s+Honor\b/i, 'Honor')
      .replace(/^Oppo\s+Oppo\b/i, 'OPPO')
      .replace(/^Lenovo\s+Lenovo\b/i, 'Lenovo')
      .replace(/^Ruioo\s+RUIOO\b/i, 'Ruioo')
      .replace(/^Globalstar\s+Globalstar\b/i, 'Globalstar')
      .replace(/^Sony\s+Used\s+Sony\b/i, 'Sony')
      .replace(/^Samsung\s+(?:AMOLED|C)\s+Samsung\b/i, 'Samsung')
      .replace(/^Xiaomi\s+(?:4G\s+)?Smartphone\s+Xiaomi\b/i, 'Xiaomi')
      .replace(/^Apple\s+(?:Original\s+)?Apple\b/i, 'Apple')
      .replace(/^Men's\s+T-shirt\s+Men's\b/i, "Men's")
      .replace(/^Fitness\s+Clothing\s+Men's\b/i, "Men's")
      .replace(/\b(?:[A-Z]\d{3}[A-Z0-9]{0,2})(?:\s+[A-Z]\d{3}[A-Z0-9]{0,2}){1,5}\b/g, ' ')
      .replace(/\b(?:S906U|G8441\/SO-02K|12mini|13pro|iPhone6)\b/gi, ' ')
      .replace(/\b(?:celular|googleplay|Google\s+Play|Dual[-\s]SIM|OTA|NFC|Mobile\s+Phones?|Cell\s+Phones?|Android\s+Phones?|Smartphone)\b/gi, ' ')
      .replace(/\s*\(\s*\)/g, ' ')
      .replace(/\b([A-Za-z]{3,})\s+\1\b/gi, '$1')
      .replace(/\b(2\.8"\s+Phone)\s*$/i, '2.8" Display')
      .replace(/\(0-7Yrs\b(?!\))/i, '(0–7 Yrs)')
      .replace(/\b(?:vivo|itel|realme|motorola|oneplus)\b/gi, (m) => {
        const l = m.toLowerCase();
        if (l === 'oneplus') return 'OnePlus';
        if (l === 'motorola') return 'Motorola';
        if (l === 'vivo') return 'Vivo';
        if (l === 'itel') return 'Itel';
        return 'Realme';
      });

    // Deduplicate Redmi 12C / duplicated RAM+Storage patterns
    const dupRam = s.match(
      /^((?:Xiaomi|Redmi|Samsung|OPPO|Vivo|Realme|OnePlus|Tecno|Infinix|Itel)\s+[A-Za-z0-9\s+]+?)\s+\d+GB\s+\d+GB\s+.*?(\d+GB\s+RAM\s*\+\s*\d+(?:GB|TB)\s*(?:Storage)?)/i,
    );
    if (dupRam) {
      s = `${dupRam[1].trim()} — ${dupRam[2].replace(/\s+Storage/i, '')}`;
    }

    s = normSpace(s);
    s = trimTrailingDanglingWords(s);
  }

  s = s
    .replace(/\s*\|\s*/g, ' · ')
    .replace(/\s+,\s+/g, ', ')
    .replace(/,{2,}/g, ',')
    .replace(/\s+/g, ' ')
    .trim();

  if (isRefurb && !/\(refurbished\)/i.test(s)) {
    s = `${s} (Refurbished)`;
  }

  s = smartCapWords(s);

  const maxLen = opts?.maxLength ?? 84;
  if (s.length > maxLen) {
    const suffix = isRefurb && !s.slice(0, maxLen).includes('(Refurbished)') ? ' (Refurbished)' : '';
    const budget = maxLen - suffix.length;
    const slice = s.slice(0, budget);
    const breakIdx = Math.max(
      slice.lastIndexOf(' · '),
      slice.lastIndexOf(' — '),
      slice.lastIndexOf(', '),
      slice.lastIndexOf(' '),
    );
    const base = trimTrailingDanglingWords(breakIdx > 32 ? slice.slice(0, breakIdx) : slice);
    s = `${base}${suffix}`;
  }

  return s;
}

export function formatCardTitle(
  rawName: string,
  opts?: { brand?: string | null; category?: string | null; maxLength?: number },
): string {
  const cleaned = cleanProductTitle(rawName, {
    brand: opts?.brand,
    category: opts?.category,
    maxLength: 140,
  });
  return truncateWholeWords(cleaned, opts?.maxLength ?? 38);
}

function parseExistingBullets(description: string): ProductSpecItem[] {
  const out: ProductSpecItem[] = [];
  const seen = new Set<string>();
  const lines = description
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  for (const raw of lines) {
    if (/^(?:key features|specifications|features|what.?s in the box|package contents)\s*:?$/i.test(raw)) continue;
    const isBullet = /^\s*(?:(?:\d+[.)])\s*|[•*\-◦°○])\s*/.test(raw);
    const cleaned = raw
      .replace(/^\s*(?:(?:\d+[.)])\s*|[•*\-◦°○])\s*/, '')
      .replace(/\*\*([^*]+)\*\*/g, '$1')
      .trim();
    if (!cleaned || cleaned.length < 4) continue;
    if (/price in kenya (?:is|starts at)\s*ksh/i.test(cleaned)) continue;
    if (/^[a-z0-9\s+-]+\s+smartphone$/i.test(cleaned)) continue;
    if (/ by [A-Za-z0-9 .-]+\.$/.test(cleaned) && cleaned.length < 180) continue;

    if (isBullet || /^[A-Za-z][A-Za-z0-9\s&/]{2,28}:\s+\S+/.test(cleaned)) {
      const kv = cleaned.match(/^([A-Za-z][A-Za-z0-9\s&/-]{2,30}):\s*(.+)$/);
      if (kv) {
        const label = kv[1].trim();
        const value = kv[2].trim().replace(/\.$/, '');
        if (/^(?:catalogue reference|sku|condition|category|brand|availability)$/i.test(label)) continue;
        const key = `${label.toLowerCase()}:${value.toLowerCase()}`;
        if (!seen.has(key)) {
          seen.add(key);
          out.push({ label, value });
        }
      } else {
        const key = cleaned.toLowerCase();
        if (!seen.has(key)) {
          seen.add(key);
          out.push({ label: inferSpecLabel(cleaned), value: cleaned.replace(/\.$/, '') });
        }
      }
    }
  }
  return out;
}

function inferSpecLabel(text: string): string {
  const t = text.toLowerCase();
  if (/\b(?:amoled|oled|ips|lcd|display|screen|inch|hz|hd\+|fhd)\b/.test(t)) return 'Display';
  if (/\b(?:snapdragon|dimensity|helio|exynos|bionic|celeron|core\s*i[3579]|ryzen|octa-?core|quad-?core|processor|chip)\b/.test(t)) return 'Processor';
  if (/\b(?:ram|storage|ssd|emmc|rom|memory|microsd|expandable)\b/.test(t)) return 'Memory & Storage';
  if (/\b(?:camera|mp|selfie|ois|telephoto)\b/.test(t)) return 'Camera';
  if (/\b(?:mah|battery|charging|supervooc|hypercharge|\d+\s*w\b)\b/.test(t)) return 'Battery & Power';
  if (/\b(?:sim|5g|4g|wifi|wi-fi|bluetooth|usb|hdmi|type-?c|fm radio|aux)\b/.test(t)) return 'Connectivity';
  if (/\b(?:android|ios|windows|chromeos|kaios)\b/.test(t)) return 'Operating System';
  if (/\b(?:cotton|silk|satin|leather|stainless|steel|silicone|oxford|rubber|pu|fabric|waterproof|breathable)\b/.test(t)) return 'Material & Build';
  return 'Highlight';
}

function extractHighlightsFromText(title: string, category: string, description: string): ProductSpecItem[] {
  const source = `${title} ${description}`;
  const out: ProductSpecItem[] = [];
  const add = (label: string, value: string) => {
    const cleanVal = normSpace(value).replace(/[,;.\-]+$/, '');
    if (!cleanVal || out.some((x) => x.label === label)) return;
    out.push({ label, value: cleanVal });
  };

  for (const [re, specs] of KNOWN_MODEL_SPECS) {
    if (re.test(source)) {
      for (const spec of specs) add(spec.label, spec.value);
      break;
    }
  }

  const disp = source.match(
    /\b(\d+(?:\.\d+)?)\s*(?:"|inch(?:es)?|-inch)\s*(?:Dynamic\s*AMOLED(?:\s*2X)?|Super\s*AMOLED|AMOLED|p?OLED|IPS(?:\s*LCD)?|FHD\+|HD\+|Retina|120Hz|90Hz|Touchscreen|Flip)?(?:\s+(?:Display|Screen))?/i,
  );
  if (disp) add('Display', disp[0].replace(/\s+/g, ' ').replace(/inch(?:es)?|-inch/i, '"'));

  const cpu = source.match(
    /\b(?:Snapdragon\s+[A-Za-z0-9\s+]+?|MediaTek\s+(?:Dimensity|Helio)\s+[A-Za-z0-9-]+|Exynos\s+\d+|Apple\s+A\d+(?:\s+Pro)?(?:\s+Bionic)?|Intel\s+(?:Core\s+i[3579](?:\s+\d+(?:th|st|nd|rd)\s+Gen)?|Celeron\s+\w+)|Core\s+i[3579](?:\s+\d+(?:th|st|nd|rd)\s+Gen)?|Octa-?core|Quad-?core)\b/i,
  );
  if (cpu) add('Processor', cpu[0]);

  const mem =
    source.match(/\b(\d+\s*GB\s+RAM\s*(?:\+|and|,|\/)?\s*\d+\s*(?:GB|TB)\s*(?:Storage|SSD|eMMC|ROM)?)\b/i) ||
    source.match(/\b(\d+\s*GB)\s*\+\s*(\d+\s*GB\s+RAM(?:\s*\(\+\d+GB\s+Extended\))?)/i) ||
    source.match(/\b(\d+\s*GB)\s*[+/]\s*(\d+\s*(?:GB|TB)\s*(?:SSD|eMMC|RAM)?)/i);
  if (mem) add('Memory & Storage', mem[0]);

  const cam = source.match(/\b(\d+(?:\.\d+)?MP(?:\s+(?:OIS|Main|Triple|Dual|Rear|Autofocus))?(?:\s+Camera)?)\b/i);
  if (cam) add('Camera', cam[0]);

  const bat = source.match(
    /\b(\d{1},?\d{3}\s*mAh(?:\s+Battery)?(?:\s+with\s+\d+W\s+[A-Za-z\s]+)?|\d[\d,]*\s*W(?:\s+PMPO)?(?:\s+(?:Fast\s+Boil|Fast\s+Charg(?:ing|e)|SUPERVOOC|HyperCharge|Motor))?)\b/i,
  );
  if (bat) add('Battery & Power', bat[0]);

  const os = source.match(/\b(Android\s*\d+|iOS\s*\d+|Windows\s*(?:11|10)(?:\s*Pro)?|ChromeOS|KaiOS)\b/i);
  if (os) add('Operating System', os[0]);

  const catLower = `${category} ${title}`.toLowerCase();

  if (/\b(kettle|blender|microwave|appliance)\b/.test(catLower)) {
    const cap = source.match(/\b(\d+(?:\.\d+)?\s*(?:L|Ltr|Litres?))\b/i);
    if (cap) add('Capacity', cap[1].toUpperCase());
    if (/stainless\s+steel/i.test(source)) add('Material', 'Food-grade stainless steel body');
    else if (/2\s*in\s*1|grinder/i.test(source)) add('Functions', '2-in-1 blending jar & dry mill grinder');
    else if (/digital|solo/i.test(source)) add('Controls', 'Digital control panel with preset cooking timers');
    add('Safety', /boil\s*dry|auto\s*shut/i.test(source) ? 'Auto shut-off & boil-dry safety cut-off' : 'Thermal overload safety protection');
    add('Power Input', 'Standard 220–240V AC Kenyan power compatibility');
  } else if (/\b(speaker|soundbar|subwoofer|home\s+theat|bluetooth)\b/.test(catLower)) {
    const ch = source.match(/\b(\d+\.\d+\s*CH)\b/i);
    add('Audio Channels', ch ? `${ch[1].toUpperCase()} surround channel architecture` : 'Full-range stereo & deep bass acoustic output');
    const ports = ['Bluetooth', 'USB', 'HDMI ARC', 'AUX', 'FM Radio', 'SD Card', 'TF Card'].filter((k) =>
      new RegExp(k.replace(' ', '\\s*'), 'i').test(source),
    );
    add('Connectivity', ports.length ? ports.join(', ') : 'Wireless Bluetooth, USB playback & AUX line-in');
    add('Compatibility', 'Pairs smoothly with smart TVs, smartphones, and laptops');
    add('Control', 'Remote control & front-panel media keys included');
  } else if (/\b(shoe|sandal|sneaker|footwear|hoodie|shirt|vest|pant|glove|cap|balaclava|bag|tote|duffel|athletic|suit|coat)\b/.test(catLower)) {
    const mat = source.match(/\b(100%\s+cotton|cotton|silk|satin|oxford|pu\s+leather|pu|leather|silicone|mesh|rubber\s+sole|fleece|knitted)\b/i);
    add('Material & Build', mat ? `${smartCapWords(mat[1])} build designed for daily wear` : 'Durable stitched construction with breathable finish');
    const color = source.match(/\b(black|white|silver|grey|gray|blue|red|brown|apricot|green|pink|gold)\b/i);
    add('Colour & Style', color ? `${smartCapWords(color[1])} finish — versatile everyday styling` : 'Clean modern everyday finish as pictured');
    add('Comfort & Fit', 'Ergonomic fit tailored for casual, active, or commute use');
    add('Care', 'Easy-clean surface; wipe or wash gently to retain shape');
  } else if (/\b(skincare|cleanser|serum|balm|wash|pad|brush|roller|beauty|sleep|vanity|headband)\b/.test(catLower)) {
    add('Routine Benefit', 'Designed for gentle, consistent daily beauty & self-care routines');
    add('Suitability', 'Comfortable for everyday home use or travel packing');
    add('Finish & Feel', 'Skin-friendly textures tested for comfortable routine application');
    add('Packaging', 'Sealed retail pack inspected prior to dispatch');
  } else if (/\b(baby|infant|rocker|car\s*seat|formula)\b/.test(catLower)) {
    const age = source.match(/\b(\d+\s*(?:months?|yrs?|years?)\s*(?:to|–|-)\s*\d+\s*(?:yrs?|years?)|3M\+|0–?3\s*Yrs|0–?7\s*Yrs|5–?18M|6M–10\s*Yrs|newborn\s+to\s+toddler)\b/i);
    add('Age Suitability', age ? age[0] : 'Designed with infant safety & comfort in mind');
    add('Safety & Support', 'Stable ergonomic build with child-friendly cushioned support');
    add('Maintenance', 'Easy-to-clean removable surfaces for busy parents');
    add('Quality Check', 'Verified clean, intact retail unit before dispatch');
  } else if (/\b(iphone|phones?|smartphones?)\b/.test(catLower)) {
    add('Network & SIM', /\b5g\b/i.test(source) ? '5G & 4G LTE · Unlocked Dual-SIM / eSIM' : '4G LTE / Dual SIM · Factory Unlocked for Safaricom, Airtel & Telkom');
    add('Security & Ports', 'USB-C / Lightning charging & built-in biometric unlock where supported');
  } else if (/\b(laptops?|notebooks?|ultrabooks?|chromebooks?)\b/.test(catLower)) {
    add('Connectivity', 'Built-in Dual-Band Wi-Fi, HD Webcam & USB ports');
    add('Condition Check', 'Full battery, keyboard, display & port diagnostics completed');
  } else {
    add('Build Quality', 'Sturdy practical construction suited for daily household or personal use');
    add('Ready to Use', 'Inspected and packed securely for safe transit across Kenya');
    add('Support', 'Direct merchant assistance before and after delivery');
  }

  return out.slice(0, 6);
}

function buildInTheBoxList(
  cleanTitle: string,
  category: string,
  description: string,
  condition: NormalizedCondition,
  warranty: string,
): string[] {
  const boxSection = description.match(/(?:what'?s\s+in\s+the\s+box|package\s+contents)\s*:?\s*\n+([\s\S]+?)(?:\n{2,}|$)/i);
  if (boxSection) {
    const items = boxSection[1]
      .split(/\r?\n/)
      .map((l) => l.replace(/^\s*(?:[•*\-◦°○]|\d+[.)])\s*/, '').trim())
      .filter((l) => l.length > 2 && l.length < 100);
    if (items.length >= 2) return items.slice(0, 5);
  }

  const hay = `${cleanTitle} ${category} ${description}`.toLowerCase();
  if (/\b(iphone|smartphones?|android\s+phones?|feature\s+phones?|galaxy\s+[aszm]|redmi|poco|reno|oneplus|tecno|infinix|itel|pixel|honor|vivo|realme|nokia\s+\d|bontel)\b/.test(hay)) {
    return [
      `1 × ${cleanTitle}`,
      'USB charging / data cable (plus power adapter where factory-included)',
      'SIM ejector pin & user quick-start guide',
      `Warranty card (${warranty})`,
    ];
  }
  if (/\b(laptops?|notebooks?|ultrabooks?|chromebooks?|thinkpad|probook|latitude|ideapad|versapro)\b/.test(hay)) {
    return [
      `1 × ${cleanTitle}`,
      'Compatible AC power adapter & power cable',
      condition === 'Certified Refurbished'
        ? `Quality-tested ${warranty} slip`
        : `Manufacturer documentation (${warranty})`,
    ];
  }
  if (/\b(soundbars?|speakers?|subwoofers?|home\s+theat)\b/.test(hay)) {
    return [
      `1 × ${cleanTitle}`,
      'Remote control & audio connection cables (AUX / power lead)',
      `User manual & ${warranty} card`,
    ];
  }
  if (/\b(kettles?|blenders?|microwaves?)\b/.test(hay)) {
    return [
      `1 × ${cleanTitle}`,
      /\bblender\b/.test(hay)
        ? 'Main motor base, 1.5L blending jar & dry grinder attachment'
        : 'Detachable power base / turntable & user manual',
      `Warranty documentation (${warranty})`,
    ];
  }

  const packMatch = cleanTitle.match(
    /\b(\d+[- ]?(?:pcs?|pieces?|pack|count)|set\s+of\s+\d+|3-in-1|2-in-1|5-in-1|13-piece|6-piece|5-piece)\b/i,
  );
  return [
    packMatch ? `Complete ${packMatch[0]} set: ${cleanTitle}` : `1 × ${cleanTitle}`,
    'Protective retail packaging inspected prior to dispatch',
    `${warranty} support via Kingsley Collection`,
  ];
}

export function buildEnrichedProductDetails(product: PolishProductInput): EnrichedProductDetails {
  const category = normSpace(product.category) || 'General Catalogue';
  const condition = resolveProductCondition(product.condition, product.name, product.description, product.brand);
  const title = cleanProductTitle(product.name, { brand: product.brand, category, maxLength: 88 });
  const cardTitle = formatCardTitle(product.name, { brand: product.brand, category, maxLength: 38 });
  const brand = normalizeBrandName(product.brand, title);
  const warranty = extractWarrantyLabel(product.name, product.description, category, condition);
  const rawDesc = normSpace(product.description);

  const parsedBullets = parseExistingBullets(String(product.description || ''));
  const extractedSpecs = extractHighlightsFromText(title, category, rawDesc);

  const highlights: ProductSpecItem[] = [];
  const seenVal = new Set<string>();
  for (const item of [...parsedBullets, ...extractedSpecs]) {
    const valKey = item.value.toLowerCase();
    if (seenVal.has(valKey)) continue;
    if (/^(?:thoughtfully designed|straightforward functional|balanced, easy-to-store|neatly finished to match)/i.test(item.value)) {
      continue;
    }
    seenVal.add(valKey);
    highlights.push(item);
    if (highlights.length >= 6) break;
  }

  while (highlights.length < 4) {
    const fallbacks: ProductSpecItem[] = [
      { label: 'Condition', value: `${condition} — verified before dispatch` },
      { label: 'Warranty', value: warranty },
      { label: 'Delivery', value: 'Fast Nairobi dispatch & nationwide Kenya courier' },
      { label: 'Payment', value: 'M-Pesa STK Push, Paybill, or Card supported' },
    ];
    const next = fallbacks.find((f) => !highlights.some((h) => h.label === f.label));
    if (!next) break;
    highlights.push(next);
  }

  let overview = '';
  const firstSentence = String(product.description || '')
    .split(/\r?\n+/)[0]
    ?.replace(/\*\*([^*]+)\*\*/g, '$1')
    .trim();

  if (
    firstSentence &&
    firstSentence.length > 35 &&
    !/^\s*[•*-]/.test(firstSentence) &&
    !/price in kenya/i.test(firstSentence) &&
    !/ by (?:Generic|Fashion|RENEWED|Smartraha life|Ladies Everything)\.?$/i.test(firstSentence) &&
    !/seller has not added|pending ai studio|imported supplier/i.test(firstSentence) &&
    firstSentence.toLowerCase() !== normSpace(product.name).toLowerCase()
  ) {
    overview = firstSentence;
  } else {
    const condPrefix = condition === 'Certified Refurbished' ? 'Professionally tested certified refurbished' : 'Genuine brand-new';
    overview = `${condPrefix} ${title} in ${category}, backed by ${warranty} and fast Kenya-wide delivery.`;
  }

  const stock = product.stockQuantity;
  const availability =
    stock === 0 ? 'Out of stock' : stock == null ? 'In stock & ready to dispatch' : `${stock} units in stock`;

  const specs: ProductSpecItem[] = [
    { label: 'Condition', value: condition },
    { label: 'Warranty', value: warranty },
    ...(brand ? [{ label: 'Brand', value: brand }] : []),
    { label: 'Category', value: category },
    { label: 'Availability', value: availability },
    {
      label: 'SKU',
      value: normSpace(product.sku) || String(product.id || 'KC-ITEM').slice(0, 8).toUpperCase(),
    },
  ];

  const inTheBox = buildInTheBoxList(title, category, rawDesc, condition, warranty);

  return {
    title,
    cardTitle,
    brand,
    condition,
    warranty,
    overview,
    highlights,
    inTheBox,
    specs,
    deliveryNote:
      'Same-day dispatch within Nairobi (CBD & estates) and 1–3 business days express courier nationwide across Kenya, or scheduled shop pickup.',
    paymentNote:
      'Pay securely via M-Pesa (STK Push / Paybill), Airtel Money, or Visa/Mastercard through Paystack with instant digital receipt.',
  };
}
