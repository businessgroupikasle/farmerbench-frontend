/**
 * Official AgriEra social media pages (P2-132), configured with VITE_*_URL env vars.
 * A link that is missing, not https, or just a platform's home page (e.g.
 * "https://facebook.com") is treated as not configured, and its icon is hidden,
 * so visitors are never sent to a generic social media site.
 */
const GENERIC_HOSTS = new Set(['facebook.com', 'instagram.com', 'youtube.com', 'whatsapp.com', 'wa.me']);

const officialUrl = (value?: string): string | null => {
  const raw = (value || '').trim();
  if (!raw) return null;
  try {
    const url = new URL(raw);
    if (url.protocol !== 'https:') return null;
    const host = url.hostname.replace(/^www\./, '');
    const hasPath = url.pathname.replace(/\/+$/, '') !== '';
    if (GENERIC_HOSTS.has(host) && !hasPath) return null;
    return url.toString();
  } catch {
    return null;
  }
};

/** Chat link for the WhatsApp support number published on the Contact page and footer. */
export const AGRIERA_WHATSAPP_CHAT_URL = 'https://wa.me/919360763060';
export const AGRIERA_INSTAGRAM_URL = 'https://www.instagram.com/_agriera_/';
export const AGRIERA_FACEBOOK_URL = 'https://www.facebook.com/p/AgriEra-61550728094643/';

export const OFFICIAL_SOCIAL_LINKS = {
  facebook: officialUrl(import.meta.env.VITE_FACEBOOK_URL) || AGRIERA_FACEBOOK_URL,
  instagram: officialUrl(import.meta.env.VITE_INSTAGRAM_URL) || AGRIERA_INSTAGRAM_URL,
  youtube: officialUrl(import.meta.env.VITE_YOUTUBE_URL),
  whatsapp: officialUrl(import.meta.env.VITE_WHATSAPP_URL) || AGRIERA_WHATSAPP_CHAT_URL,
};

export const hasAnySocialLink = Object.values(OFFICIAL_SOCIAL_LINKS).some(Boolean);
