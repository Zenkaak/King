import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  ChevronRight,
  Heart,
  List,
  Package,
  Plus,
  Share2,
  ShieldCheck,
  Star,
  Store,
  Truck,
} from 'lucide-react';
import { fallbackProductImage, type LiveProduct } from './storefrontMedia';
import { StorefrontImage } from './StorefrontImage';
import { buildEnrichedProductDetails, formatCardTitle, formatKes } from './catalogPolish';

export { fallbackProductImage, type LiveProduct };

async function readJsonSafe(response: Response) {
  const raw = await response.text();
  let data: any = {};
  try {
    data = raw ? JSON.parse(raw) : {};
  } catch {
    data = {
      error: response.ok
        ? 'The server returned an unreadable response.'
        : `Server error (HTTP ${response.status}). Please retry and share the time if it continues.`,
    };
  }
  if (!response.ok && !data.error) data.error = `Request failed (HTTP ${response.status}).`;
  return data;
}

const SWATCH_COLOR_MAP: Record<string, string> = {
  black: '#18181b',
  charcoal: '#27272a',
  graphite: '#3f3f46',
  white: '#ffffff',
  ivory: '#fafaf9',
  cream: '#f5f0e6',
  beige: '#d6c6b0',
  sand: '#d4be9e',
  silver: '#cbd5e1',
  grey: '#94a3b8',
  gray: '#94a3b8',
  blue: '#2563eb',
  navy: '#1e3a5f',
  cobalt: '#1d4ed8',
  sky: '#38bdf8',
  teal: '#0d9488',
  green: '#15803d',
  emerald: '#059669',
  olive: '#4d7c0f',
  mint: '#6ee7b7',
  red: '#dc2626',
  crimson: '#b91c1c',
  burgundy: '#7f1d1d',
  maroon: '#881337',
  pink: '#ec4899',
  rose: '#f43f5e',
  purple: '#7c3aed',
  violet: '#6d28d9',
  orange: '#ea580c',
  amber: '#d97706',
  gold: '#ca8a04',
  champagne: '#e2c992',
  yellow: '#eab308',
  brown: '#78350f',
  cognac: '#9a4d1e',
  tan: '#b47b48',
};

function resolveSwatchColor(label: string): string | null {
  const trimmed = label.trim().toLowerCase();
  if (/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(trimmed)) return trimmed;
  if (SWATCH_COLOR_MAP[trimmed]) return SWATCH_COLOR_MAP[trimmed];
  for (const [key, hex] of Object.entries(SWATCH_COLOR_MAP)) {
    if (trimmed.includes(key)) return hex;
  }
  return null;
}

