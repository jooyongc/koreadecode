/**
 * Korea Decode — Viator widget (partner P00212050)
 *
 * The widget goes under the feed on every screen size. Its script loads after
 * the page has finished loading, so it never delays the community.
 *
 * The desktop 300×250 banner in the left sidebar is set up inline in
 * index.html instead: banners.js has to run while the page is still loading
 * (before DOMContentLoaded), so it is a deferred script tag, not lazy-loaded.
 */

const PARTNER_ID = 'P00212050';
const WIDGET_HTML = `<div data-vi-partner-id="${PARTNER_ID}" data-vi-widget-ref="W-3537d3c4-ec3d-4774-95e4-14f3ff896e00"></div>`;
const WIDGET_SCRIPT = 'https://www.viator.com/orion/partner/widget.js';

function mountWidget() {
  const slot = document.getElementById('cm-ad-bottom');
  if (!slot) return;
  slot.querySelector('.cm-ad-body').innerHTML = WIDGET_HTML;
  slot.hidden = false;
  const s = document.createElement('script');
  s.async = true;
  s.src = WIDGET_SCRIPT;
  document.body.appendChild(s);
}

export function initViatorAds() {
  const start = () => {
    const idle = window.requestIdleCallback || ((fn) => setTimeout(fn, 300));
    idle(mountWidget);
  };
  if (document.readyState === 'complete') start();
  else window.addEventListener('load', start, { once: true });
}
