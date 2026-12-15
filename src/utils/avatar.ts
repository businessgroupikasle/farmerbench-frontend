/**
 * Avatar helpers (P2-149): show the user's own uploaded/account photo, otherwise
 * their initials - never an unrelated stock image.
 */
const STOCK_PLACEHOLDER_PHOTOS = ['images.unsplash.com/photo-1534528741775-53994a69daeb'];

/** Returns the avatar URL only when it is a real photo (not a known stock placeholder). */
export const realAvatarUrl = (avatarUrl?: string | null): string | null => {
  if (!avatarUrl || !avatarUrl.trim()) return null;
  return STOCK_PLACEHOLDER_PHOTOS.some((stock) => avatarUrl.includes(stock)) ? null : avatarUrl;
};

/** Self-contained initials avatar (SVG data URI), no external service needed. */
export const initialsAvatar = (name?: string | null, background = '#DCFCE7', color = '#15803D'): string => {
  const initials =
    (name || '')
      .trim()
      .replace(/\([^)]*\)/g, ' ') // "Amar (Super Admin)" -> "Amar"
      .split(/\s+/)
      .filter((part) => /^[\p{L}\p{N}]/u.test(part))
      .slice(0, 2)
      .map((part) => part[0]!.toUpperCase())
      .join('') || 'A';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80" viewBox="0 0 80 80"><rect width="80" height="80" rx="40" fill="${background}"/><text x="50%" y="50%" dy=".35em" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="30" font-weight="700" fill="${color}">${initials.replace(/[<>&"']/g, '')}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
};
