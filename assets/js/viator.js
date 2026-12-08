/**
 * Korea Decode — Viator ads (partner P00212050)
 *
 * Desktop (≥1024px): 300×250 banner at the bottom of the left sidebar, sticky.
 * Mobile: Viator widget under the feed.
 * Only the one that fits the screen is inserted, and its script loads after
 * the page has finished loading, so ads never delay the community.
 */

const PARTNER_ID = 'P00212050';

const BANNER = {
  slot: 'cm-ad-side',
  html: `<div data-id="viator-banner" data-partner-id="${PARTNER_ID}" data-url="https://www.viator.com/" data-banner-width="300" data-banner-height="250" data-banner-language="en" data-banner-selection="banner3" data-campaign="koreabylocal"></div>`,
  script: 'https://partners.vtrcdn.com/static/scripts/banners/banners.js',
};

const WIDGET = {
  slot: 'cm-ad-bottom',
  html: `<div data-vi-partner-id="${PARTNER_ID}" data-vi-widget-ref="W-3537d3c4-ec3d-4774-95e4-14f3ff896e00"></div>`,
  script: 'https://www.viator.com/orion/partner/widget.js',
};

function mount(ad) {
  const slot = document.getElementById(ad.slot);
  if (!slot) return;
  slot.querySelector('.cm-ad-body').innerHTML = ad.html;
  slot.hidden = false;
  const s = document.createElement('script');
  s.async = true;
  s.src = ad.script;
  document.body.appendChild(s);
}

export function initViatorAds() {
  const start = () => {
    const ad = window.matchMedia('(min-width: 1024px)').matches ? BANNER : WIDGET;
    const idle = window.requestIdleCallback || ((fn) => setTimeout(fn, 300));
    idle(() => mount(ad));
  };
  if (document.readyState === 'complete') start();
  else window.addEventListener('load', start, { once: true });
}
