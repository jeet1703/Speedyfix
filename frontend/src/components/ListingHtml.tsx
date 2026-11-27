import DOMPurify from 'dompurify';
import { useMemo } from 'react';

// Links in a description open in a new tab, so shoppers don't lose the listing.
DOMPurify.addHook('afterSanitizeAttributes', (node) => {
  if (node.tagName === 'A') {
    node.setAttribute('target', '_blank');
    node.setAttribute('rel', 'noopener noreferrer nofollow');
  }
});

/**
 * A listing description staff wrote as HTML (often pasted from an eBay listing). Scripts, event handlers, forms,
 * frames and <style> blocks are removed; inline styles, headings, lists, tables, images and links stay. The box
 * keeps anything positioned inside it, so a description can't cover the rest of the page.
 */
export function ListingHtml({ html, className = '' }: { html: string; className?: string }) {
  // The page already has its h1 (the part's name), so a description's own h1 becomes an h2 that looks the same: one
  // main heading per page for search engines and screen readers.
  const clean = useMemo(() => DOMPurify.sanitize(html, {
    FORBID_TAGS: ['style', 'form', 'input', 'button', 'textarea', 'select', 'option', 'iframe', 'object', 'embed'],
    FORBID_ATTR: ['id', 'name'],
    ALLOW_DATA_ATTR: false
  }).replace(/<h1(?=[\s>])/gi, '<h2 data-h1').replace(/<\/h1>/gi, '</h2>'), [html]);
  return <div className={`listing-html ${className}`.trim()} dangerouslySetInnerHTML={{ __html: clean }} />;
}
