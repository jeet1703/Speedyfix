import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { api, money } from '../api/client';
import type { ProductDetail } from '../api/types';

/**
 * The engines shown on the wheel, in order. Any that are sold or missing are skipped; with fewer than 3 left, the
 * wheel fills up from the Complete Engines category.
 */
const FEATURED = [
  'nissan-navara-d40-3-0l-v6-v9x-dci-complete-engine-366729265664',
  'hyundai-tucson-i30-i40-1-6-crdi-d4fe-diesel-used-c-366706338681',
  'honda-civic-complete-engine-p10a2-1-0l-vtec-turbo-366588586269',
  'used-land-rover-range-rover-3-0l-i6-dt306-d300-com-366578694139',
  'used-suzuki-vitara-swift-sx4-1-4l-k14c-complete-en-366578671021',
  'maserati-levante-complete-engine-55k-miles-exn-3-0-366797079702'
];
const MIN = 3;
const MAX = 6;
/** How long each engine stays at the front, and how long a tap on an arrow holds the wheel still. */
const TURN_MS = 3800;
const HOLD_MS = 12000;

const mod = (a: number, n: number) => ((a % n) + n) % n;

async function loadEngines(): Promise<ProductDetail[]> {
  const featured = await Promise.all(FEATURED.map((id) => api.product(id).catch(() => null)));
  const engines = featured.filter((d): d is ProductDetail => !!d && d.product.inStock);
  if (engines.length >= MIN) return engines.slice(0, MAX);
  const shop = await api.shop(new URLSearchParams({ category: 'engines' }));
  const extra = shop.items.filter((p) => p.inStock && !engines.some((e) => e.product.id === p.id)).slice(0, MAX - engines.length);
  const details = await Promise.all(extra.map((p) => api.product(p.id).catch(() => null)));
  return [...engines, ...details.filter((d): d is ProductDetail => !!d)];
}

/**
 * Featured engines on a turning wheel: the engine at the front is shown large in the middle (with arrows through its
 * photos) and described alongside; the wheel turns to the next one every few seconds. Hovering holds it still, and
 * it doesn't turn at all for visitors who ask for reduced motion. It's the top of the homepage, so it holds the page's
 * h1. fallback shows instead when fewer than 3 engines can be shown (or the shop can't be reached).
 */
