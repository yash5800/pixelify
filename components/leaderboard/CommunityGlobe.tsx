'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import type { COBEOptions } from 'cobe';
import { Globe } from '@/components/ui/globe';
import { COUNTRY_COORDINATES } from '@/lib/country-coordinates';
import { normalizeCountryCounts, type CountryUserCount } from '@/lib/country-stats';
import { flagEmoji, markerSizeForCount, projectCountryPin } from '@/lib/globe-projection';
import { useTranslation } from '@/locales';

const FALLBACK_PHI = 1.2;
const FALLBACK_THETA = 0.3;

type CountryStatsResponse = {
  countries?: Array<{ countryCode?: unknown; count?: unknown }>;
};

export default function CommunityGlobe() {
  const { t } = useTranslation();
  const lb = t.leaderboard;
  const [countries, setCountries] = useState<CountryUserCount[]>([]);
  const [loading, setLoading] = useState(true);
  const [webglAvailable, setWebglAvailable] = useState(true);
  const pinRefs = useRef<Record<string, HTMLSpanElement | null>>({});
  const draggingRef = useRef(false);
  const reducedRef = useRef(false);

  useEffect(() => {
    const media = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!media) return;
    reducedRef.current = media.matches;
    const onChange = (event: MediaQueryListEvent) => { reducedRef.current = event.matches; };
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
    if (!gl) setWebglAvailable(false);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const bust = Date.now().toString(36);
    fetch(`/api/country-stats/?_=${bust}`, { cache: 'no-store', signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error('Country stats unavailable');
        return response.json() as Promise<CountryStatsResponse>;
      })
      .then((data) => {
        const rows = Array.isArray(data?.countries)
          ? data.countries.map((entry) => ({ country_code: entry?.countryCode, count: entry?.count }))
          : [];
        setCountries(normalizeCountryCounts(rows));
        setLoading(false);
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setCountries([]);
          setLoading(false);
        }
      });
    return () => controller.abort();
  }, []);

  const placedCountries = useMemo(
    () => countries.filter((country) => COUNTRY_COORDINATES[country.countryCode]),
    [countries]
  );
  const totalUsers = placedCountries.reduce((sum, country) => sum + country.count, 0);
  const maxCount = placedCountries[0]?.count ?? 0;

  const updatePins = (phi: number, theta: number) => {
    for (const country of placedCountries) {
      const element = pinRefs.current[country.countryCode];
      if (!element) continue;
      const coords = COUNTRY_COORDINATES[country.countryCode];
      const pin = projectCountryPin(coords.lat, coords.lng, phi, theta);
      element.style.display = pin.visible ? '' : 'none';
      if (pin.visible) {
        element.style.left = `${(pin.x * 100).toFixed(2)}%`;
        element.style.top = `${(pin.y * 100).toFixed(2)}%`;
      }
    }
  };

  const config = useMemo<COBEOptions>(() => {
    const markers = placedCountries.map((country) => {
      const { lat, lng } = COUNTRY_COORDINATES[country.countryCode];
      return { location: [lat, lng] as [number, number], size: markerSizeForCount(country.count, maxCount) };
    });

    return {
      width: 800,
      height: 800,
      onRender: (state) => {
        if (reducedRef.current && !draggingRef.current) {
          state.phi = FALLBACK_PHI;
          state.theta = FALLBACK_THETA;
        }
        updatePins(Number(state.phi) || 0, Number(state.theta) || FALLBACK_THETA);
      },
      devicePixelRatio: 2,
      phi: FALLBACK_PHI,
      theta: FALLBACK_THETA,
      dark: 1,
      diffuse: 0.5,
      mapSamples: 16000,
      mapBrightness: 1.1,
      baseColor: [0.11, 0.11, 0.12],
      markerColor: [0, 0.6, 1],
      glowColor: [0.2, 0.5, 0.8],
      markers,
    };
  }, [placedCountries, maxCount]);

  const title = lb?.globeTitle || 'Where our community comes from';
  const subtitle = lb?.globeSubtitle || 'Every pin marks a country and the number of users who joined from it.';
  const usersUnit = lb?.globeUsersUnit || 'users';
  const emptyText = lb?.globeEmpty || 'Country data will appear once visitors arrive.';
  const unavailableText = lb?.globeUnavailable || 'Interactive globe requires WebGL.';

  return (
    <section className="lb-globe glass-panel" aria-labelledby="community-globe">
      <header className="lb-globe-heading">
        <div>
          <h2 id="community-globe">{title}</h2>
          <p>{subtitle}</p>
        </div>
        <span className="lb-globe-summary">
          {!loading && (
            <>
              <b>{placedCountries.length.toLocaleString()}</b> {lb?.globeTotalCountries || 'countries'}
              {' · '}
              <b>{totalUsers.toLocaleString()}</b> {usersUnit}
            </>
          )}
        </span>
      </header>

      <div className="lb-globe-body">
        <div
          className="lb-globe-stage"
          onPointerDown={() => { draggingRef.current = true; }}
          onPointerUp={() => { draggingRef.current = false; }}
          onPointerLeave={() => { draggingRef.current = false; }}
        >
          {webglAvailable ? (
            <Globe config={config} className="lb-globe-canvas" />
          ) : (
            <div className="lb-globe-fallback" role="img" aria-label={unavailableText}>
              {unavailableText}
            </div>
          )}
          {webglAvailable && placedCountries.map((country, index) => {
            const coords = COUNTRY_COORDINATES[country.countryCode];
            const name = coords.name;
            return (
              <span
                key={country.countryCode}
                ref={(element) => { pinRefs.current[country.countryCode] = element; }}
                className="lb-globe-pin"
                style={{ display: 'none', zIndex: placedCountries.length - index }}
                title={`${flagEmoji(country.countryCode)} ${name}: ${country.count.toLocaleString()} ${usersUnit}`}
                aria-hidden="true"
              >
                <span className="lb-globe-pin-flag">{flagEmoji(country.countryCode)}</span>
                <b>{country.count.toLocaleString()}</b>
                <span className="lb-globe-pin-name">{name}</span>
              </span>
            );
          })}
        </div>

        <div className="lb-globe-list-wrap">
          <h3>{lb?.globeCountriesHeading || 'Countries'}</h3>
          {loading ? (
            <div className="lb-globe-list-loading" aria-hidden="true">
              {Array.from({ length: 6 }, (_, i) => <span key={i} />)}
            </div>
          ) : placedCountries.length ? (
            <ul className="lb-globe-list">
              {placedCountries.map((country) => (
                <li key={country.countryCode}>
                  <span className="lb-globe-list-flag" aria-hidden="true">{flagEmoji(country.countryCode)}</span>
                  <span className="lb-globe-list-name">{COUNTRY_COORDINATES[country.countryCode].name}</span>
                  <b>{country.count.toLocaleString()}</b>
                </li>
              ))}
            </ul>
          ) : (
            <p className="lb-globe-empty">{emptyText}</p>
          )}
        </div>
      </div>
    </section>
  );
}
