/** Google serves profile photos from here; the CSP's `img-src` allows the same hosts (spec §15). */
const PHOTO_HOST = '.googleusercontent.com';
const MAX_LENGTH = 2048;

/**
 * The ID token's `picture` claim as a URL the top bar can show, or null for no photo. Google says
 * the claim may be missing, and anything that isn't an https URL on its image hosts is treated the
 * same way: a bad claim costs the photo, never the sign-in.
 */
export function pictureUrlOf(claim: unknown): string | null {
  if (typeof claim !== 'string' || claim.length > MAX_LENGTH) return null;
  let url: URL;
  try {
    url = new URL(claim);
  } catch {
    return null;
  }
  const trusted = url.protocol === 'https:' && url.hostname.endsWith(PHOTO_HOST) && url.port === '' && url.username === '' && url.password === '';
  return trusted ? url.href : null;
}
