import { memo, useEffect, useRef, useState } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight, ShoppingBag } from 'lucide-react';
import { type LiveProduct } from './storefrontMedia';
import { StorefrontImage } from './StorefrontImage';
import { buildEnrichedProductDetails } from './catalogPolish';

type StorefrontHeroCarouselProps = {
  slides: LiveProduct[];
  shopName?: string;
  shopDescription?: string;
  active?: boolean;
  onOpenProduct: (product: LiveProduct) => void;
  onShopCollection: () => void;
};

export const StorefrontHeroCarousel = memo(function StorefrontHeroCarousel({
  slides,
  shopName,
  shopDescription,
  active = true,
  onOpenProduct,
  onShopCollection,
}: StorefrontHeroCarouselProps) {
  const [heroIndex, setHeroIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const trackRef = useRef<HTMLDivElement | null>(null);

  const count = slides.length;
  const activeIndex = count ? heroIndex % count : 0;

  const programmaticTargetRef = useRef<number | null>(null);
  const programmaticTimerRef = useRef<number>(0);

  useEffect(() => {
    return () => {
      if (programmaticTimerRef.current) window.clearTimeout(programmaticTimerRef.current);
    };
  }, []);

  const scrollToSlide = (index: number) => {
    const track = trackRef.current;
    if (!track || count === 0) return;
    const targetIndex = (index + count) % count;
    const slideEl = track.children[targetIndex] as HTMLElement | undefined;
    const targetLeft = slideEl ? slideEl.offsetLeft : targetIndex * track.clientWidth;
    programmaticTargetRef.current = targetIndex;
    if (programmaticTimerRef.current) window.clearTimeout(programmaticTimerRef.current);
    programmaticTimerRef.current = window.setTimeout(() => {
      programmaticTargetRef.current = null;
    }, 650);
    setHeroIndex(targetIndex);
    track.scrollTo({ left: targetLeft, behavior: 'smooth' });
  };

  useEffect(() => {
    if (count < 2 || !active || paused) return;
    const timer = window.setInterval(() => {
      scrollToSlide((heroIndex + 1) % count);
    }, 6000);
    return () => window.clearInterval(timer);
  }, [count, active, paused, heroIndex]);

  const handleScroll = () => {
    const track = trackRef.current;
    if (!track || count === 0) return;
    const width = track.clientWidth || 1;
    const newIndex = Math.round(track.scrollLeft / width);
    if (programmaticTargetRef.current !== null) {
      if (newIndex === programmaticTargetRef.current && Math.abs(track.scrollLeft - newIndex * width) < 4) {
        programmaticTargetRef.current = null;
      }
      return;
    }
    if (newIndex >= 0 && newIndex < count && newIndex !== heroIndex) {
      setHeroIndex(newIndex);
    }
  };

  return (
    <section className="sf-hero-wrap" aria-label="Featured showcase">
      <div
        className={'sf-hero' + (count > 1 ? ' has-controls' : '') + (paused ? ' is-paused' : '')}
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        onFocusCapture={() => setPaused(true)}
        onBlurCapture={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node)) setPaused(false);
        }}
      >
        <div
          className="sf-hero-track"
          ref={trackRef}
          onScroll={handleScroll}
          style={{
            display: 'flex',
            overflowX: 'auto',
            scrollSnapType: 'x mandatory',
            scrollBehavior: 'smooth',
            scrollbarWidth: 'none',
            msOverflowStyle: 'none',
          }}
        >
          {count ? (
            slides.map((slideProduct, index) => {
              const isCurrent = index === activeIndex;
              const enriched = buildEnrichedProductDetails(slideProduct);
              return (
                <div
                  className={'sf-hero-slide' + (isCurrent ? ' is-active' : '')}
                  key={slideProduct.id}
                  style={{ scrollSnapAlign: 'start', scrollSnapStop: 'always', flex: '0 0 100%', width: '100%' }}
                  aria-hidden={!isCurrent}
                >
                  <div className="sf-hero-copy">
                    <div className="sf-hero-meta">
                      <span className="sf-hero-cat">
                        {slideProduct.category || shopName || 'Featured Collection'}
                      </span>
                      {count > 1 && (
                        <span className="sf-hero-index">
                          · {String(index + 1).padStart(2, '0')} / {String(count).padStart(2, '0')}
                        </span>
                      )}
                    </div>
                    {isCurrent ? <h1>{enriched.title}</h1> : <h2>{enriched.title}</h2>}
                    <p className="sf-hero-desc">
                      {enriched.overview ||
                        shopDescription ||
                        'Explore quality products with transparent pricing and direct seller coordination.'}
                    </p>
                    <div className="sf-hero-price-row">
                      <strong className="sf-hero-price">
                        KES {Number(slideProduct.price || 0).toLocaleString('en-KE')}
                      </strong>
                      <span className="sf-hero-trust">M-PESA &amp; Card · Kenya delivery</span>
                    </div>
                    <div className="sf-hero-actions">
                      <button
                        type="button"
                        className="sf-btn sf-btn-accent"
                        tabIndex={isCurrent ? 0 : -1}
                        onClick={() => onOpenProduct(slideProduct)}
                      >
                        Shop deal <ArrowRight size={14} />
                      </button>
                      <button
                        type="button"
                        className="sf-btn sf-btn-secondary sf-hero-secondary-cta"
                        tabIndex={isCurrent ? 0 : -1}
                        onClick={onShopCollection}
                      >
                        Browse catalogue
                      </button>
                    </div>
                  </div>
                  <div className="sf-hero-media-col">
                    <button
                      type="button"
                      className="sf-hero-media"
                      tabIndex={isCurrent ? 0 : -1}
                      onClick={() => onOpenProduct(slideProduct)}
                      aria-label={`View ${slideProduct.name}`}
                    >
                      {(slideProduct.images?.[0] || slideProduct.imageUrl) && (
                        <img
                          className="sf-hero-media-bg"
                          src={slideProduct.images?.[0] || slideProduct.imageUrl}
                          alt=""
                          aria-hidden="true"
                          loading={index === 0 || isCurrent ? 'eager' : 'lazy'}
                        />
                      )}
                      <StorefrontImage
                        className="sf-hero-media-fg"
                        src={slideProduct.images?.[0] || slideProduct.imageUrl}
                        alt={slideProduct.name}
                        preferredWidth={540}
                        responsiveWidths={[360, 540, 720]}
                        sizes="(max-width: 760px) 48vw, 360px"
                        eager={index === 0 || isCurrent}
                      />
                    </button>
                  </div>
                </div>
              );
            })
          ) : (
            <div className="sf-hero-slide is-active" style={{ scrollSnapAlign: 'start', flex: '0 0 100%', width: '100%' }}>
              <div className="sf-hero-copy">
                <div className="sf-hero-meta">
                  <span className="sf-hero-cat">{shopName || 'Featured Collection'}</span>
                </div>
                <h1>{shopName || 'Curated essentials for everyday living'}</h1>
                <p className="sf-hero-desc">
                  {shopDescription ||
                    'Explore quality products with transparent pricing and direct seller coordination.'}
                </p>
                <div className="sf-hero-actions">
                  <button type="button" className="sf-btn sf-btn-accent" onClick={onShopCollection}>
                    Shop collection <ArrowRight size={14} />
                  </button>
                </div>
              </div>
              <div className="sf-hero-media-col">
                <div className="sf-hero-media" aria-hidden="true">
                  <ShoppingBag size={40} strokeWidth={1.3} />
                </div>
              </div>
            </div>
          )}
        </div>
        {count > 1 && (
          <div className="sf-hero-controls">
            <button
              type="button"
              className="sf-hero-arrow"
              aria-label="Previous slide"
              onClick={() => scrollToSlide(heroIndex - 1)}
            >
              <ChevronLeft size={15} />
            </button>
            <div className="sf-hero-dots">
              {slides.map((p, index) => (
                <button
                  type="button"
                  key={p.id + '-' + index}
                  aria-label={'Show featured product ' + (index + 1)}
                  aria-current={index === activeIndex ? 'true' : 'false'}
                  className={index === activeIndex ? 'active' : ''}
                  onClick={() => scrollToSlide(index)}
                />
              ))}
            </div>
            <button
              type="button"
              className="sf-hero-arrow"
              aria-label="Next slide"
              onClick={() => scrollToSlide(heroIndex + 1)}
            >
              <ChevronRight size={15} />
            </button>
          </div>
        )}
      </div>
    </section>
  );
});
