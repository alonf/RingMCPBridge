# Core HTTP Surface

**Feature**: `001-ring-mcp-bridge` | **Stage**: plan (Phase 1 design artifact) | **Date**: 2026-11-02

This lists every HTTP surface the cloud core serves in hybrid mode (H), and what changes in all-in-one mode (A). Citation keys are in `../data-model.md`; PT and CRP ids are the plan-time resolutions of 2026-11-02 in `../research.md`.

Only three paths are named in the workshop records: `/oauth` (the Issuer), `/livez` and `/readyz` (the Host). Every other surface is listed by its record name, with "not named" until its path is set at implement; a path set at implement is marked [P] with its task. The OAuth discovery paths are fixed by the protocols, not by a record decision, and are cited as such.

## Surfaces

| Surface | Path in the records | Served by | Called by | Authentication | Iteration | Source |
|---|---|---|---|---|---|---|
| MCP endpoint (Streamable HTTP; the 2026-07-28 era and the legacy era on one endpoint) | `/mcp` [P] (T024, DRIFT-001-42) | MCP Endpoint | agents; the channel shim | OAuth 2.1 bearer token from the Issuer; no anonymous access. From the iteration that first lists an Azure-hosted agent, such an agent may present an Entra token for the bridge's app from a listed managed identity (the owner's choice (b), DRIFT-001-43) | 001 (the shim's use: 002) | IA D1, AC IN3, AC B2, AC B14, SC2, SC4 |
| Listen stream | `GET /mcp` with `Accept: text/event-stream` in the earlier era. In the 2026-07-28 era, `subscriptions/listen` with `notifications.resourceSubscriptions` containing `ring://bridge/events` | MCP Endpoint; Delivery (its listen adapter) | authenticated clients that open a listen stream | the same bearer token; the shim holds `read` only | 002 | IA §Contracts by boundary (2), AC §Research verdicts, CD map v3 Delivery, SC2 |
| Issuer (OAuth 2.1 authorization server: CIMD or DCR for listed agents only; issue, refresh, revoke) | `/oauth` (node-oidc-provider's endpoints under it) | Issuer | agents; the shim (a static entry, PKCE) | owner consent through Entra | 001 (the shim's entry: 002) | CD §Every component and its job at lens open (Issuer), SC1, SC2 |
| OAuth discovery | the protected-resource metadata (RFC 9728, MCP authorization), at `/.well-known/oauth-protected-resource/mcp`, and the authorization-server metadata (RFC 8414): protocol-defined paths | MCP Endpoint; Issuer | agents | none | 001 | protocol; the content rules in SC §Evidence |
| Owner sign-in (Entra) return | `/sign-in/return` [P] (T027): the Issuer's sign-ins first, else the admin page's (T029, DRIFT-001-59) | Web, through the Security utility's Entra sign-in client | the owner's browser | Entra, the owner's organization identity; no client secret (a managed-identity federated credential) | 001 | SC1, FR-029, CD (Security utility), DO1 knock-on |
| Admin page | `/admin` [P], with `/admin/sign-in`, `/admin/sign-out`, `/admin/health` (the panel's poll), `/admin/enroll/approve`, `/admin/time-zone` (the home's time zone, DRIFT-001-81), `POST /admin/cameras` (camera settings and receiver approvals), `POST /admin/media/delete` (all cached camera media), `/admin/theme`, `/admin/app.css` and `/admin/app.js` (T029, DRIFT-001-59) | Web, calling Admin and Inquiry (never the tables) | the owner | a fresh Entra sign-in; risky actions need a sign-in under 5 minutes old plus a typed confirmation | 001 minimal, 003 camera and cache controls, 004 full | FR-039, FR-040, UX U1-U5, DS6, DA Option B |
| Confirm Away to Home | Private bridge confirm page linked from the pending request | Web, calling Control | Same owner as the prepared request | Fresh owner sign-in. GET shows the named household, source and requested modes, consequence and expiry. Only a same-owner, CSRF-protected POST can record approval. No PIN. | 004 | FR-023, FR-030 |
| Confirm Disarm page | not named | Web, calling Control (Safety, Command) | the owner, from the URL in an MRTR URL elicitation | a fresh Entra sign-in (`prompt=login`) by the same user (`sub`) who started the request. The URL holds no secret and is not pre-signed | 004 | FR-028, FR-041, IA D8 disarm table, SC1, UX |
| Clip links and event frame links | `GET /media/items/{id}?grant={grant}` [P], including single byte-range requests | Web, calling Media | the approved receiver identified by the grant | Each request requires the receiver’s own `media` bearer token, a current camera approval, and an unexpired grant bound to that receiver and item. | 003 | FR-018, IA §Rules 4, CD map v3 Web |
| `/livez` | `/livez` | Host | the platform's auto-heal | not recorded | 001 | OR3, DO knock-on (App Service), CD map v3 Host |
| `/readyz` | `/readyz` | Host | the platform's health check; the deploy smoke test | not recorded | 001 | OR3, DO knock-on, DO §CI/CD smoke test |
| Connector link (WSS upgrade) | not named | Connector Link and Ring Access, over the Link transport | the home connector | TLS (the core's certificate) plus a signed challenge at every hello; no OAuth (`connector-link.md`) | 001 | IA D1, SC2, CD X2 |

A legacy stream sends JSON-RPC `notifications/message` with logger `ring.event` and the event in `params.data`. A modern stream sends `notifications/resources/updated` with the event in `params._meta["ring/event"]`. Both use the public event shape, including the household and event IDs. Readers deduplicate by event ID and resume with their own `get_events` cursor after a disconnect. The endpoint rechecks the stream's bearer grant before forwarding a frame and closes the stream at token expiry.

Outbound, not routes: Delivery calls ChatGPT's MCP Events webhooks (002; IA §Contracts by boundary (3), AC IN5). Out-of-band alerts go from Azure Monitor to the owner by email and SMS (OR3). Neither is served by the core. The out-of-band heartbeat and home-offline alerts are 002 (DA Option B, part 2). Iteration 002 also alerts when the Ring session is lost or the oldest queued event exceeds five minutes (DRIFT-002-04). In 001 a lost Ring session shows on the admin page; from 002 it is also a HIGH health event (CRP 4).

## Health endpoints

| Endpoint | Reports | Source |
|---|---|---|
| `/livez` | the process and its event loop are alive | OR3 |
| `/readyz` | the database is reachable, the single-instance lease is held, and secrets are loaded. Without the lease there is no control (fail closed), and `/readyz` reports it | OR3, OR §Amendments, CD C6, FR-044 |

On App Service, `/readyz` is the health check (T030, DRIFT-001-62). With one instance, App Service never takes it out of rotation; an instance unhealthy for an hour is replaced. A hung process fails `/readyz` too, and App Service has no second probe path, so `/livez` is not probed there. A new container counts as started when it answers App Service's own `/robots933456.txt` ping (a 404 counts), so a switch-over is never gated on `/readyz`; no warm-up path is set. The deploy's smoke test calls `/readyz` and `get_health` (DO §CI/CD).

## OAuth content rules

These are recorded client needs. The discovery paths themselves come from the protocols.

| Rule | Source |
|---|---|
| Listed agents only; CIMD preferred, DCR as the fallback (DCR is deprecated in the 2026-07-28 era) | SC1, SC §Evidence |
| The authorization-server metadata advertises PKCE `S256` | SC §Evidence (ChatGPT) |
| For CIMD it advertises `client_id_metadata_document_supported: true` and `none` in `token_endpoint_auth_methods_supported` | SC §Evidence (Claude) |
| Access tokens last 1 hour. Refresh tokens rotate and end after 30 days unused or 90 days at most; a dead refresh token answers `invalid_grant`. A refresh token or code used twice, even at the same moment, ends its grant: every token from it is refused, and the owner links the agent again | FR-029, SC1, SC §Evidence, DRIFT-001-45 |
| Signing keys live in Key Vault, are rotated every 90 days by the Scheduler and Admin, and the old key is kept for checking | SC4, CD-A1 |
| Tokens and confirmations are bound to the owner's `sub` and the client | SC3 |
| Only the owner signs in: the ID token's object id (`oid`) must be the configured owner's, and every sign-in is refused while none is configured. The app registration also requires assignment, with only the owner assigned. The sign-in asks for `openid profile`, since Entra sends `oid` only with `profile` | the owner's choice (c), 2026-11-08 (DRIFT-001-39) |
| Every link sends the owner to their Entra sign-in: the Issuer reuses no session or grant of its own. It does not force new credentials (no `prompt=login`), so Entra may complete a link with no screen while the owner's browser holds a Microsoft session. Only the owner gets through either way. The admin and confirm pages do force them | FR-029, DRIFT-001-39, the owner's choice for read-only links, 2026-11-14 (DRIFT-001-76) |
| A CIMD agent is listed under its document's URL. The URL is checked before anything is fetched, and every redirect URI the document names must be listed for it. The library implements CIMD draft-02 | PT-18, DRIFT-001-39 |
| A DCR registration is accepted only when every redirect URI it names is listed for one agent, whose listed client id is then only a name. The match is made again on every use, so revoking or unlisting the agent ends the client | DRIFT-001-39 |
| What anonymous callers can make the Issuer store is bounded. New DCR registrations are limited per hour across the Issuer (`BRIDGE_REGISTRATIONS_PER_HOUR`, 10 by default [P]); over the limit, the answer is 429 `temporarily_unavailable` and a security event is logged. A registration the owner never links ends after 7 days [P]. Every record whose time is up is removed once the Issuer serves, then every hour | SC §T11, CP-17's review, DRIFT-001-61 |
| The token endpoint takes `none` or `private_key_jwt`: no client secret is issued or stored | SC4, DRIFT-001-39 |
| Tokens are for one resource, the MCP endpoint (RFC 8707), with `read` in iteration 001 and `media` added in iteration 003. The issuer grants requested scopes allowed for the listed client. Access tokens are opaque: the MCP endpoint checks each against its stored grant | FR-030, DRIFT-001-39 |
| `issuer-signing-keys` is `{"keys": [current, previous]}`: one or two private RSA JWKs for RS256 with distinct `kid`s, newest first. The Issuer signs with the first and publishes both; its cookie keys are derived from them | PT-03, PT-04, DRIFT-001-39 |

At `/mcp`, a missing or invalid token returns 401. Insufficient scope returns 403. Both challenges name the protected-resource metadata. Household read tools and event subscriptions require `read`. When media handoff is configured, a client with only `media` can POST to `/mcp` to initialize, list tools and call `share_event_media`. Iteration 004 also permits a read-only or media-only client to prepare and confirm Arm for an owned household. Authorize the bound action at both calls. Lights and Disarm require `control`; Away to Home additionally requires the verified owner decision. The event stream and event subscription methods still require `read`. While the Issuer cannot check tokens, the answer is 503 with `Retry-After`, so the agent keeps its token. The `Host` must be one of the core's names, and a request with an `Origin` header is refused [P].

An agent's authorization reaches the Issuer's interaction route (under `/oauth`), which starts the owner's Entra sign-in. Entra returns to the core's one sign-in return route, served by Web, which hands an Issuer sign-in back to the Issuer, with the browser's cookies, to finish the link (T029). The sign-in is bound to the browser that started the link by a cookie set when it was sent to Entra. A return in any other browser is refused before Entra's code is redeemed, and ends the link (DRIFT-001-40).

## Admin page sections

The admin page is server-rendered. All state is on the server, the health panel polls every 15 s, and the audit is paged and filtered on the server (UX U1, U3). It must work at three widths (a folded phone, an unfolded phone, a PC), keep page state when a phone is unfolded mid-task, default to dark with a light switch remembered per browser, and show every status as a word and an icon (FR-040, UX U1, U5).

| Section | What it does | Risky (fresh sign-in under 5 min plus a typed confirmation) | Iteration | Source |
|---|---|---|---|---|
| Health | the `get_health` data, refreshed every 15 s; "connector behind"; banners for home offline, Ring session lost and store down | no | 001 | FR-039, FR-040, UX U3, U4, OR carry-forward, CRP 4 |
| Enroll connector | shows the pending request's code to compare with the connector's log; approve | yes | 001 | SC2, UX U4, FR-032 |
| Agents | each agent's platform, scopes, last seen and control switch; revoke one; revoke all | revoke all: yes | 004 | FR-031, FR-039, UX layout |
| Cameras | per camera: media to agents, approved receiving services (one approval covers photos and clips), keep sound, battery cap per hour | no | 003 (FR-020 is in US3) | FR-019, FR-020, SC7, UX layout |
| Locations | shared locations off or read-only; the owners' agreement (who, date) recorded first | no | 004 | FR-036, SC7 C5 |
| Cached camera media | delete cached photos and clips for all households after typing `DELETE` | yes | 003 | FR-037, SC7 C6 |
| Data | event deletion and retention settings | yes | 004 | FR-037, SC7 C6, UX U4 |
| Audit | newest first, filter by kind and agent, paged on the server | no | 004 | FR-039, SC5, UX layout |
| Settings | disarm on or off (default off); set or change the PIN; the light auto-off default; links to each platform's training and memory settings | turning disarm on: yes; the PIN change needs a fresh sign-in | 004 | FR-027, FR-038, FR-039, CD-A1, UX layout |
| Clips | a player, only if spike S7 shows the agents' apps cannot play clips | no | not planned unless S7 says so | SC7, spec Edge Cases |

In 001, before the Agents section exists, the agent allowlist lives in Settings, seeded from deployment configuration (client identifiers, redirect URIs, scopes), and grants read only (PT-18).

## Confirm page (004)

The page appears only for disarm. It shows the signed-in user, which agent asks, the named household, monitoring state, a countdown and a protected PIN field. After fresh sign-in the owner selects **Confirm Disarm** to submit the dedicated bridge PIN and authorize that single request. A normal chat or voice message cannot submit the PIN. A protected in-call equivalent stays pending synthetic verification. The page answers in plain words (FR-028, FR-041, UX U4):

- disarmed;
- expired;
- already used;
- wrong PIN, with the tries left;
- locked for 15 minutes;
- home offline;
- outcome unknown (check the state).

The PIN never passes through the agent, the client or the model (FR-028).

## All-in-one mode (A)

| Surface | Mode A behaviour | Source |
|---|---|---|
| MCP endpoint | stdio, or an endpoint bound to localhost only; local MCP clients only | SC Lens 4 summary, AC IN2, FR-045 |
| Issuer, owner sign-in | none: mode A has no owner sign-in | spec Clarifications, spec Assumptions |
| Admin page | localhost only, opened with a one-time link printed at startup; risky actions need the typed confirmation. The link's path is not named | FR-039, FR-045, spec Clarifications |
| Confirm page | not served: disarm is never offered in mode A | FR-027, FR-045 |
| Home part enrollment | not served: the home part runs in the same process, linked in memory, and its key is approved at start | the owner's choice (i), DRIFT-001-53 |
| Connector link | in memory, with no socket: the same frames and order as over WSS, between the home part and the core in one process | CD map v3, DRIFT-001-49 |
| `/livez`, `/readyz` | not served: mode A serves stdio only, and its log goes to stderr | DRIFT-001-49, DRIFT-001-52 |

Mode A is wired by the same Host from 001 for development and CI (DA Option B). The one-time localhost admin link is US7 work, in iteration 004. How local clients authorize in mode A is carried to the iteration 004 plan (G14 in `../data-model.md`).
