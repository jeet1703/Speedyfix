import { useEffect, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { isContactLink, trackContact } from '../state/ads';
import { useSite } from '../state/SiteContext';
import { BasketDrawer } from './BasketDrawer';
import { CookieNotice } from './CookieNotice';
import { Footer } from './Footer';
import { Header } from './Header';
import { HomeSkeleton, Skeleton } from './Skeleton';
import { Toast } from './Toast';
import { HelpChat } from './HelpChat';
import { TopBar } from './TopBar';

const DEFAULT_DESCRIPTION = 'Used, remanufactured and new engine parts, checked against your registration before you buy. UK delivery.';

/**
 * The shop's one public address. Canonical links, link previews and structured data always point here, so a copy
 * served anywhere else (a preview host, the old GitHub Pages build) never competes with it in search.
 */
export const SITE_ORIGIN = 'https://www.speedyfixautosales.com';
const ON_MAIN_SITE = typeof window !== 'undefined' && window.location.origin === SITE_ORIGIN;
const DEFAULT_IMAGE = `${SITE_ORIGIN}/android-chrome-512x512.png`;

function setMeta(attr: 'name' | 'property', key: string, content: string) {
  const tag = headTag<HTMLMetaElement>(`meta[${attr}="${key}"]`, () => {
    const m = document.createElement('meta');
    m.setAttribute(attr, key);
    return m;
  });
  tag.content = content;
}

/** Finds or adds a tag in the page head, so each page can set its own. */
function headTag<T extends HTMLElement>(selector: string, create: () => T): T {
  let tag = document.head.querySelector<T>(selector);
  if (!tag) {
    tag = create();
    document.head.appendChild(tag);
  }
  return tag;
}

/**
 * Header, footer, basket drawer and toast around every page. title sets the browser tab; description the page's
 * summary for search engines and link previews (the shop's own when left out). noindex keeps a page out of search
 * (a missing page, which the host still serves with the shop). jsonLd is the page's structured data for search
 * engines and AI assistants, such as a part's price and stock.
 */
export function Layout({ title, description, noindex = false, jsonLd, image, children }: {
  title?: string;
  description?: string;
  noindex?: boolean;
  jsonLd?: object | object[];
  /** The picture link previews show (a part's photo); the shop's icon when left out. */
  image?: string;
  children: ReactNode;
}) {
  const { data, error, waking, retry } = useSite();
  const { pathname, search } = useLocation();

  // A tap on any phone, WhatsApp or email link in the shop counts as a contact in Google Ads.
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const link = (e.target as Element | null)?.closest?.('a[href]');
      if (link && isContactLink(link.getAttribute('href') ?? '')) trackContact();
    };
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, []);

  // One address per page for search engines: no query string, except the category a parts list shows. Always on
  // the shop's own domain, whatever host served this copy.
  const base = import.meta.env.BASE_URL.replace(/\/$/, '');
  const route = base && pathname.startsWith(base) ? pathname.slice(base.length) || '/' : pathname;
  const category = route === '/products' ? new URLSearchParams(search).get('category') : null;
  const pageUrl = `${SITE_ORIGIN}${route}${category ? `?category=${encodeURIComponent(category)}` : ''}`;
  const fullTitle = title ? `${title} | SpeedyFix Auto Sales` : 'SpeedyFix Auto Sales | Engines and engine parts';
  const desc = description ?? DEFAULT_DESCRIPTION;
  const ogType = jsonLd ? 'product' : 'website';

  useEffect(() => {
    document.title = fullTitle;
    setMeta('name', 'description', desc);
    // Link previews (WhatsApp, Facebook, X, LinkedIn) and search engines that read them.
    setMeta('property', 'og:site_name', 'SpeedyFix Auto Sales');
    setMeta('property', 'og:type', ogType);
    setMeta('property', 'og:locale', 'en_GB');
    setMeta('property', 'og:title', title ?? fullTitle);
    setMeta('property', 'og:description', desc);
    setMeta('property', 'og:url', pageUrl);
    setMeta('property', 'og:image', image ?? DEFAULT_IMAGE);
    setMeta('name', 'twitter:card', image ? 'summary_large_image' : 'summary');
    const link = headTag('link[rel="canonical"]', () => Object.assign(document.createElement('link'), { rel: 'canonical' }));
    link.href = pageUrl;
  }, [fullTitle, title, desc, pageUrl, image, ogType]);

  useEffect(() => {
    // A copy on any other host (a preview, the old GitHub Pages build) stays out of search.
    setMeta('name', 'robots', noindex || !ON_MAIN_SITE ? 'noindex' : 'index, follow');
  }, [noindex]);

  // The shop's own details on every page, and the page's own data (a part) when it has some.
  const ld = JSON.stringify([
    data && {
      '@context': 'https://schema.org',
      '@type': 'AutoPartsStore',
      '@id': `${SITE_ORIGIN}/#store`,
      name: data.site.companyName,
      url: `${SITE_ORIGIN}/`,
      logo: `${SITE_ORIGIN}/img/logo-badge.png`,
      image: DEFAULT_IMAGE,
      telephone: data.site.landline || data.site.phone,
      email: data.site.email,
      address: data.site.address,
      vatID: data.site.vatNumber,
      areaServed: 'GB',
      currenciesAccepted: 'GBP'
    },
    ...(Array.isArray(jsonLd) ? jsonLd : [jsonLd])
  ].filter(Boolean));
  useEffect(() => {
    const script = headTag('script#page-ld', () => Object.assign(document.createElement('script'), { id: 'page-ld', type: 'application/ld+json' }));
    script.textContent = ld;
  }, [ld]);

  if (error && !data) {
    return (
      <main className="state">
        <h1 className="h-display">The Store Didn’t Load</h1>
        <p>{error}</p>
        <button type="button" className="btn btn--primary" onClick={retry}>Try Again</button>
      </main>
    );
  }
  if (!data) {
    // The header and footer need the site details, so until they arrive the whole page is a skeleton.
    return (
      <main aria-busy="true" aria-label="Loading the store">
        <div className="layout-skeleton__top"><div className="container"><Skeleton width={220} height={12} /></div></div>
        <div className="container layout-skeleton__header">
          <Skeleton width={180} height={40} />
          <Skeleton className="layout-skeleton__search" height={48} />
          <Skeleton width={120} height={40} />
        </div>
        {waking && (
          <p className="container layout-skeleton__waking" role="status">
            Waking up the store. This can take up to a minute the first time…
          </p>
        )}
        <HomeSkeleton />
      </main>
    );
  }

  return (
    <>
      <a href="#main" className="skip-link">Skip to Content</a>
      <TopBar phone={data.site.landline || data.site.phone} />
      <Header menu={data.menu} />
      <main id="main" tabIndex={-1}>{children}</main>
      <Footer site={data.site} />
      <BasketDrawer />
      <Toast />
      <CookieNotice />
      <HelpChat site={data.site} ai={data.chatAi} fedex={data.deliveryQuotes} />
    </>
  );
}
