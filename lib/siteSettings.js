const appCache = require('./appCache');

const TTL_SEC = 5 * 60;
const CACHE_KEY = 'settings';

async function getSiteSettings(query) {
  const cached = await appCache.getJson(CACHE_KEY);
  if (cached) return cached;

  let settings = {};
  try {
    const rows = await query('SELECT setting_key, setting_value FROM site_settings');
    settings = {};
    rows.forEach((r) => {
      settings[r.setting_key] = r.setting_value;
    });
  } catch (_) {
    settings = {};
  }

  await appCache.setJson(CACHE_KEY, settings, TTL_SEC);
  return settings;
}

async function clearSiteSettingsCache() {
  await appCache.del(CACHE_KEY);
}

/**
 * Districts that count as "Inside Dhaka" for delivery fee/time.
 * CONFIG: site_settings key `delivery_inside_districts` (comma-separated, case-insensitive).
 * Default: "Dhaka" (Dhaka district / Dhaka city). The legacy checkout tile value "Dhaka" keeps working.
 */
function insideDhakaDistricts(settings) {
  const raw = String((settings && settings.delivery_inside_districts) || 'Dhaka');
  const list = raw
    .split(',')
    .map((d) => d.trim().toLowerCase())
    .filter(Boolean);
  return list.length ? list : ['dhaka'];
}

function isInsideDhaka(settings, district) {
  if (!district) return false;
  return insideDhakaDistricts(settings).includes(String(district).trim().toLowerCase());
}

function deliveryConfig(settings, district) {
  const freeMin = Number(settings.free_delivery_min) || 2500;
  const dhakaFee = Number(settings.delivery_fee) || 60;
  const outsideFee = Number(settings.delivery_fee_outside) || 120;
  const isDhaka = isInsideDhaka(settings, district);
  // CONFIG: delivery time labels (site_settings `delivery_days_inside` / `delivery_days_outside`).
  const days = isDhaka
    ? String(settings.delivery_days_inside || '1–2')
    : String(settings.delivery_days_outside || '3–5');
  return { freeMin, fee: isDhaka ? dhakaFee : outsideFee, isDhaka, days, dhakaFee, outsideFee };
}

module.exports = { getSiteSettings, clearSiteSettingsCache, deliveryConfig, isInsideDhaka, insideDhakaDistricts };
