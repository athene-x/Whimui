---
'@athene-x/whimui': patch
---

`./auth` adds `RevokedSessionStore` and a `store` option on `handleBackchannelLogout`, so revoked Keycloak sessions can live in a shared store (Redis, the database) that survives restarts and is seen by every instance. The default `memoryRevokedSessionStore` is the existing process-memory list, so `revokeKeycloakSession` and `isKeycloakSessionRevoked` behave as before. `revocationDeadline(ttlSeconds)` exposes the TTL check; the handler now runs it before reading the token, and a store failure propagates (no 200, no `onLogout`).
