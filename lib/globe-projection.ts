const VALID_COUNTRY_CODE = /^[A-Z]{2}$/;
const DEG = Math.PI / 180;

/** Converts an ISO-2 country code into its flag emoji, or '' when invalid. */
export function flagEmoji(code?: string | null): string {
  if (!code || !VALID_COUNTRY_CODE.test(code) || code === 'XX') return '';
  return String.fromCodePoint(...Array.from(code, (char) => 127397 + char.charCodeAt(0)));
}

/**
 * Projects geographic coordinates onto cobe's unit sphere in screen fractions.
 * Mirrors cobe's `J(theta, phi)` rotation and marker vector so DOM pins align
 * with the WebGL markers rendered by <Globe />.
 */
export function projectCountryPin(
  lat: number,
  lng: number,
  phi: number,
  theta: number
): { x: number; y: number; visible: boolean } {
  const latRad = lat * DEG;
  const lngRad = lng * DEG - Math.PI;
  const cosLat = Math.cos(latRad);

  const px = -cosLat * Math.sin(lngRad);
  const py = Math.sin(latRad);
  const pz = cosLat * Math.cos(lngRad);

  const ct = Math.cos(theta);
  const st = Math.sin(theta);
  const cp = Math.cos(phi);
  const sp = Math.sin(phi);

  const lx = ct * px + st * pz;
  const ly = st * sp * px + ct * py - ct * sp * pz;
  const lz = -st * cp * px + sp * py + ct * cp * pz;

  return {
    x: 0.5 + 0.4 * lx,
    y: 0.5 - 0.4 * ly,
    visible: lz > 0,
  };
}

/** Maps a country's user count onto cobe's marker size range [0.03, 0.1]. */
export function markerSizeForCount(count: number, maxCount: number): number {
  if (!Number.isFinite(count) || count <= 0 || !Number.isFinite(maxCount) || maxCount <= 0) {
    return 0.03;
  }
  return 0.03 + 0.07 * Math.min(1, count / maxCount);
}