export function StorefrontProductDetail({
  product,
  products,
  slug,
  shopName,
  cart = {},
  cartQuantity,
  onBack,
  onAdd,
  onBuyNow,
  onQuickAdd,
  onOpen,
  saved,
  wishlistIds = [],
  onToggleSaved,
  onToggleWishlist,
  deliveryHomeFee,
  deliveryPickupFee,
  cashOnDeliveryEnabled = false,
  cashOnPickupEnabled = false,
}: {
  product: LiveProduct;
  products: LiveProduct[];
  slug: string;
  shopName: string;
  cart?: Record<string, number>;
  cartQuantity: number;
  onBack: () => void;
  onAdd: (quantity: number) => void;
  onBuyNow?: (quantity: number) => void;
  onQuickAdd?: (p: LiveProduct) => void;
  onOpen: (p: LiveProduct) => void;
  saved: boolean;
  wishlistIds?: string[];
  onToggleSaved: () => void;
  onToggleWishlist?: (productId: string) => void;
  deliveryHomeFee?: number;
  deliveryPickupFee?: number;
  cashOnDeliveryEnabled?: boolean;
  cashOnPickupEnabled?: boolean;
}) {
  const [imageIndex, setImageIndex] = useState(0);
  const [summary, setSummary] = useState({ average: 0, count: 0 });
  const [reviews, setReviews] = useState<Array<{ id: string; rating: number; body: string; customerName: string; createdAt: string }>>([]);
  const [reviewFormOpen, setReviewFormOpen] = useState(false);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewBody, setReviewBody] = useState('');
  const [reviewSubmitting, setReviewSubmitting] = useState(false);
  const [reviewStatus, setReviewStatus] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);
  const [addedFeedback, setAddedFeedback] = useState(false);
  const [shareFeedback, setShareFeedback] = useState(false);
  const [quantity, setQuantity] = useState(1);
  const [selectedVariants, setSelectedVariants] = useState<Record<string, string>>({});
  const [detailsOpen, setDetailsOpen] = useState(false);

  const variantGroups = Array.isArray(product.variants)
    ? product.variants.filter((g) => g && g.name && Array.isArray(g.options) && g.options.length > 0)
    : [];

  useEffect(() => {
    const initial: Record<string, string> = {};
    for (const g of variantGroups) {
      if (g.options[0]?.label) initial[g.name] = g.options[0].label;
    }
    setSelectedVariants(initial);
  }, [product.id]);

  let activePrice = product.price;
  let activeSku = product.sku || '';
  let variantStockLimit: number | null = null;
  for (const g of variantGroups) {
    const chosen = g.options.find((o) => o.label === selectedVariants[g.name]) || g.options[0];
    if (chosen) {
      if (typeof chosen.price === 'number' && Number.isFinite(chosen.price)) activePrice = chosen.price;
      if (chosen.sku) activeSku = chosen.sku;
      if (typeof chosen.stock === 'number' && Number.isInteger(chosen.stock)) {
        variantStockLimit = variantStockLimit === null ? chosen.stock : Math.min(variantStockLimit, chosen.stock);
      }
    }
  }
  const effectiveStock = variantStockLimit !== null ? variantStockLimit : product.stockQuantity;
  const maxAdd = Math.max(0, Math.min(99, effectiveStock ?? 99) - cartQuantity);

  useEffect(() => {
    setQuantity(1);
    setAddedFeedback(false);
    setShareFeedback(false);
  }, [product.id]);

  useEffect(() => {
    setQuantity((q) => Math.max(1, Math.min(q, Math.max(1, maxAdd))));
  }, [maxAdd]);

  const enriched = buildEnrichedProductDetails({
    ...product,
    sku: activeSku || product.sku,
    stockQuantity: effectiveStock,
  });
  const images = (product.images?.length ? product.images : [product.imageUrl || '']).filter(Boolean);
  const related = products.filter((p) => p.id !== product.id && p.category === product.category).slice(0, 4);
  const relatedTrackRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let live = true;
    setImageIndex(0);
    setReviewStatus(null);
    setReviewFormOpen(false);
    fetch(
      '/api/buyer?action=product-reviews&slug=' +
        encodeURIComponent(slug) +
        '&productId=' +
        encodeURIComponent(product.id),
      { cache: 'no-store' },
    )
      .then(async (r) => {
        const d = await readJsonSafe(r);
        if (!r.ok) throw Error(d.error);
        if (live) {
          setSummary(d.summary || { average: 0, count: 0 });
          setReviews(Array.isArray(d.reviews) ? d.reviews : []);
        }
      })
      .catch(() => {});

    return () => {
      live = false;
    };
  }, [slug, product.id]);

  async function handleReviewSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!reviewBody.trim() || reviewSubmitting) return;
    setReviewSubmitting(true);
    setReviewStatus(null);
    try {
      const response = await fetch('/api/buyer?action=product-reviews', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          slug,
          productId: product.id,
          rating: reviewRating,
          body: reviewBody.trim(),
        }),
      });
      const data = await readJsonSafe(response);
      if (!response.ok) {
        throw new Error(data.error || 'Only verified buyers with a completed order can review this product.');
      }
      setSummary(data.summary || { average: reviewRating, count: reviews.length + 1 });
      setReviews(Array.isArray(data.reviews) ? data.reviews : reviews);
      setReviewBody('');
      setReviewFormOpen(false);
      setReviewStatus({ kind: 'success', text: 'Thank you — your verified customer review is live.' });
    } catch (err: any) {
      setReviewStatus({
        kind: 'error',
        text: err?.message || 'Sign in with a verified order to submit a review.',
      });
    } finally {
      setReviewSubmitting(false);
    }
  }

  function handleAddToCart() {
    onAdd(quantity);
    setAddedFeedback(true);
    window.setTimeout(() => setAddedFeedback(false), 1800);
  }

  function handleBuyNow() {
    if (onBuyNow) {
      onBuyNow(quantity);
      return;
    }
    onAdd(quantity);
    setAddedFeedback(true);
  }

  async function handleShare() {
    const shareUrl = window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({ title: enriched.title, url: shareUrl });
        return;
      }
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
        setShareFeedback(true);
        window.setTimeout(() => setShareFeedback(false), 1800);
      }
    } catch {
      /* User dismissed native share sheet */
    }
  }

  const Stars = ({ value }: { value: number }) => (
    <span className="sf-stars" aria-label={`${value.toFixed(1)} out of 5 stars`}>
      {'★'.repeat(Math.round(value))}
      {'☆'.repeat(5 - Math.round(value))}
    </span>
  );

  const ratingScore = Number(summary.average || product.catalogRating || 5);
  const ratingCount = summary.count > 0 ? summary.count : Number((product as any).catalogRatingCount || 0);
  const quickSpecs = enriched.specs.slice(0, 4);

  return (
    <section className="sf-pdp">
      <div className="sf-container">
        <nav className="sf-breadcrumb" aria-label="Breadcrumb">
          <button type="button" onClick={onBack}>
            <ArrowLeft size={15} /> Back to shop
          </button>
          <span aria-hidden="true">/</span>
          <span>{product.category || 'Products'}</span>
        </nav>

        <div className="sf-pdp-layout">
          {/* Left Sticky Gallery */}
          <div className="sf-pdp-gallery">
            <div
              className="sf-pdp-stage"
              onTouchStart={(e) => {
                (e.currentTarget as any).dataset.touchX = String(e.touches[0].clientX);
              }}
              onTouchEnd={(e) => {
                const start = Number((e.currentTarget as any).dataset.touchX || 0);
                const delta = e.changedTouches[0].clientX - start;
                if (Math.abs(delta) > 45 && images.length > 1) {
                  setImageIndex((i) => (i + (delta < 0 ? 1 : images.length - 1)) % images.length);
                }
              }}
            >
              <StorefrontImage
                src={images[imageIndex]}
                alt={product.name}
                preferredWidth={540}
                responsiveWidths={[360, 540, 720, 960]}
                sizes="(max-width: 767px) 84vw, 440px"
                eager
              />
              <button
                type="button"
                className="sf-pdp-stage-action sf-pdp-stage-share"
                aria-label={shareFeedback ? 'Product link copied' : 'Share product'}
                onClick={() => void handleShare()}
                title={shareFeedback ? 'Link copied' : 'Share'}
              >
                {shareFeedback ? <Check size={17} /> : <Share2 size={17} />}
              </button>
              <button
                type="button"
                className={'sf-pdp-stage-action sf-pdp-stage-fav' + (saved ? ' active' : '')}
                aria-label={saved ? 'Remove from wishlist' : 'Save to wishlist'}
                aria-pressed={saved}
                onClick={onToggleSaved}
              >
                <Heart size={18} fill={saved ? 'currentColor' : 'none'} />
              </button>
              {images.length > 1 && (
                <>
                  <button
                    type="button"
                    className="sf-pdp-arrow prev"
                    aria-label="Previous product image"
                    onClick={() => setImageIndex((i) => (i + images.length - 1) % images.length)}
                  >
                    ‹
                  </button>
                  <button
                    type="button"
                    className="sf-pdp-arrow next"
                    aria-label="Next product image"
                    onClick={() => setImageIndex((i) => (i + 1) % images.length)}
                  >
                    ›
                  </button>
                  <span className="sf-pdp-counter">
                    {imageIndex + 1} / {images.length}
                  </span>
                </>
              )}
            </div>

            {images.length > 1 && (
              <div className="sf-pdp-thumbs">
                {images.map((src, i) => (
                  <button
                    type="button"
                    key={src + i}
                    className={imageIndex === i ? 'active' : ''}
                    aria-label={`View image ${i + 1}`}
                    onClick={() => setImageIndex(i)}
                  >
                    <StorefrontImage
                      src={src}
                      alt={`${product.name} view ${i + 1}`}
                      fallbackLabel={product.name}
                      preferredWidth={180}
                      responsiveWidths={[120, 180, 240]}
                      sizes="90px"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Right Contiguous Purchase Module */}
          <div className="sf-pdp-summary">
            <header className="sf-pdp-header">
              <h1>{enriched.title}</h1>
              <p className="sf-pdp-subtitle">
                {[product.category || 'Product', enriched.condition, enriched.warranty].filter(Boolean).join(' · ')}
              </p>
              <div className="sf-pdp-price-row">
                <strong className="sf-pdp-price sf-num">{formatKes(activePrice)}</strong>
                <span className={`sf-pdp-stock-text ${effectiveStock === 0 ? 'out' : ''}`}>
                  {effectiveStock === 0
                    ? 'Out of stock'
                    : effectiveStock === null
                    ? 'In stock'
                    : `${effectiveStock} in stock`}
                </span>
              </div>
              <a href="#customer-reviews" className="sf-pdp-submeta sf-pdp-rating-link">
                <Stars value={ratingScore} />
                <strong className="sf-num">{ratingScore.toFixed(1)}</strong>
                <span>{ratingCount > 0 ? `(${ratingCount.toLocaleString()})` : 'Verified catalogue'}</span>
              </a>
            </header>

            <section className="sf-pdp-purchase-box">
              {variantGroups.length > 0 && (
                <div className="sf-variants-wrap">
                  {variantGroups.map((group) => {
                    const isColorGroup = /colou?r|finish|shade/i.test(group.name);
                    return (
                      <div className="sf-variant-group" key={group.name}>
                        <span className="sf-variant-label">
                          {group.name}: <strong>{selectedVariants[group.name] || group.options[0]?.label}</strong>
                        </span>
                        <div className="sf-variant-options" role="radiogroup" aria-label={group.name}>
                          {group.options.map((opt) => {
                            const isSelected = (selectedVariants[group.name] || group.options[0]?.label) === opt.label;
                            const optOut = typeof opt.stock === 'number' && opt.stock === 0;
                            const swatchHex = isColorGroup ? resolveSwatchColor(opt.label) : null;
                            if (swatchHex) {
                              return (
                                <button
                                  key={opt.label}
                                  type="button"
                                  role="radio"
                                  aria-checked={isSelected}
                                  aria-label={opt.label}
                                  title={opt.label}
                                  className={`sf-variant-swatch${isSelected ? ' is-selected' : ''}${optOut ? ' is-out' : ''}`}
                                  style={{ backgroundColor: swatchHex }}
                                  onClick={() =>
                                    setSelectedVariants((prev) => ({ ...prev, [group.name]: opt.label }))
                                  }
                                />
                              );
                            }
                            return (
                              <button
                                key={opt.label}
                                type="button"
                                role="radio"
                                aria-checked={isSelected}
                                className={`sf-variant-btn${isSelected ? ' is-selected' : ''}${optOut ? ' is-out' : ''}`}
                                onClick={() =>
                                  setSelectedVariants((prev) => ({ ...prev, [group.name]: opt.label }))
                                }
                              >
                                <span>{opt.label}</span>
                                {typeof opt.price === 'number' && opt.price !== product.price && (
                                  <small>{formatKes(opt.price)}</small>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="sf-qty-row">
                <div className="sf-qty-label">
                  Quantity
                  <small>{maxAdd === 0 ? 'No more units available' : `${maxAdd} available to add`}</small>
                </div>
                <div className="sf-stepper">
                  <button
                    type="button"
                    aria-label="Decrease quantity"
                    disabled={quantity <= 1 || maxAdd === 0}
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  >
                    −
                  </button>
                  <output aria-live="polite">{quantity}</output>
                  <button
                    type="button"
                    aria-label="Increase quantity"
                    disabled={quantity >= maxAdd}
                    onClick={() => setQuantity((q) => Math.min(maxAdd, q + 1))}
                  >
                    +
                  </button>
                </div>
              </div>

              <div className="sf-pdp-cta-stack">
                <button
                  type="button"
                  className="sf-btn sf-btn-secondary sf-pdp-buy-now"
                  disabled={maxAdd === 0}
                  onClick={handleBuyNow}
                >
                  Buy Now
                </button>
                <button
                  type="button"
                  className="sf-btn sf-btn-accent sf-pdp-add-btn"
                  disabled={maxAdd === 0}
                  onClick={handleAddToCart}
                >
                  {maxAdd === 0 ? 'Out of stock' : addedFeedback ? 'Added to cart' : 'Add to Cart'}
                </button>
              </div>

              {(() => {
                const hasHomeFee = typeof deliveryHomeFee === 'number' && Number.isFinite(deliveryHomeFee);
                const hasPickupFee = typeof deliveryPickupFee === 'number' && Number.isFinite(deliveryPickupFee);
                const deliveryParts: string[] = [];
                if (hasHomeFee) {
                  deliveryParts.push(
                    deliveryHomeFee <= 0
                      ? 'Free doorstep delivery'
                      : `Doorstep delivery KES ${Math.round(deliveryHomeFee).toLocaleString('en-KE')}`
                  );
                }
                if (hasPickupFee) {
                  deliveryParts.push(
                    deliveryPickupFee <= 0
                      ? 'Free shop pickup'
                      : `Pickup KES ${Math.round(deliveryPickupFee).toLocaleString('en-KE')}`
                  );
                }
                const deliverySummary = deliveryParts.length
                  ? deliveryParts.join(' · ')
                  : 'Nationwide Kenya delivery & shop pickup';

                const paymentParts = ['M-PESA', 'Card'];
                if (cashOnDeliveryEnabled) paymentParts.push('Pay on delivery');
                else if (cashOnPickupEnabled) paymentParts.push('Pay on pickup');

                return (
                  <div className="sf-pdp-trust-strip" aria-label="Delivery and payment options">
                    <div className="sf-pdp-trust-item">
                      <Truck size={15} aria-hidden="true" />
                      <span>{deliverySummary}</span>
                    </div>
                    <div className="sf-pdp-trust-item">
                      <ShieldCheck size={15} aria-hidden="true" />
                      <span>{paymentParts.join(' · ')}</span>
                    </div>
                  </div>
                );
              })()}
            </section>

            {quickSpecs.length > 0 && (
              <section className="sf-pdp-block sf-pdp-quick-specs-section" aria-label="Key specifications">
                <h2>Specifications</h2>
                <div className="sf-pdp-quick-specs">
                  {quickSpecs.map((spec) => (
                    <div key={spec.label} className="sf-pdp-quick-spec">
                      <strong className={spec.label === 'SKU' ? 'sf-mono' : undefined}>{spec.value}</strong>
                      <span>{spec.label}</span>
                    </div>
                  ))}
                </div>
              </section>
            )}

            <div className="sf-pdp-chevron-list">
              <a href="#pdp-delivery-section" className="sf-pdp-chevron-row">
                <Truck size={18} aria-hidden="true" />
                <div>
                  <strong>Nationwide Kenya Delivery</strong>
                  <small>M-Pesa, Paystack card &amp; pay on delivery options</small>
                </div>
                <ChevronRight size={18} aria-hidden="true" />
              </a>
              <button
                type="button"
                className="sf-pdp-chevron-row"
                aria-expanded={detailsOpen}
                onClick={() => setDetailsOpen(true)}
              >
                <List size={18} aria-hidden="true" />
                <div>
                  <strong>Details, Specs &amp; Care</strong>
                  <small>Read full description and box contents</small>
                </div>
                <ChevronRight size={18} aria-hidden="true" />
              </button>
            </div>

            <section className="sf-pdp-block">
              <h2>Key Highlights</h2>
              <ul className="sf-pdp-highlights">
                {enriched.highlights.map((item, idx) => (
                  <li key={`${item.label}-${idx}`}>
                    <CheckCircle2 size={15} className="sf-pdp-highlight-icon" aria-hidden="true" />
                    <span>
                      {item.label !== 'Highlight' && !item.value.toLowerCase().startsWith(item.label.toLowerCase()) ? (
                        <>
                          <strong>{item.label}:</strong> {item.value}
                        </>
                      ) : (
                        item.value
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            </section>

            {detailsOpen && (
              <div
                role="dialog"
                aria-modal="true"
                aria-label="Product Details"
                style={{ position: 'fixed', inset: 0, zIndex: 1000, overflowY: 'auto', background: '#fff', color: '#282d32', fontFamily: 'inherit' }}
              >
                <header style={{ position: 'sticky', top: 0, zIndex: 1, display: 'flex', alignItems: 'center', gap: 14, minHeight: 58, padding: '0 16px', borderBottom: '1px solid #eceff1', background: '#fff', boxShadow: '0 2px 7px #0000000d' }}>
                  <button type="button" onClick={() => setDetailsOpen(false)} aria-label="Back to product" style={{ display: 'inline-flex', alignItems: 'center', padding: 0, border: 0, background: 'transparent', color: '#282d32', cursor: 'pointer' }}>
                    <ArrowLeft size={23} />
                  </button>
                  <strong style={{ fontSize: 18, fontWeight: 600 }}>Product Details</strong>
                </header>
                <article style={{ padding: '18px 15px 30px', fontSize: 14, lineHeight: 1.48, color: '#33383d', maxWidth: 780, margin: '0 auto' }}>
                  <h2 style={{ margin: '0 0 10px', fontSize: 17, fontWeight: 700 }}>{enriched.title}</h2>
                  <p style={{ margin: '0 0 16px', color: '#475569' }}>{enriched.overview}</p>
                  <h3 style={{ margin: '14px 0 8px', fontSize: 14, fontWeight: 700 }}>Key Highlights</h3>
                  <ul style={{ margin: '0 0 16px', paddingLeft: 18, display: 'grid', gap: 4 }}>
                    {enriched.highlights.map((item, idx) => (
                      <li key={idx}>
                        <strong>{item.label}:</strong> {item.value}
                      </li>
                    ))}
                  </ul>
                  {product.description && !/ by (?:Generic|Fashion|RENEWED|Smartraha life|Ladies Everything)\.?$/i.test(product.description.trim()) && (
                    <>
                      <h3 style={{ margin: '15px 0 6px', fontSize: 14, fontWeight: 700 }}>Detailed Notes</h3>
                      {product.description
                        .split(/\r?\n/)
                        .map((line) => line.trim())
                        .filter(Boolean)
                        .map((line, index) => {
                          const clean = line.replace(/^\s*(?:(?:\d+[.)])\s*|[•*\-]|∨|◦|o|°|○)\s*/, '');
                          const isBullet = /^\s*(?:(?:\d+[.)])\s*|[•*\-]|◦|o|°|○)\s*/.test(line);
                          const isHeading = /^(specifications|key features|features|what.?s in the box|package contents)\s*:?$/i.test(clean);
                          const parts = clean.split(/(\*\*[^*]+\*\*)/g);
                          const formatted = parts.map((part, partIndex) => part.startsWith('**') && part.endsWith('**')
                            ? <strong key={partIndex}>{part.slice(2, -2)}</strong>
                            : part);
                          if (isHeading) return <h4 key={index} style={{ margin: '15px 0 5px', fontSize: 14, fontWeight: 600 }}>{clean.replace(/:$/, '')}</h4>;
                          if (isBullet) { const nested = /^\s*(?:◦|o|°|○)\s*/.test(line); return <div key={index} style={{ display: 'flex', gap: 7, margin: '1px 0', paddingLeft: nested ? 27 : 7 }}><span>{nested ? '◦' : '•'}</span><span>{formatted}</span></div>; }
                          return <p key={index} style={{ margin: '0 0 12px' }}>{formatted}</p>;
                        })}
                    </>
                  )}
                  <h3 style={{ margin: '16px 0 8px', fontSize: 14, fontWeight: 700 }}>What&apos;s in the Box</h3>
                  <ul style={{ margin: '0 0 16px', paddingLeft: 18, display: 'grid', gap: 4 }}>
                    {enriched.inTheBox.map((entry, idx) => (
                      <li key={idx}>{entry}</li>
                    ))}
                  </ul>
                  {images.length > 0 && (
                    <div style={{ display: 'grid', gap: 12, marginTop: 18 }}>
                      {images.map((src, index) => (
                        <StorefrontImage key={src + index} src={src} alt={`${enriched.title} detail ${index + 1}`} preferredWidth={900} responsiveWidths={[400, 640, 900, 1200]} sizes="100vw" />
                      ))}
                    </div>
                  )}
                </article>
              </div>
            )}

            <section className="sf-pdp-block">
              <h2>Full Specifications</h2>
              <div className="sf-specs-grid">
                {enriched.specs.map((spec) => (
                  <div key={spec.label}>
                    <span>{spec.label}</span>
                    <strong className={spec.label === 'SKU' ? 'sf-mono' : undefined}>{spec.value}</strong>
                  </div>
                ))}
              </div>
            </section>

            <section className="sf-pdp-block">
              <h2>What&apos;s in the Box</h2>
              <ul className="sf-pdp-box-list">
                {enriched.inTheBox.map((entry, idx) => (
                  <li key={idx}>
                    <Package size={15} aria-hidden="true" />
                    <span>{entry}</span>
                  </li>
                ))}
              </ul>
            </section>

            <section className="sf-pdp-block" id="pdp-delivery-section">
              <h2>Kenya Delivery &amp; M-Pesa Payment</h2>
              <div className="sf-pdp-delivery-grid">
                <div className="sf-pdp-delivery-item">
                  <Truck size={16} aria-hidden="true" />
                  <div>
                    <strong>Nationwide Kenya Fulfilment</strong>
                    <p>{enriched.deliveryNote}</p>
                  </div>
                </div>
                <div className="sf-pdp-delivery-item">
                  <ShieldCheck size={16} aria-hidden="true" />
                  <div>
                    <strong>M-Pesa &amp; Card Protected Checkout</strong>
                    <p>{enriched.paymentNote}</p>
                  </div>
                </div>
              </div>
            </section>

            <section className="sf-pdp-block" id="customer-reviews">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 10 }}>
                <div>
                  <h2 style={{ margin: 0 }}>Customer Reviews</h2>
                  <p style={{ margin: '4px 0 0', fontSize: 13, color: '#64748b' }}>
                    {summary.count > 0
                      ? `${summary.average.toFixed(1)} out of 5 · ${summary.count} verified buyer ${summary.count === 1 ? 'review' : 'reviews'}`
                      : product.catalogRating
                        ? `${Number(product.catalogRating).toFixed(1)} out of 5 catalogue rating`
                        : 'Verified buyers can share product feedback after delivery.'}
                  </p>
                </div>
                <button
                  type="button"
                  className="sf-btn sf-btn-secondary"
                  style={{ padding: '7px 12px', fontSize: 13 }}
                  onClick={() => setReviewFormOpen((v) => !v)}
                >
                  {reviewFormOpen ? 'Cancel' : 'Write a review'}
                </button>
              </div>

              {reviewStatus && (
                <div
                  className={`sf-alert ${reviewStatus.kind === 'success' ? 'success' : 'error'}`}
                  role="status"
                  style={{ marginBottom: 12 }}
                >
                  {reviewStatus.text}
                </div>
              )}

              {reviewFormOpen && (
                <form
                  onSubmit={handleReviewSubmit}
                  style={{
                    display: 'grid',
                    gap: 10,
                    padding: 12,
                    marginBottom: 12,
                    border: '1px solid #e2e8f0',
                    borderRadius: 10,
                    background: '#f8fafc',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ fontSize: 13, fontWeight: 600 }}>Your rating:</span>
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        aria-label={`${star} star${star === 1 ? '' : 's'}`}
                        onClick={() => setReviewRating(star)}
                        style={{
                          border: 0,
                          background: 'transparent',
                          cursor: 'pointer',
                          fontSize: 18,
                          color: star <= reviewRating ? '#f59e0b' : '#cbd5e1',
                          padding: 2,
                        }}
                      >
                        ★
                      </button>
                    ))}
                  </div>
                  <textarea
                    value={reviewBody}
                    onChange={(e) => setReviewBody(e.target.value)}
                    rows={3}
                    maxLength={800}
                    required
                    placeholder="Share how the product arrived, quality, fit or performance…"
                    style={{
                      width: '100%',
                      padding: 10,
                      borderRadius: 8,
                      border: '1px solid #cbd5e1',
                      font: 'inherit',
                      fontSize: 14,
                    }}
                  />
                  <button
                    type="submit"
                    className="sf-btn sf-btn-primary"
                    disabled={reviewSubmitting || !reviewBody.trim()}
                    style={{ justifySelf: 'start', padding: '8px 14px', fontSize: 13 }}
                  >
                    {reviewSubmitting ? 'Submitting…' : 'Post review'}
                  </button>
                </form>
              )}

              {reviews.length > 0 ? (
                <div style={{ display: 'grid', gap: 10 }}>
                  {reviews.map((rev) => (
                    <article
                      key={rev.id}
                      style={{
                        padding: '10px 12px',
                        border: '1px solid #eceff1',
                        borderRadius: 10,
                        background: '#ffffff',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 4 }}>
                        <Stars value={Number(rev.rating || 5)} />
                        <small style={{ color: '#64748b', fontSize: 12 }}>
                          {rev.createdAt ? new Date(rev.createdAt).toLocaleDateString('en-KE') : ''}
                        </small>
                      </div>
                      <p style={{ margin: '0 0 4px', fontSize: 14, color: '#1e293b', lineHeight: 1.45 }}>{rev.body}</p>
                      <small style={{ color: '#475569', fontWeight: 500 }}>
                        {rev.customerName || 'Verified buyer'} · Verified purchase
                      </small>
                    </article>
                  ))}
                </div>
              ) : (
                <p style={{ margin: 0, fontSize: 13, color: '#64748b' }}>
                  No verified customer reviews yet for this item.
                </p>
              )}
            </section>

            <div className="sf-pdp-seller-row">
              <span className="sf-assurance-icon">
                <Store size={19} />
              </span>
              <div>
                <strong>{shopName || 'This shop'}</strong>
                <small>Verified storefront · Contact {shopName || 'the shop'} for product questions</small>
              </div>
            </div>
          </div>
        </div>

        <section className="sf-pdp-safety">
          <h2>
            <ShieldCheck size={18} /> Shop safely
          </h2>
          <ul>
            <li>Check the product details and total cost before ordering.</li>
            <li>Keep order and payment records in your account.</li>
            <li>Never share your M-PESA PIN or one-time password.</li>
          </ul>
        </section>

        {related.length > 0 && (
          <section className="sf-section">
            <div className="sf-section-head">
              <div>
                <span className="sf-kicker">You may also like</span>
                <h2>Related products</h2>
                <p>More from this category in {shopName || 'this shop'}.</p>
              </div>
            </div>
            <div className="sf-product-grid" ref={relatedTrackRef}>
              {related.map((p) => {
                const qtyInCart = cart[p.id] || 0;
                const outOfStock = p.stockQuantity === 0 || (p.stockQuantity !== null && qtyInCart >= p.stockQuantity);
                const lowStock = p.stockQuantity !== null && p.stockQuantity > 0 && p.stockQuantity <= 5;
                const relSaved = wishlistIds.includes(p.id);
                const relRating = Number((p.ratingCount ?? 0) > 0 ? p.ratingAverage : (p as any).catalogRating || 5).toFixed(1);
                const relCount = Number((p.ratingCount ?? 0) > 0 ? p.ratingCount : (p as any).catalogRatingCount || 0);
                return (
                  <article className="sf-card" key={p.id}>
                    <div className="sf-card-media-wrap">
                      <button
                        type="button"
                        className="sf-card-media sf-card-thumb-btn"
                        onClick={() => onOpen(p)}
                        aria-label={`View ${p.name}`}
                      >
                        <StorefrontImage
                          src={p.images?.[0] || p.imageUrl}
                          alt={p.name}
                          preferredWidth={360}
                          responsiveWidths={[240, 360, 540, 720]}
                          sizes="(max-width: 767px) 47vw, (max-width: 1024px) 31vw, 260px"
                        />
                      </button>
                      {(p.stockQuantity === 0 || lowStock) && (
                        <span className={'sf-card-tag' + (p.stockQuantity === 0 ? ' is-out' : ' is-low')}>
                          {p.stockQuantity === 0 ? 'Out of stock' : `Only ${p.stockQuantity} left`}
                        </span>
                      )}
                      {onToggleWishlist && (
                        <button
                          type="button"
                          className={'sf-card-fav' + (relSaved ? ' active' : '')}
                          aria-label={relSaved ? `Remove ${p.name} from wishlist` : `Save ${p.name} to wishlist`}
                          aria-pressed={relSaved}
                          onClick={() => onToggleWishlist(p.id)}
                        >
                          <Heart size={15} fill={relSaved ? 'currentColor' : 'none'} />
                        </button>
                      )}
                      <button
                        type="button"
                        className={'sf-collection-add-btn sf-card-media-add' + (qtyInCart > 0 ? ' in-cart' : '')}
                        disabled={outOfStock}
                        aria-label={
                          outOfStock
                            ? `${p.name} is out of stock`
                            : qtyInCart > 0
                            ? `Add another ${p.name} (${qtyInCart} in cart)`
                            : `Add ${p.name} to cart`
                        }
                        onClick={() => (onQuickAdd ? onQuickAdd(p) : onOpen(p))}
                      >
                        <Plus size={17} strokeWidth={2.5} />
                        {qtyInCart > 0 && <span className="sf-collection-add-count sf-num">{qtyInCart}</span>}
                      </button>
                    </div>
                    <button
                      type="button"
                      className="sf-card-open sf-card-body-btn"
                      onClick={() => onOpen(p)}
                    >
                      <div className="sf-card-body">
                        <span className="sf-card-title">{formatCardTitle(p.name, { brand: p.brand, category: p.category, maxLength: 38 })}</span>
                        <div className="sf-card-price-row">
                          <strong className="sf-card-price sf-num">{formatKes(p.price)}</strong>
                        </div>
                        <div className="sf-card-meta-inline">
                          <span className="sf-card-rating">
                            <Star size={11} fill="currentColor" />
                            <strong>{relRating}</strong>
                            {relCount > 0 ? (
                              <span>({relCount.toLocaleString()})</span>
                            ) : p.category ? (
                              <span>· {p.category}</span>
                            ) : null}
                          </span>
                        </div>
                      </div>
                    </button>
                  </article>
                );
              })}
            </div>
          </section>
        )}
      </div>

      {/* Pinned Mobile Action Bar (Buy Now + Add to Cart) */}
      <div className="sf-pdp-sticky-bar" role="region" aria-label="Purchase actions">
        <button
          type="button"
          className="sf-btn sf-btn-secondary sf-pdp-buy-now"
          disabled={maxAdd === 0}
          onClick={handleBuyNow}
        >
          Buy Now
        </button>
        <button
          type="button"
          className="sf-btn sf-btn-accent sf-pdp-add-btn"
          disabled={maxAdd === 0}
          onClick={handleAddToCart}
        >
          {maxAdd === 0 ? 'Out of stock' : addedFeedback ? 'Added to cart' : 'Add to Cart'}
        </button>
      </div>
    </section>
  );
}
