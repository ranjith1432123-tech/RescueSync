import type { Coordinates } from '../types/incident';

export interface GeolocationLookupResult {
  ok: boolean;
  coordinates: Coordinates | null;
  error?: string;
}

/**
 * Validates user-supplied or GPS coordinates without inventing values.
 */
export function validateCoordinates(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

/**
 * Requests current coordinates from the browser Geolocation API.
 * Never fabricates fallback coordinates when permission is denied or unavailable.
 */
export function captureBrowserLocation(timeoutMs: number = 8000): Promise<GeolocationLookupResult> {
  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    return Promise.resolve({
      ok: false,
      coordinates: null,
      error: 'Browser geolocation API is unavailable on this device.',
    });
  }

  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude, accuracy } = position.coords;
        if (!validateCoordinates(latitude, longitude)) {
          resolve({
            ok: false,
            coordinates: null,
            error: 'Received invalid GPS coordinates from device.',
          });
          return;
        }
        resolve({
          ok: true,
          coordinates: {
            lat: Number(latitude.toFixed(6)),
            lng: Number(longitude.toFixed(6)),
            accuracyMeters: Number.isFinite(accuracy) ? Math.round(accuracy) : null,
            capturedAt: new Date(position.timestamp || Date.now()).toISOString(),
            source: 'gps',
          },
        });
      },
      (err) => {
        resolve({
          ok: false,
          coordinates: null,
          error: err.message || 'Location permission denied or timed out.',
        });
      },
      {
        enableHighAccuracy: true,
        timeout: timeoutMs,
        maximumAge: 15000,
      },
    );
  });
}
