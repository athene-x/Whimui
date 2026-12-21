const STORE_KEY = Symbol.for('whimui.revokedKeycloakSessions');
const PRUNE_THRESHOLD = 1000;

type Store = typeof globalThis & { [STORE_KEY]?: Map<string, number> };

const revokedUntil = ((globalThis as Store)[STORE_KEY] ??= new Map<string, number>());

/**
 * Where revoked Keycloak sessions are remembered. The app must read from the same store that
 * `handleBackchannelLogout` writes to. Use a shared store (Redis, the database) when the app
 * runs more than one instance or must keep revocations across restarts.
 */
export type RevokedSessionStore = {
  /**
   * Remembers `sid` as revoked until `until` (epoch milliseconds, already validated). When the
   * session is already revoked, keep the later deadline: a revocation is never shortened.
   */
  revoke: (sid: string, until: number) => void | Promise<void>;
  /** Whether `sid` is revoked now. */
  isRevoked: (sid: string) => boolean | Promise<boolean>;
};

/**
 * The default store: this process's memory, shared with `revokeKeycloakSession` and
 * `isKeycloakSessionRevoked`. Lost on restart and not seen by other instances.
 */
export const memoryRevokedSessionStore = {
  revoke: revokeUntil,
  isRevoked: isKeycloakSessionRevoked,
} satisfies RevokedSessionStore;

/** The epoch-millisecond deadline for a revocation TTL; throws `RangeError` for invalid TTLs. */
export function revocationDeadline(ttlSeconds: number): number {
  const until = Date.now() + ttlSeconds * 1000;
  if (!Number.isFinite(ttlSeconds) || ttlSeconds <= 0 || !Number.isFinite(until)) {
    throw new RangeError('Session revocation TTL must be a positive, finite number of seconds.');
  }
  return until;
}

/** Revokes a session in this process; repeated calls can extend, but never shorten, its TTL. */
export function revokeKeycloakSession(sid: string, ttlSeconds: number) {
  revokeUntil(sid, revocationDeadline(ttlSeconds));
}

export function isKeycloakSessionRevoked(sid: string): boolean {
  const until = revokedUntil.get(sid);
  if (until === undefined) return false;
  if (until > Date.now()) return true;

  revokedUntil.delete(sid);
  return false;
}

function revokeUntil(sid: string, until: number) {
  if (!Number.isFinite(until)) {
    throw new RangeError('Session revocation deadline must be a finite epoch-millisecond time.');
  }
  if (revokedUntil.size >= PRUNE_THRESHOLD) pruneExpired();
  revokedUntil.set(sid, Math.max(revokedUntil.get(sid) ?? 0, until));
}

function pruneExpired() {
  const now = Date.now();
  for (const [sid, until] of revokedUntil) {
    if (until <= now) revokedUntil.delete(sid);
  }
}
