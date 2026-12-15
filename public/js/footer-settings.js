/**
 * Apply footer / logo / social settings from site_settings (storefront + track).
 */
(function () {
  function escapeHtml(s) {
    return String(s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function normalizeFooterLink(link) {
    if (!link) return link;
    const label = String(link.label || '').trim();
    const href = link.href
      ? window.rakuNormalizeStoreUrl
        ? window.rakuNormalizeStoreUrl(link.href)
        : link.href
      : link.href;
    if (label === 'FAQ' && (!href || href === '#')) {
      return { label: 'FAQ', href: '/faq' };
    }
    if (
      (label === 'Contact Us' || label === 'Contact / Appointment') &&
      (link.page === 'appointment' || !href || href === '#')
    ) {
      return { label: 'Contact Us', href: '/contact' };
    }
    if (link.page === 'faq') return { label: label || 'FAQ', href: '/faq' };
    if (link.page === 'about') return { label: label || rakuT('nav.about', null, 'About Us'), href: '/about' };
    if (link.page === 'contact') return { label: label || 'Contact Us', href: '/contact' };
    if (link.page === 'privacy') return { label: label || 'Privacy Policy', href: '/privacy-policy' };
    if (link.page === 'terms') return { label: label || rakuT('nav.terms', null, 'Terms & Conditions'), href: '/terms-and-conditions' };
    if (link.page === 'return') return { label: label || 'Return Policy', href: '/return-policy' };
    if (link.page === 'points') return { label: label || rakuT('nav.points', null, 'Reward Point Policy'), href: '/reward-point-policy' };
    if (href && href !== link.href) return { ...link, href };
    return link;
  }

  function parseFooterLinks(raw) {
    if (!raw) return null;
    const text = String(raw).trim();
    if (!text) return null;
    let links = null;
    try {
      const parsed = JSON.parse(text);
      if (Array.isArray(parsed)) links = parsed;
    } catch (_) {
      /* line format fallback */
    }
    if (!links) {
      links = text
        .split('\n')
        .map((line) => {
          const trimmed = line.trim();
          if (!trimmed) return null;
          const pipe = trimmed.indexOf('|');
          const label = pipe >= 0 ? trimmed.slice(0, pipe).trim() : trimmed;
          const target = pipe >= 0 ? trimmed.slice(pipe + 1).trim() : '#';
          if (!label) return null;
          if (target.startsWith('page:')) return { label, page: target.slice(5) };
          return { label, href: target || '#' };
        })
        .filter(Boolean);
    }
    return links.map(normalizeFooterLink);
  }

  const PAGE_HREFS = {
    home: '/',
    cart: '/cart',
    account: '/account',
    appointment: '/appointment',
    track: '/track',
    faq: '/faq',
    about: '/about',
    contact: '/contact',
    privacy: '/privacy-policy',
    terms: '/terms-and-conditions',
    return: '/return-policy',
    preorder: '/pre-order-policy',
    points: '/reward-point-policy',
  };

  const LEGAL_HREFS = new Set([
    '/privacy-policy',
    '/terms-and-conditions',
    '/return-policy',
    '/pre-order-policy',
    '/reward-point-policy',
  ]);

  function footerLinkDest(link) {
    const normalized = normalizeFooterLink(link);
    if (!normalized) return '';
    if (normalized.page) {
      const href = PAGE_HREFS[normalized.page] || '';
      if (href) return href;
      return `page:${normalized.page}`;
    }
    const href = String(normalized.href || '#').trim();
    if (href && href !== '#') return href;
    return '';
  }

  function footerLinkKey(link) {
    const normalized = normalizeFooterLink(link);
    if (!normalized) return '';
    const label = String(normalized.label || '').trim().toLowerCase();
    const dest = footerLinkDest(link);
    if (label && dest) return `${label}::${dest}`;
    if (dest) return dest;
    return label ? `label:${label}` : '';
  }

  function footerLinkDestKey(link) {
    const dest = footerLinkDest(link);
    return dest ? `dest:${dest}` : footerLinkKey(link);
  }

  function dedupeFooterLinks(links) {
    const seen = new Set();
    const out = [];
    (links || []).forEach((link) => {
      const key = footerLinkKey(link);
      if (!key || seen.has(key)) return;
      seen.add(key);
      out.push(normalizeFooterLink(link));
    });
    return out;
  }

  function isLegalFooterLink(link) {
    const normalized = normalizeFooterLink(link);
    if (!normalized) return false;
    const label = String(normalized.label || '').trim().toLowerCase();
    if (
      label === 'privacy policy' ||
      label === 'terms & conditions' ||
      label === 'terms' ||
      label === 'return policy' ||
      label === 'pre-order policy' ||
      label === 'reward point policy'
    ) {
      return true;
    }
    if (
      normalized.page === 'privacy' ||
      normalized.page === 'terms' ||
      normalized.page === 'return' ||
      normalized.page === 'preorder' ||
      normalized.page === 'points'
    ) {
      return true;
    }
    return LEGAL_HREFS.has(String(normalized.href || '').trim());
  }

  function prepareFooterColumnLinks(links, excludeDestKeys) {
    return dedupeFooterLinks(links).filter((link) => {
      if (isLegalFooterLink(link)) return false;
      const key = footerLinkKey(link);
      return key && !excludeDestKeys.has(footerLinkDestKey(link));
    });
  }

  function shopHref(path) {
    const p = String(path || '').trim();
    if (!p || p === '#') return p;
    return window.rakuShopUrl ? window.rakuShopUrl(p) : p;
  }

  // Admin-editable labels are stored in English; the stock defaults get their Bengali text on /bn/ (custom wording stays as typed).
  function localizeFooterLabel(label) {
    const map = {
      'About Us': rakuT('footer.about_us', null, 'About Us'),
      'Home': rakuT('footer.home', null, 'Home'),
      'All Categories': rakuT('footer.all_categories', null, 'All Categories'),
      'My Cart': rakuT('footer.my_cart', null, 'My Cart'),
      'My Account': rakuT('footer.my_account', null, 'My Account'),
      'Track Order': rakuT('footer.track_order', null, 'Track Order'),
      'Book Appointment': rakuT('footer.book_appointment', null, 'Book Appointment'),
      'Shipping Info': rakuT('footer.shipping_info', null, 'Shipping Info'),
      'FAQ': rakuT('footer.faq', null, 'FAQ'),
      'Contact Us': rakuT('footer.contact_us', null, 'Contact Us'),
      'Reseller': rakuT('footer.reseller', null, 'Reseller'),
      'Legal': rakuT('footer.legal', null, 'Legal'),
      'Privacy Policy': rakuT('nav.privacy', null, 'Privacy Policy'),
      'Terms & Conditions': rakuT('nav.terms', null, 'Terms & Conditions'),
      'Return Policy': rakuT('nav.return', null, 'Return Policy'),
      'Pre-Order Policy': rakuT('nav.preorder', null, 'Pre-Order Policy'),
      'Reward Point Policy': rakuT('nav.points', null, 'Reward Point Policy'),
    };
    const key = String(label || '').trim();
    return Object.prototype.hasOwnProperty.call(map, key) ? map[key] : label;
  }

  function linkHtml(link, usePageRoutes) {
    const label = escapeHtml(localizeFooterLabel(link.label || 'Link'));
    if (link.page) {
      if (usePageRoutes) {
        const href = escapeHtml(shopHref(PAGE_HREFS[link.page] || '/'));
        return `<li><a href="${href}"><i class="ti ti-chevron-right"></i>${label}</a></li>`;
      }
      return `<li><a href="#" data-footer-page="${escapeHtml(link.page)}"><i class="ti ti-chevron-right"></i>${label}</a></li>`;
    }
    const raw = String(link.href || '#').trim();
    const href = escapeHtml(raw.startsWith('/') ? shopHref(raw) : raw);
    const external = /^https?:\/\//i.test(raw);
    return `<li><a href="${href}"${external ? ' target="_blank" rel="noopener"' : ''}><i class="ti ti-chevron-right"></i>${label}</a></li>`;
  }

  const DEFAULT_LOGO_WEBP = '/images/rakushopbd-logo-280.webp?v=14';
  const DEFAULT_LOGO_PATH = '/images/rakushopbd-logo.png';
  const DEFAULT_LOGO_URL = `${DEFAULT_LOGO_PATH}?v=12`;

  function logoUrlVersion(url) {
    const m = String(url || '').match(/\?v=(\d+)$/);
    return m ? Number(m[1]) || 0 : 0;
  }

  function isBundledLogoUrl(url) {
    const u = String(url || '').trim();
    return (
      u === DEFAULT_LOGO_PATH ||
      u === DEFAULT_LOGO_WEBP ||
      /^\/images\/rakushopbd-logo(?:-280)?\.(?:png|webp)(\?v=\d+)?$/.test(u)
    );
  }

  function bundledLogoWebp(url, img) {
    if (!isBundledLogoUrl(url)) return null;
    if (img?.classList?.contains('site-logo-img--footer')) return '/images/rakushopbd-logo.webp?v=14';
    return DEFAULT_LOGO_WEBP;
  }

  function isLegacyUploadedLogo(url) {
    const u = String(url || '').trim();
    return /\/uploads\//i.test(u) && /(logo|rakushop|brand)/i.test(u);
  }

  function shouldApplyLogoSrc(current, next) {
    if (!next || current === next) return false;
    if (isBundledLogoUrl(current) && isBundledLogoUrl(next)) {
      return logoUrlVersion(next) > logoUrlVersion(current);
    }
    return true;
  }

  function normalizeLogoUrl(url) {
    const u = String(url || '').trim();
    if (!u || isLegacyUploadedLogo(u)) return DEFAULT_LOGO_WEBP;
    if (isBundledLogoUrl(u)) return DEFAULT_LOGO_WEBP;
    return u;
  }

  function applyLogoToImg(img, logoUrl) {
    const current = img.getAttribute('src') || '';
    const picture = img.closest('picture');
    const webp = bundledLogoWebp(logoUrl, img);
    if (picture && webp) {
      const source = picture.querySelector('source[type="image/webp"]');
      if (source) source.setAttribute('srcset', webp);
      if (isBundledLogoUrl(logoUrl) && shouldApplyLogoSrc(current, DEFAULT_LOGO_URL)) {
        img.setAttribute('src', DEFAULT_LOGO_URL);
      }
      return;
    }
    const nextSrc = webp || logoUrl;
    if (shouldApplyLogoSrc(current, nextSrc)) img.setAttribute('src', nextSrc);
  }

  function applyFooterSettings(settings) {
    if (!settings) return;
    const name = settings.site_name || 'RakuShopBD';

    const logoUrl = normalizeLogoUrl(settings.site_logo_url);
    document.querySelectorAll('.site-logo-img').forEach((img) => applyLogoToImg(img, logoUrl));

    const fd = document.querySelector('.footer-desc');
    if (fd) {
      fd.textContent =
        settings.footer_desc ||
        settings.site_tagline ||
        rakuT('footer.desc', null, "Bangladesh's trusted online shopping platform. Huge selection, great prices, and fast delivery.");
    }

    const phone = document.getElementById('footer-phone');
    if (phone && settings.contact_phone) {
      phone.href = `tel:${String(settings.contact_phone).replace(/\s/g, '')}`;
      phone.innerHTML = `<i class="ti ti-phone"></i>${escapeHtml(settings.contact_phone)}`;
    }
    const email = document.getElementById('footer-email');
    if (email && settings.contact_email) {
      email.href = `mailto:${settings.contact_email}`;
      email.innerHTML = `<i class="ti ti-mail"></i>${escapeHtml(settings.contact_email)}`;
    }
    const addr = document.getElementById('footer-address');
    if (addr && settings.contact_address) {
      addr.innerHTML = `<i class="ti ti-map-pin"></i>${escapeHtml(settings.contact_address)}`;
    }
    const hours = document.getElementById('footer-hours');
    if (hours) {
      const h = settings.store_hours || rakuT('footer.hours_default', null, '9 AM — 10 PM');
      hours.innerHTML = `<i class="ti ti-clock"></i>${escapeHtml(h)}`;
    }
    const copy = document.getElementById('footer-copyright');
    if (copy) copy.textContent = rakuT('footer.copyright_dyn', { year: new Date().getFullYear(), name }, '© {{year}} {{name}} — All rights reserved');

    /** v1: wa.me links saved without the 880 country code (e.g. wa.me/1339411587) are fixed to wa.me/8801339411587. */
    function normalizeWhatsAppUrl(raw) {
      const m = String(raw || '').match(/^(https?:\/\/)?(api\.)?wa\.me\/\+?(\d+)(.*)$/i);
      if (!m) return raw;
      let d = m[3];
      if (d.startsWith('0') && d.length === 11) d = `88${d}`;
      else if (d.length === 10 && d.startsWith('1')) d = `880${d}`;
      return `https://wa.me/${d}${m[4] || ''}`;
    }

    const socialWrap = document.getElementById('footer-social');
    if (socialWrap) {
      const items = [
        { key: 'social_facebook', icon: 'ti-brand-facebook' },
        { key: 'social_instagram', icon: 'ti-brand-instagram' },
        { key: 'social_youtube', icon: 'ti-brand-youtube' },
        { key: 'social_whatsapp', icon: 'ti-brand-whatsapp' },
      ];
      socialWrap.innerHTML = items
        .map(({ key, icon }) => {
          let url = (settings[key] || '').trim() || '#';
          if (key === 'social_whatsapp') url = normalizeWhatsAppUrl(url);
          const external = url !== '#';
          return `<a href="${escapeHtml(url)}" class="social-btn"${
            external ? ' target="_blank" rel="noopener noreferrer"' : ''
          } aria-label="${key.replace('social_', '')}"><i class="ti ${icon}"></i></a>`;
        })
        .join('');
    }

    const standalone = !!window.RAKU_FOOTER_AUTOLOAD;
    const helpRaw = parseFooterLinks(settings.footer_help_links);
    const help = prepareFooterColumnLinks(helpRaw, new Set());
    const helpKeys = new Set(help.map((link) => footerLinkDestKey(link)).filter(Boolean));

    const quickRaw = parseFooterLinks(settings.footer_quick_links);
    const quick = prepareFooterColumnLinks(quickRaw, helpKeys);

    const quickUl = document.getElementById('footer-quick-links');
    if (quickUl && quick?.length) {
      quickUl.innerHTML = quick.map((link) => linkHtml(link, standalone)).join('');
    }

    const helpUl = document.getElementById('footer-help-links');
    if (helpUl && help?.length) {
      helpUl.innerHTML = help.map((link) => linkHtml(link, standalone)).join('');
    }

    const legalHeading = document.getElementById('footer-legal-heading');
    if (legalHeading) {
      legalHeading.textContent = localizeFooterLabel((settings.footer_legal_heading || '').trim() || 'Legal');
    }
    const mobileLegalLabel = document.getElementById('mobile-legal-menu-label');
    if (mobileLegalLabel) {
      mobileLegalLabel.textContent = localizeFooterLabel((settings.footer_legal_heading || '').trim() || 'Legal');
    }

    const legalLinks = [
      {
        label: (settings.legal_privacy_title || '').trim() || 'Privacy Policy',
        href: '/privacy-policy',
      },
      {
        label: (settings.legal_terms_title || '').trim() || rakuT('nav.terms', null, 'Terms & Conditions'),
        href: '/terms-and-conditions',
      },
      {
        label: (settings.legal_return_title || '').trim() || 'Return Policy',
        href: '/return-policy',
      },
      {
        label: (settings.legal_preorder_title || '').trim() || rakuT('nav.preorder', null, 'Pre-Order Policy'),
        href: '/pre-order-policy',
      },
      {
        label: rakuT('nav.points', null, 'Reward Point Policy'),
        href: '/reward-point-policy',
      },
    ];
    const legalUl = document.getElementById('footer-legal-links');
    if (legalUl) {
      legalUl.innerHTML = legalLinks
        .map((link) => linkHtml(link, standalone))
        .join('');
    }

    if (window._rakuBindFooterLinks) window._rakuBindFooterLinks();
  }

  window._rakuApplyFooterSettings = applyFooterSettings;

  document.addEventListener('raku:settings-loaded', (e) => {
    applyFooterSettings(e.detail || window._rakuStoreSettings);
  });

  if (window._rakuStoreSettings) applyFooterSettings(window._rakuStoreSettings);

  if (window.RAKU_FOOTER_AUTOLOAD) {
    document.addEventListener('DOMContentLoaded', async () => {
      if (window._rakuStoreSettings) {
        applyFooterSettings(window._rakuStoreSettings);
        return;
      }
      try {
        const res = await fetch(`${window.RAKU_API_BASE || ''}/api/settings`);
        const data = await res.json();
        if (data.ok && data.settings) {
          window._rakuStoreSettings = data.settings;
          applyFooterSettings(data.settings);
        }
      } catch (_) {
        /* keep static footer defaults */
      }
    });
  }
})();