export function FeaturedEngines({ fallback }: { fallback?: ReactNode }) {
  const [engines, setEngines] = useState<ProductDetail[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [tick, setTick] = useState(0);
  const [photo, setPhoto] = useState<number[]>([]);
  const paused = useRef(false);
  const holdUntil = useRef(0);

  useEffect(() => {
    let live = true;
    loadEngines()
      .then((list) => { if (live) { setEngines(list); setStatus('ready'); } })
      .catch(() => { if (live) setStatus('failed'); });
    return () => { live = false; };
  }, []);

  const n = engines.length;
  useEffect(() => {
    if (n < MIN) return;
    let reduce = false;
    try { reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { /* keep turning */ }
    if (reduce) return;
    const timer = window.setInterval(() => {
      if (paused.current || document.hidden || Date.now() < holdUntil.current) return;
      setTick((t) => t + 1);
    }, TURN_MS);
    return () => window.clearInterval(timer);
  }, [n]);

  // Held at roughly the wheel's height while the engines load, so the page doesn't jump when they arrive.
  if (status === 'loading') return <section className="engines engines--loading" aria-busy="true" aria-label="Loading featured engines" />;
  if (n < MIN) return <>{fallback}</>;

  const active = mod(tick, n);
  const step = 360 / n;
  const photoOf = (i: number) => photo[i] ?? 0;
  const showPhoto = (by: number) => {
    const count = Math.max(1, engines[active].photos.length);
    const next = [...photo];
    next[active] = mod(photoOf(active) + by, count);
    holdUntil.current = Date.now() + HOLD_MS;
    setPhoto(next);
  };
  // Forward round the wheel to engine i, never backwards, so it always turns the same way.
  const goTo = (i: number) => {
    const ahead = mod(i - tick, n);
    if (ahead) setTick(tick + ahead);
  };
  const hold = { onMouseEnter: () => { paused.current = true; }, onMouseLeave: () => { paused.current = false; } };

  return (
    <>
      <section className="engines" aria-labelledby="engines-title">
        <div className="engines__bg" aria-hidden="true">
          <svg className="engines__gear engines__gear--left" viewBox="0 0 600 600">
            <circle cx="300" cy="300" r="200" fill="none" stroke="rgba(254,114,50,.16)" strokeWidth="40" strokeDasharray="31.4 31.4" />
            <circle cx="300" cy="300" r="150" fill="none" stroke="rgba(254,114,50,.3)" strokeWidth="3" />
            <circle cx="300" cy="300" r="40" fill="none" stroke="rgba(254,114,50,.2)" strokeWidth="26" />
          </svg>
          <svg className="engines__gear engines__gear--right" viewBox="0 0 600 600">
            <circle cx="300" cy="300" r="200" fill="none" stroke="rgba(11,31,51,.1)" strokeWidth="40" strokeDasharray="31.4 31.4" />
            <circle cx="300" cy="300" r="150" fill="none" stroke="rgba(11,31,51,.22)" strokeWidth="3" />
          </svg>
        </div>

        <div className="container engines__grid">
          <div className="engines__wheel-col">
            <h1 id="engines-title" className="engines__title">Featured Engines</h1>
            <div className="wheel" {...hold}>
              <div className="wheel__shadow" aria-hidden="true" />
              <div className="wheel__ring wheel__ring--dashed" aria-hidden="true" />
              <div className="wheel__ring wheel__ring--dotted" aria-hidden="true" />
              <div className="wheel__disc" aria-hidden="true" />
              <div className="wheel__shine" aria-hidden="true" />

              {engines.map((e, i) => {
                const rot = (tick - i) * step + 90;
                const on = i === active;
                return (
                  <div key={e.product.id} className="wheel__arm" style={{ transform: `rotate(${rot}deg)` }}>
                    <button type="button" className={`wheel__thumb${on ? ' wheel__thumb--on' : ''}`} onClick={() => goTo(i)}
                      aria-label={`Show ${e.product.name}`} aria-pressed={on}
                      style={{ transform: `rotate(${-rot}deg) scale(${on ? 1.14 : 1})` }}>
                      <img src={e.photos[0]?.thumbnailUrl ?? e.product.imageUrl} alt="" loading="lazy" />
                    </button>
                  </div>
                );
              })}

              <div className="wheel__frame">
                {engines.map((e, i) => {
                  const dist = mod(i - tick, n);
                  const on = dist === 0;
                  const leaving = dist === n - 1;
                  const photos = e.photos.length ? e.photos : [{ url: e.product.imageUrl, thumbnailUrl: e.product.imageUrl }];
                  const cur = photoOf(i);
                  return (
                    <div key={e.product.id} className={`wheel__slide${on || leaving ? ' wheel__slide--moving' : ''}`} aria-hidden={!on}
                      style={{ transform: `translateX(${on ? 0 : leaving ? -115 : 115}%)`, opacity: on || leaving ? 1 : 0 }}>
                      {photos.map((ph, k) => (
                        <div key={ph.url} className="wheel__photo" style={{ transform: `translateX(${(k - cur) * 115}%)`, opacity: k === cur ? 1 : 0 }}>
                          {/* Only the front engine's photos and the next engine's first photo load straight away. */}
                          <img src={ph.url} alt={k === cur ? e.product.name : ''} loading={on || (dist === 1 && k === 0) ? 'eager' : 'lazy'} />
                        </div>
                      ))}
                      {photos.length > 1 && <span className="wheel__count">{cur + 1} / {photos.length}</span>}
                    </div>
                  );
                })}
              </div>
              {engines[active].photos.length > 1 && (
                <>
                  <button type="button" className="wheel__arrow wheel__arrow--prev" onClick={() => showPhoto(-1)} aria-label="Previous photo">
                    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
                  </button>
                  <button type="button" className="wheel__arrow wheel__arrow--next" onClick={() => showPhoto(1)} aria-label="Next photo">
                    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg>
                  </button>
                </>
              )}
            </div>
          </div>

          <div className="engines__details" {...hold}>
            <p className="engines__live"><span className="engines__pulse" aria-hidden="true" />Now Showing</p>
            <div className="engines__stack" aria-live="polite">
              {engines.map((e, i) => {
                const on = i === active;
                const p = e.product;
                const code = e.engineCode ?? e.partNumber;
                return (
                  <div key={p.id} className={`engines__item${on ? ' engines__item--on' : ''}`} aria-hidden={!on}>
                    <p className="engines__kicker">{String(i + 1).padStart(2, '0')} / {String(n).padStart(2, '0')} · {p.categoryName}</p>
                    <h3 className="engines__name">{p.name}</h3>
                    <dl className="engines__specs">
                      <div><dt>Condition</dt><dd>{p.condition}</dd></div>
                      {code && <div><dt>Engine code</dt><dd>{code}</dd></div>}
                      <div><dt>Fitment</dt><dd>Check it against your reg</dd></div>
                      <div><dt>Returns</dt><dd>14 days to change your mind</dd></div>
                      <div className="engines__price"><dt>Price</dt><dd>{money(p.price)} <small>inc. VAT</small></dd></div>
                    </dl>
                    <div className="engines__actions">
                      <Link className="btn btn--primary" to={`/products/${p.id}`} tabIndex={on ? undefined : -1}>View This Part</Link>
                      <Link className="btn btn--outline" to="/request-a-part" tabIndex={on ? undefined : -1}>Request a Part</Link>
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="engines__dots">
              {engines.map((e, i) => (
                <button key={e.product.id} type="button" className={`engines__dot${i === active ? ' engines__dot--on' : ''}`}
                  onClick={() => goTo(i)} aria-label={`Show engine ${i + 1} of ${n}`} aria-pressed={i === active} />
              ))}
            </div>
          </div>
        </div>
      </section>
      <EngineStrap />
    </>
  );
}

const STRAP = ['Complete Engines', 'Bare Engines', 'Short Motors', 'Cylinder Heads', 'Gearboxes and Transfer Cases',
  'Checked Against Your Reg', '14-Day Returns'];

/** The orange band of scrolling text. Decorative: the same words are elsewhere on the page. */
function EngineStrap() {
  const row = (
    <div className="strap__row">
      {STRAP.map((s) => <span key={s} className="strap__item">{s}<span className="strap__star">✦</span></span>)}
    </div>
  );
  return (
    <div className="strap-wrap" aria-hidden="true">
      <div className="strap">
        <div className="strap__track">{row}{row}</div>
      </div>
    </div>
  );
}
