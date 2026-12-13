import { makeRedirectUri, refreshAsync } from 'expo-auth-session';
import { Platform } from 'react-native';
import type { PlayedTrack, SpotifyAuth } from './types';

/**
 * Spotify integration (optional). Uses the Authorization Code + PKCE flow, which needs no
 * client secret and no backend: the app talks to Spotify directly and keeps the token on-device.
 * You need your own (free) Spotify developer app → Client ID, with the redirect URI below registered.
 */
export const SPOTIFY_DISCOVERY = {
  authorizationEndpoint: 'https://accounts.spotify.com/authorize',
  tokenEndpoint: 'https://accounts.spotify.com/api/token',
};
export const SPOTIFY_SCOPES = ['user-read-recently-played', 'user-read-currently-playing', 'user-read-private'];

export function spotifyRedirectUri() {
  if (Platform.OS === 'web') {
    // Spotify doesn't accept "localhost" redirect URIs: open the web app at http://127.0.0.1:8081 locally.
    return `${window.location.origin}/spotify-auth`;
  }
  return makeRedirectUri({ scheme: 'odo', path: 'spotify-auth' });
}

export async function validToken(
  auth: SpotifyAuth | undefined,
  clientId: string | undefined,
  save: (a: SpotifyAuth) => void,
): Promise<string | null> {
  if (!auth || !clientId) return null;
  if (auth.expiresAt - 60_000 > Date.now()) return auth.accessToken;
  if (!auth.refreshToken) return null;
  const r = await refreshAsync({ clientId, refreshToken: auth.refreshToken }, SPOTIFY_DISCOVERY);
  const next: SpotifyAuth = {
    ...auth,
    accessToken: r.accessToken,
    refreshToken: r.refreshToken ?? auth.refreshToken,
    expiresAt: Date.now() + (r.expiresIn ?? 3600) * 1000,
  };
  save(next);
  return next.accessToken;
}

async function api<T>(token: string, path: string): Promise<T | null> {
  const res = await fetch(`https://api.spotify.com/v1${path}`, { headers: { Authorization: `Bearer ${token}` } });
  if (res.status === 204) return null;
  if (!res.ok) throw new Error(`Spotify ${res.status}`);
  return res.json();
}

export async function fetchProfile(token: string) {
  return api<{ display_name?: string; id: string }>(token, '/me');
}

interface SpotifyTrack {
  id: string;
  name: string;
  artists: { name: string }[];
  album: { name: string; images: { url: string; width: number }[] };
  external_urls?: { spotify?: string };
  duration_ms: number;
}

const toPlayed = (t: SpotifyTrack, playedAt: string): PlayedTrack => ({
  id: t.id + playedAt,
  name: t.name,
  artists: t.artists.map((a) => a.name).join(', '),
  album: t.album.name,
  image: [...t.album.images].sort((a, b) => a.width - b.width).find((i) => i.width >= 64)?.url ?? t.album.images[0]?.url,
  playedAt,
  url: t.external_urls?.spotify,
});

/**
 * Songs played between start and end. Spotify's "recently played" lists a track once it was
 * played ≥30s, with played_at = when it finished; it keeps only the last 50 plays.
 */
export async function tracksBetween(token: string, startMs: number, endMs: number): Promise<PlayedTrack[]> {
  const res = await api<{ items: { track: SpotifyTrack; played_at: string }[] }>(
    token,
    `/me/player/recently-played?limit=50&after=${startMs}`,
  );
  const items = (res?.items ?? [])
    .filter((i) => {
      const t = new Date(i.played_at).getTime();
      return t >= startMs && t <= endMs + 5 * 60_000;
    })
    .map((i) => toPlayed(i.track, i.played_at));

  // Include the song playing when the journey ended (it isn't in "recently played" yet).
  if (Date.now() - endMs < 10 * 60_000) {
    try {
      const now = await api<{ item?: SpotifyTrack; is_playing: boolean; currently_playing_type: string }>(token, '/me/player/currently-playing');
      if (now?.item && now.currently_playing_type === 'track' && !items.some((i) => i.name === now.item!.name)) {
        items.push(toPlayed(now.item, new Date(endMs).toISOString()));
      }
    } catch {}
  }
  return items.sort((a, b) => a.playedAt.localeCompare(b.playedAt));
}
