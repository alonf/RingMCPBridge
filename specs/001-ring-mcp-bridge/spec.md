# Feature Specification: Ring MCP Bridge

**Feature Branch**: `001-ring-mcp-bridge`  
**Created**: 2026-11-01  
**Status**: Draft  
**Input**: User description: "I want to create an MCP bridge for all Ring API capabilities and maybe also other ways to talk to Ring, include door bells, video cameras and if possible ring alarm sensors and status. I want to have the ability to connect any AI agent and system that support MCP to ring, for data and event injestion and if possible for controlling ring device and settings."

**Lens-informed**: this spec is written from the ten closed design-workshop lenses and the product-domain record (see "Design Workshop Inputs" below). It states WHAT the bridge must do and WHY; HOW each part is built is recorded in the lens records and decided at plan.

## Product Context *(from the product-domain record, human-confirmed)*

- **Who it is for:** the primary user is the project's author, a Ring account owner who uses AI agents every day. Secondary users are other Ring owners who install the public, MIT-licensed open-source project and run it themselves. Each operator self-hosts.
- **The pain:** agents learn about events at home late (today through Ring notification emails that an agent reads). They get no device or sensor state and cannot act. Today's workaround is the Ring app by hand, voice-assistant announcements and those emails.
- **The job:** let any MCP-capable AI agent know what is happening at home (doorbell, motion, sensors, alarm, flood) in real time, reason about it, and act within safe limits.
- **People affected beyond the user:** the household (a wrong arm or disarm, a missed alert), owners of shared Ring locations (privacy and consent), visitors and passers-by on camera (privacy), and the Ring account itself (the risk of being blocked on the unofficial path).
- **Outcomes:** a high-priority event (flood, alarm, doorbell) reaches the agent without much delay from the bridge itself (SC-001), with a snapshot where one applies; the bridge runs a week without a manual re-login; every Disarm requires explicit owner approval, and an agent may arm automatically within the owner's authorization; a new open-source user reaches their first event within 15 minutes of cloning.
- **Non-goals for v1:** face recognition or identifying people; a hosted multi-user service; changing Ring settings (motion zones, schedules, notifications); two-way audio; continuous recording; panic or emergency dispatch; non-Ring devices; a built-in automation rules engine (vision, not v1).
- **Vision:** the home as a safe, queryable, event-driven MCP surface that any AI agent can use.

## Amendment for iteration 004 — 3 December 2026

Alon's decisions below are quoted from his timestamped messages. All times are Israel time (UTC+02:00) on 3 December.

| Time | Owner's words | Effect |
| --- | --- | --- |
| 00:24:36 | “we are talking about Camera lights, smart home lights are not part of Ring” | FR-022 limits light control to a supported Ring camera's built-in light. |
| 00:28:25 | “PIN just for DISARM” | The bridge PIN applies only to Disarm. |
| 01:22:31 | “he can either ask me or do it for me” | The agent can recognize a missed arming and ask or act. The example illustrates agent judgment. |
| 01:23:40 | “PIN and confirm is required for disarming” | Every Disarm needs the owner's explicit approval. At this point the owner also required a PIN. |
| 22:06:56 | “Yes, arm can be happened automatically, but disarm requires user approval and preferable a pin code” | FR-023 permits authorized automatic arming. Disarm approval remains mandatory. The 4 December clarification below resolves the PIN question. |

The 4 December clarifications establish automatic arming eligibility, notification timing, the exit delay and who assesses possible occupancy.

## Clarifications

### Session 2027-01-02

- **Alon, speed of HIGH alerts (SC-001).** “I do not so much care about the delay of Ring itself. We should not add too much delay”, then “yes” to the new limits. Only the bridge's own share decides whether SC-001 is met: at most 2 seconds at the 95th percentile, and never more than 5 seconds while the connection works. Ring's share is measured and reported. This replaces the limit of 10 seconds and the goal of 5 seconds from the device to the agent.

### Session 2026-12-14

- **Alon, undelivered Disarm lockout alerts.** “Agree” to less frequent retries after the lock expires, stopping on confirmed loss of ownership or after 30 days of unknown ownership, and retaining the undelivered outcome in the one-year security audit. A missing household alone does not confirm loss.

### Session 2026-12-07

- **01:08:58 Israel time (UTC+02:00), Alon, Arm Home while Away.** “Require confirmation for Away to Home”. The owner must explicitly approve this transition for the named household. The bridge must verify that the owner approved the named household and transition. Only Disarm requires the bridge PIN.

### Session 2026-12-04

- **16:37:02 Israel time (UTC+02:00), Alon, driving scenario.** After hearing which sensor triggered the alarm, the owner wants to request Disarm hands-free: “I tell it, OK, disarm the alarm. I can't get into a web site while driving”. The interaction must be usable without looking at or touching a screen. The later decision below sets the PIN requirement.
- **16:40:10 Israel time (UTC+02:00), Alon, existing Alexa workflow.** “it asks for a PIN, I give it and it does it.” Alon reports that he can choose a separate Alexa PIN or reuse his Ring alarm PIN. This is a reference for the hands-free interaction. This example preceded the PIN decision below.
- **16:41:18 Israel time (UTC+02:00), Alon, proposed PIN setup.** “Maybe in the Ring MCP management page we will set a specific PIN for the disarming”. FR-039 already provides owner-only PIN setup and change. The proposed credential is specific to bridge Disarm. The owner subsequently confirmed the per-request rule below.
- **16:56:44 Israel time (UTC+02:00), Alon, Disarm authorization.** “Require the bridge PIN every time, in Dot on a voice call, I will give it verbaly or in typing”. Every Disarm requires explicit owner approval and the dedicated bridge PIN for that request. The desired Dot experience supports spoken or typed PIN entry during the call. A protected Dot input path satisfying FR-028 remains to be verified.
- **18:28:11 Israel time (UTC+02:00), Alon, automatic arming.** “Anyway connecting an MCP to an agent requires a login, so I think having an agent connected is enough to let it approve”. The owner wants to rely on the signed-in connection without a second automatic-arming enrollment. FR-030 currently distinguishes control, read and media permissions. The subsequent answer settles the scope exception.
- **18:32:39 Israel time (UTC+02:00), Alon, arming eligibility.** “Any signed-in connection may arm, including media-only”. A valid signed-in MCP connection is sufficient client authorization to arm an owned household in Home or Away mode, including automatic arming. No additional control grant or arming enrollment is required. Shared households remain read-only.
- **18:56:38 Israel time (UTC+02:00), Alon, automatic arming notifications.** “Both before and after”. Notify the owner before sending an automatic arming command and afterwards with the outcome defined in FR-024.
- **19:20:13 Israel time (UTC+02:00), Alon, exit delay.** “Anyway the arming takes time, I thin 30 seconds, so why do we need another delay?” The bridge can send the first notice and issue the command without adding its own countdown. This proposal leaves no guaranteed opportunity to cancel before dispatch. Ring applies the exit delay configured for the selected mode. The owner's actual setting has not been verified.
- **19:42:04 Israel time (UTC+02:00), Alon, automatic arming delay.** “Use only Ring’s exit delay”. After the advance notice, send the authorized arming command without a bridge countdown or cancellation window. Ring applies its configured exit delay for the requested mode.
- **19:51:14 Israel time (UTC+02:00), Alon, occupancy and professional monitoring.** “No, I leave it to the agent, it is not the responsibility to the MCP bridge”. The agent decides whether to request Arm Away or ask the owner when someone may still be home, including when professional monitoring is on. The bridge reports the monitoring state during preparation. It does not infer occupancy or require extra confirmation on that basis.
- **19:53:19 Israel time (UTC+02:00), Alon, failed advance notice.** “Arm even if the notice fails”. The bridge must attempt the advance notice. Failure of that attempt does not block an otherwise authorized arming command. The bridge must still attempt the outcome notice.

### Session 2026-11-01

- Q: How do other users connect cloud agents (ChatGPT including the dot, Claude), and what does all-in-one mode offer? → A: Option H. Other users who want cloud agents deploy hybrid on their own cloud subscription with the project's infrastructure code and README. All-in-one mode stays local-only: arm and lights are off by default and switched on only in configuration, disarm is never offered, and the admin page is served on localhost and opened with a one-time link printed at startup.
- Q: Is the monthly cost criterion (SC-011) an estimate or a pass/fail ceiling? → A: A ceiling of $30 a month for the author's deployment, checked on the bill in the pilot; about $23 stays the expected figure.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Ask about the home right now (Priority: P1)

An agent asks the bridge what is going on at home and gets one honest, compact answer: the alarm mode, which contacts are open, where there is motion, which devices are offline, which batteries are low, and whether the bridge itself is healthy. It can drill into a device list, one device, recent motion, Ring's own history, or the bridge's health. Every answer says when it was true, and old data is never passed off as current.

**Why this priority**: knowing the current state is the foundation for everything else, and it is useful on its own even before events and control exist.

**Independent Test**: with a simulated home of about 100 devices, ask for the overview, filtered device lists, one device, motion in the last N minutes and health. Check the content, the freshness markers and the reply size.

**Acceptance Scenarios**:

1. **Given** a home with an alarm, contact and motion sensors, cameras and doorbells, **When** an agent asks for the overview, **Then** it receives the alarm mode, open contacts, active motion, offline devices, low batteries and bridge health in one reply of at most about 8,000 tokens, stamped with the time it was true in UTC and in the location's time zone.
2. **Given** the connection to Ring has been lost for 3 minutes, **When** an agent asks for any state, **Then** the reply returns the last known state, marked stale with the time it became stale, and never presents it as current.
3. **Given** a device named in Hebrew, **When** an agent lists devices, **Then** the name is returned as written, together with its type, room, battery level, power mode and online status.
4. **Given** motion sensors that fired while the alarm was disarmed, **When** an agent asks for motion in the last 15 minutes, **Then** it receives the recorded motion, the rooms active now and an occupancy summary.
5. **Given** a sensor battery that drops to or below the configured threshold (default 20%), **When** the level is read, **Then** one battery alert is raised for that crossing, and the sensor appears in the periodic battery digest.

---

### User Story 2 - Hear about important events in real time, with nothing lost (Priority: P1)

When a flood sensor fires, the alarm triggers, the doorbell rings, or a door opens while the home is armed, every connected agent is told within seconds. Agents can also read the event log from where they left off, so nothing is missed across disconnects or restarts. Each agent decides which lower-priority events it wants pushed.

**Why this priority**: late alerts are the core pain. The durable log is what makes the push trustworthy.

**Independent Test**: inject synthetic events of each priority into a simulated home with two connected agent clients. Measure the time inside the bridge. Kill and restart the bridge mid-stream, then read the log from a saved cursor.

**Acceptance Scenarios**:

1. **Given** the home is armed Away and two agents are connected, **When** a contact sensor opens, **Then** both agents receive one HIGH event with a unique event id, the device and room, and a one-line summary. The bridge's own processing takes at most 0.5 s (95th percentile).
2. **Given** an agent saved its cursor and then disconnected, **When** it reads events after that cursor, **Then** it receives every event since, in order, with none skipped, and a cursor for the next read.
3. **Given** the bridge restarts while events keep arriving, **When** agents reconnect and read from their cursors, **Then** no event is missing and no event appears twice, beyond repeats that carry the same event id.
4. **Given** motion while disarmed (not pushed by default), **When** an agent opts in for that sensor, **Then** that agent alone starts receiving those motion events.
5. **Given** events that reach the bridge late (recovered after a gap, or held at home for more than 2 minutes), **When** they are stored, **Then** each is readable with a late marker and keeps its priority. Instead of pushing them one by one, the bridge pushes one recovery summary with the count, the time range, the sequence range and the highest priority among them.
6. **Given** the connection to Ring is down for more than 2 minutes, **When** that threshold passes, **Then** every agent receives a HIGH health event, and a recovery event when the connection returns.
7. **Given** a snapshot is being captured for an event, **When** the event is ready to push, **Then** it is pushed without waiting for the snapshot. A frame link is attached only if one was already captured.

---

### User Story 3 - See what a camera sees (Priority: P2)

An agent asks for the latest frame from a camera, a short burst of frames, or the clip of an event, so it can describe what is happening (for example, who is at the door). The bridge protects battery cameras from being drained, and the owner decides per camera whether agents may see its media at all.

**Why this priority**: images turn an alert into understanding, but state and events must come first.

**Independent Test**: with fixed test images and short test clips standing in for cameras, request frames (cached and fresh), bursts and clips, including over the battery-camera cap and on a camera with media switched off.

**Acceptance Scenarios**:

1. **Given** a camera with media allowed, **When** an agent asks for a frame no older than 60 s, **Then** it receives one image of at most 1280 px on its longest edge, in the camera's own proportions, with when it was taken, its age and where it came from (cached, event, forced or live).
2. **Given** a battery camera that has reached its hourly cap of fresh frames, **When** an agent asks for a fresh frame, **Then** the request is refused with a battery-guard error that points to the cached frame.
3. **Given** an event with a recorded clip, **When** an agent asks for the clip, **Then** it receives a link the agent reads using its own authorization, plus a few key frames the model can see. There is no public or pre-signed link. With one camera approval for a service, the agent can share both a selected photo and a selected clip. The service fetches each with its own identity and an item-specific grant.
4. **Given** the owner switched off media for a camera, **When** an agent asks for its frame or clip, **Then** no media is returned.
5. **Given** a receiving service that the owner marked as an external service and approved for a camera, **When** an agent shares an event photo of that camera with it, **Then** the service can fetch a larger photo with its own identity and the item's grant. No agent receives that photo at the larger size, inline or by link. If the owner removes the mark or the approval, the service can no longer fetch it.

---

### User Story 4 - Arm the alarm or switch a light, safely (Priority: P2)

An agent asks to arm the alarm (Home or Away) or to switch a supported Ring camera's built-in light on or off, optionally with an automatic switch-off time. The bridge first says exactly what will happen, including the consequence (for example, that after the exit delay any opened contact sounds the alarm, and whether professional monitoring is on). An authorized agent may arm automatically without asking on each occasion. Individually requested arming and camera-light actions use explicit confirmation. Every action and confirmation is audited.

**Why this priority**: control is valuable but risky; it comes after the read and event paths are proven.

**Independent Test**: exercise confirmed arming, authorized automatic arming and confirmed camera-light actions against the simulated home, including expired, reused and foreign confirmations, a timeout, and a refusal by Ring.

**Acceptance Scenarios**:

1. **Given** an agent asks for individually confirmed arming in Away mode, **When** it prepares the action, **Then** it receives a plain description of what will happen and the consequence, plus a one-time confirmation valid for 2 minutes, bound to that user, that client and that exact plan.
2. **Given** a valid confirmation, **When** the human confirms (in the client, or by the agent after showing the summary), **Then** the action runs exactly once, and the reply states its outcome (done, not done or unknown).
3. **Given** a confirmation that has expired, was already used, or belongs to another client, **When** it is used, **Then** nothing runs, and the reply says the confirmation is invalid.
4. **Given** an action that does not finish within 60 s, **When** the deadline passes, **Then** the outcome is reported as unknown, the action is never retried automatically, and the agent is told to check the state first.
5. **Given** a supported Ring camera's built-in light switched on with a 10-minute auto-off, **When** 10 minutes pass, **Then** the light is switched off, and both steps appear in the audit.
6. **Given** an owned household and a valid signed-in MCP connection with only media or read scope, **When** the agent requests Arm Home or Arm Away and the existing bridge control checks pass, **Then** the bridge must attempt the advance notice and may then send the prepared command once without an extra countdown, control grant or per-request confirmation. A failed advance notice does not block the command. The bridge must audit the outcome and attempt the outcome notice, including an unknown outcome on timeout. An unauthenticated request or a request to arm a shared household is refused.
   - If professional monitoring is on and occupancy is uncertain, the agent decides whether to request Arm Away. Occupancy uncertainty alone must not trigger an extra bridge confirmation.
7. **Given** a target without a supported built-in Ring camera light, **When** an agent requests light control, **Then** the bridge refuses before sending a command.

---

### User Story 5 - Disarm only with explicit owner approval (Priority: P3)

Disarm exists in v1 but is off by default. When the owner turns it on, an agent may ask to disarm only from a client that supports the current MCP protocol's human-input flow. After fresh sign-in the owner explicitly approves the specific Disarm and supplies the dedicated bridge PIN each time. The private bridge confirmation page supports typed entry. The owner also wants spoken or typed entry during a Dot call, with hands-free spoken entry while driving. Dot support requires verification that the PIN stays outside the agent, model and conversation transcript.

**Why this priority**: Ring enforces no PIN for disarm, so a mistaken disarm is the highest-impact risk. It ships last, switched off, behind the strongest gate.

**Independent Test**: with disarm off, any disarm request is refused. With disarm on, run the full flow on a supporting client and a refused flow on a legacy client, then enter wrong PINs until the lock engages, and restart during the lock.

**Acceptance Scenarios**:

1. **Given** disarm is switched off, **When** any agent asks to disarm, **Then** the request is refused with "action disabled".
2. **Given** disarm is on and the client lacks the current protocol's human-input flow, **When** it asks to disarm, **Then** the request is refused with "action disabled".
3. **Given** disarm is on and the client supports it, **When** the agent asks to disarm, **Then** the bridge identifies the specific request to the same freshly signed-in owner, including its expiry, and requires explicit approval and the dedicated bridge PIN through protected input. The private page shows a countdown. A hands-free Dot flow must convey the request without requiring the owner to look at a screen. Only then does the disarm run.
4. **Given** 5 wrong PIN entries, **When** the fifth fails, **Then** disarm is locked for 15 minutes and a HIGH event is raised. The tries and the lock survive a restart.
5. **Given** a pending disarm when the bridge restarts, **When** it comes back, **Then** the pending disarm is cancelled.
6. **Given** an owner already approved a previous Disarm, **When** another Disarm is requested, **Then** the bridge requires explicit approval and a valid bridge PIN again before sending that command. Missing or incorrect PIN entry leaves the alarm untouched.

---

### User Story 6 - The owner runs and protects the bridge (Priority: P2)

The owner sets the bridge up once (connects the home part, sets the PIN, decides which agents get which rights), glances at its health daily, and handles incidents: revoking one agent or all of them, and deleting cached media now. If the bridge itself dies, the owner hears about it out of band.

**Why this priority**: unattended operation and the ability to cut access fast are what make the bridge safe to leave running.

**Independent Test**: on the admin page, enroll the home part with a one-time code, set the PIN, grant and revoke agent rights, delete cached media, and view the audit. Stop the bridge's heartbeat and check that an out-of-band alert arrives.

**Acceptance Scenarios**:

1. **Given** a new installation, **When** the owner enrolls the home part with the one-time code shown on the admin page, **Then** the home part is trusted, and any earlier enrollment is revoked.
2. **Given** a suspected compromise, **When** the owner chooses "revoke all" (after a sign-in less than 5 minutes old and a typed confirmation), **Then** every agent's access ends at once, and the action is audited.
3. **Given** the bridge has sent no heartbeat for 10 minutes, or the home has been offline for more than 10 minutes, **When** the condition holds, **Then** the owner receives an email and an SMS.
4. **Given** the owner opens the admin page on a folded phone, an unfolded phone and a PC, **When** the page loads, **Then** the layout fits each width, every status shows as a word and an icon (never colour alone), and dark and light themes both work.

---

### User Story 7 - An open-source user runs it at home (Priority: P3)

Another Ring owner clones the public project and runs it in one of two ways. In all-in-one mode it runs entirely on one machine at home, with no cloud, and serves local MCP clients only. In hybrid mode the owner deploys it on their own cloud subscription with the same infrastructure code and README as the author's deployment, so cloud agents such as ChatGPT (including the dot) and Claude can connect, with the same tools, events and controls as the author's deployment.

**Why this priority**: open-source reach is a goal, but the author's pilot comes first.

**Independent Test**: follow the README on a clean machine, from clone to the first event seen by a local MCP client in all-in-one mode, and time it. Then deploy hybrid from the README into an empty cloud subscription and connect a cloud agent.

**Acceptance Scenarios**:

1. **Given** a clean machine and a Ring account, **When** a user follows the README for all-in-one mode, **Then** an MCP client receives its first event within 15 minutes of cloning.
2. **Given** all-in-one mode, **When** a local MCP client exercises reads, events and media, **Then** they behave as in the author's deployment.
3. **Given** all-in-one mode with default configuration, **When** a local agent asks to arm or switch a light, **Then** the request is refused with "action disabled". After the owner switches control on in configuration, the same request follows the applicable authorization steps in FR-023. Disarm is always refused with "action disabled" in this mode.
4. **Given** all-in-one mode, **When** the bridge starts, **Then** it prints a one-time link that opens the admin page, which is served on localhost only.
5. **Given** a user with their own cloud subscription, **When** they deploy hybrid by following the README, **Then** cloud agents such as ChatGPT and Claude can connect and sign in as in the author's deployment.

---

### User Story 8 - Events from shared Ring households (Priority P3)

Ring sharing grants the account read access. For each household the user can select push, store only, or drop by sensor type or individual camera and event kind. Shared homes are read-only and media is off by default.

**Acceptance scenarios**

1. A fresh installation drops shared camera and doorbell events and stores shared sensor events for later queries. This includes water alarms raised by a flood sensor.
2. Shared alarm-panel events and alarm status follow the owned-home rules. A triggered alarm can push, and the current mode can be queried.
3. Every event from a multi-household account identifies its source household in both queries and notifications. A single-household account may omit the label.
4. The bridge refuses requests to control a shared household.

---

### Edge Cases

- **The home part goes offline mid-command:** in-flight commands fail with outcome unknown and are never retried; reads degrade to stale; control and media report that the home is offline, with a retry time.
- **Ring blocks or rate-limits the bridge** (for example a firewall 406): reported as Ring unavailable, with backoff. After 5 failures, calls to Ring pause and are probed once a minute.
- **The Ring session expires or needs a new login:** a HIGH health event is raised. The owner is told on the admin page and out of band. A lost Ring session needs the owner to log in to Ring again (including 2FA); the bridge never does it for them.
- **Arming with open contacts:** whether Ring refuses or bypasses them is a pilot check. The prepare step states what Ring will do.
- **Two agents use the same confirmation:** only the client it was issued to can use it, and only once.
- **The bridge's own store is down:** reads fail with a retryable "bridge unavailable" error rather than stale data (stale applies only to the home link). Control stops, because the single-instance guarantee cannot be held.
- **A second bridge instance starts:** only the instance holding the single-instance lease may act; without the lease there is no control (fail closed).
- **A device's name or an event's text contains instructions:** the content is treated as untrusted data, and the bridge and its tool descriptions say so.
- **Events arrive out of order or twice:** order is set by the per-location sequence, and repeats are recognised by event id.
- **Clocks drift between the home part and the cloud part:** late-event age is measured from the time the home part received the event (clocks assumed time-synced; checked in the pilot).
- **Motion detectors may not report while disarmed,** and their re-trigger cooldown is unknown: verified in the pilot.
- **An MCP client cannot play a video clip:** the key frames ensure the model always sees something. An admin-page clip player is added only if the clip spike (S7) shows it is needed.

## Requirements *(mandatory)*

### Functional Requirements

**Inquiry (state)**

- **FR-001**: The system MUST return a one-reply overview per location: alarm mode, open contacts, active motion, offline devices, low batteries and bridge health, at most about 8,000 tokens for a home of about 100 devices.
- **FR-002**: The system MUST list devices with id, name (in any language), type, room, battery level, power mode and online status, filterable by kind and room, and MUST return the full state of a single device.
- **FR-003**: The system MUST always record motion, whatever the alarm mode, and MUST answer motion queries: motion in the last N minutes, rooms active now, and an occupancy summary.
- **FR-004**: The system MUST return Ring's history for a device or a location over a time range, including the bridge's own control entries.
- **FR-005**: The system MUST report its own health: the home link, the Ring session, push reception, the last event received, and since when data has been stale.
- **FR-006**: Every reply MUST state when its data was true, in UTC and in the location's time zone, and its freshness (live, cached or stale, with the time it became stale). Reads MUST return the last known state marked stale when the home link is down, and MUST fail with a retryable "bridge unavailable" error when the bridge's own store is down.
- **FR-007**: The system MUST raise a sensor battery alert when a level drops to or below a configurable threshold (default 20%, set globally and per device) or when Ring flags the battery as low, once per device per crossing, and MUST send a periodic battery digest.

**Events**

- **FR-008**: The system MUST record every event in a durable log, ordered per location, with a unique event id, and MUST keep events for 30 days.
- **FR-009**: The system MUST assign priorities by policy data, not code:
  - HIGH: flood, alarm triggered, doorbell, a contact while armed, motion while armed, Ring connection lost;
  - MEDIUM: a contact while disarmed, camera motion with a person;
  - not pushed by default (still recorded and queryable): motion while disarmed, other camera motion.
- **FR-010**: The system MUST push HIGH and MEDIUM events in real time to every connected agent client, at least once, deduplicated by event id. Each client MUST be able to set which sensors and priorities it receives (opt-ins for events not pushed by default).
- **FR-011**: The system MUST let an agent read events after a cursor, with filters and a next cursor. The cursor MUST never skip and MUST survive restarts. The log is the source of truth, and push is a hint.
- **FR-012**: The system MUST deliver push both to clients on the current MCP protocol version and to clients on the earlier version, including a local relay that brings events to a desktop coding agent.
- **FR-013**: The system MUST store events that arrive late (recovered after a gap of up to 24 hours, held at home for more than 2 minutes, or reported by a signed Ring callback more than 3 minutes after they happened) with a late marker and their priority. It MUST NOT push them one by one, and MUST instead push one recovery summary with the count, the time range, the sequence range and the highest priority among them.
- **FR-014**: The system MUST never delay an event for a snapshot. An event carries a frame link only if a frame was already captured.
- **FR-015**: The system MUST raise a HIGH health event when the Ring connection is down for more than 2 minutes, and a recovery event when it returns.

**Media**

- **FR-016**: The system MUST return a single camera frame (an image of at most 1280 px on its longest edge) with when it was taken, its age and its source (forced, cached, event or live), honouring a requested maximum age or a request for a fresh frame. Every photo an agent receives, inline or by link, MUST stay within that limit. A larger event photo MUST go only to a service that the owner marked as an external service and approved for that camera (FR-020), through the item grant of FR-018. A receiver without that mark counts as an agent. Event photos MUST keep the camera's own proportions. If the camera does not state them, the bridge asks for 1280 by 720.
- **FR-017**: The system MUST return a burst of 5 to 8 frames from one short live session.
- **FR-018**: The system MUST return a short clip (of an event, or N seconds live) as an authenticated link, plus a few key frames. The requesting agent MUST use its own authorization. To share selected media, it MAY request a short-lived grant bound to that item and a service approved under FR-020. The receiving service MUST authenticate as itself. It MUST never issue public or pre-signed links.
- **FR-019**: The system MUST cap fresh frames and live sessions on battery cameras per hour (configurable), MUST never start live view on a battery camera unprompted, and MUST point to the cached frame when the cap is reached.
- **FR-020**: The owner MUST be able to switch agent access to media on or off per camera. In household settings, one owner approval per camera and receiving service MUST cover both photos and video clips. A new service or camera requires its own approval. Clips keep the sound Ring recorded unless a per-camera switch drops it.
- **FR-021**: The system MUST keep cached frames and clips for 7 days by default (configurable).

**Control**

- **FR-022**: The v1 control actions MUST be: arm Home, arm Away, a supported Ring camera's built-in light on or off (with an optional auto-off time), and disarm (see FR-027). The system MUST NOT offer sirens, panic or emergency dispatch, or changes to Ring settings in v1.
- **FR-023**: Every control action MUST be prepared first. The prepare step states what will happen and its consequence (for arming: the exit-delay rule and the monitoring state) and identifies the exact action. Any signed-in MCP connection, including one with only read or media scope, MAY request automatic arming of an owned household without individual confirmation, subject to the existing household, configuration and single-instance checks. For interactive and automatic Arm Home, the bridge MUST bind the household, source mode and requested mode at prepare, recheck at confirmation and verify fresh mode at the connector immediately before dispatch. A changed, unknown or stale source mode invalidates the plan. If the household is Away, the bridge MUST obtain the owner's explicit confirmation of the Away to Home transition for that household. The agent decides whether to request Arm Away when someone may still be home. Even with professional monitoring on, the bridge MUST NOT infer occupancy or impose an additional confirmation because of possible occupancy. For automatic arming the bridge MUST attempt to notify the owner before sending the command. A failed notice MUST NOT block otherwise authorized arming. The bridge MUST also attempt to notify the owner of the FR-024 outcome. It MUST use only Ring's configured exit delay for the requested mode and MUST NOT add a pre-dispatch cancellation window. Every Disarm and camera-light request, and each individually confirmed arm request, MUST have the owner's approval for that action. For these requests the bridge issues a one-time confirmation that is valid for 2 minutes and bound to the user, the client and the exact plan. For Away to Home, the bridge MUST verify an explicit response attributable to the owner independently of the agent. If the client cannot provide one, the owner confirms on the authenticated private bridge page. An agent-held token alone cannot authorize this transition. Other interactive Arm and light requests retain their existing confirmation flow. Disarm follows FR-027 and FR-028.
- **FR-024**: Each command MUST run at most once, under a unique command id. It MUST never be retried automatically, and MUST report its outcome as done, not done or unknown (unknown on timeout, after a 60-second deadline).
- **FR-025**: The system MUST refuse control when the confirmation is invalid (expired, used or from another client), when the action is switched off in configuration, or when the single-instance guarantee is not held (fail closed).
- **FR-026**: The system MUST enforce configurable per-agent rate limits (defaults: control 20 an hour, counted on confirm; reads 600 an hour; fresh frames and bursts 60 an hour; clips 20 an hour). It MUST also limit its outgoing calls to Ring through one shared limiter with backoff, with no polling bursts.

**Disarm**

- **FR-027**: Disarm MUST be off by default. When it is on, it MUST be offered only to clients that support the current MCP protocol's multi-round human-input flow with a protected confirmation path meeting FR-028 (the private bridge page, or a verified in-call equivalent). Every other client MUST receive "action disabled". In all-in-one mode disarm MUST never be offered (FR-045).
- **FR-028**: Every Disarm MUST have the owner's explicit approval after fresh sign-in. The same owner who started the request MUST supply the dedicated bridge Disarm PIN for that request through protected input. The bridge's private confirmation page is one such entry point. Any spoken or typed input during a Dot call MUST preserve the same separation from the agent, model, MCP tool arguments and conversation transcript. The PIN MUST be stored only as a slow one-way hash. Five wrong tries MUST lock disarm for 15 minutes and raise a HIGH event, and the tries and the lock MUST survive restarts. A pending disarm MUST be cancelled on restart.
  - For a pending HIGH lockout notice, the bridge MUST reduce delivery retries after the lock expires. It MUST stop on confirmed loss of ownership or when ownership remains unknown 30 days after lockout. It MUST record the undelivered outcome in the one-year security audit before removing the notice. The timeout applies only to unknown ownership. Publish only to an owned household.

**Access and security**

- **FR-029**: Remote agents MUST authenticate through MCP's standard authorization, with the bridge as its own issuer and only listed agent clients allowed. The human MUST sign in with their organization identity. Access lasts 1 hour; refresh rotates and ends after 30 days unused or 90 days at most.
- **FR-030**: The system MUST grant the scopes read, media and control per client, and configuration switches MUST override scopes. Arm Home and Arm Away are exceptions to the control-scope requirement: any valid signed-in MCP connection is eligible to arm an owned household. All callers remain subject to the Away to Home confirmation in FR-023. This grants no other control capability. Defaults: control for the chosen chat and coding agents; read-only for the local desktop relay; read and media for cloud-hosted agents acting under their own identity.
- **FR-031**: The owner MUST be able to revoke one client or all clients at once.
- **FR-032**: The Ring login token, push credentials and the home part's key MUST stay only at home, encrypted at rest, and MUST never appear in any reply, log or tool. The home part MUST only connect out. It MUST enroll with its own key pair and a one-time code checked by the owner, and a new enrollment MUST revoke the old one (one home part per Ring account).
- **FR-033**: The system MUST treat Ring-sourced text (device names, event text) and image content as untrusted data, MUST never act on instructions found in them, and MUST mark them as untrusted in its tool descriptions and schemas.
- **FR-034**: Logs MUST carry identifiers, never content: no tokens, PIN, keys or images.
- **FR-035**: The system MUST keep a tamper-evident audit of every control action, confirmation, media access, security event and configuration change, with a write-once copy. Control and media-access entries are kept for 90 days, and security and configuration entries for 1 year. All-in-one mode keeps the tamper-evident chain but has no write-once copy (FR-045).

**Privacy and compliance**

- **FR-036**: Ring sharing grants read-only access to the shared household. By default the bridge MUST drop camera events, store sensor events without pushing them, and handle alarm status and alarm-panel events as in an owned household. Stored events MUST be queryable by household. Each event in a multi-household account MUST carry the source household name or identity. Shared media remains off by default.
- **FR-037**: The owner MUST be able to delete cached media and events now.
- **FR-038**: The project MUST state that it is unofficial and not affiliated with Ring or Amazon, MUST use no Ring logo, MUST point users to the agent platforms' training and memory settings, MUST ship under the MIT license with secure defaults and a security policy, and MUST send no telemetry.

**Administration pages**

- **FR-039**: The system MUST serve an admin page, for the owner only and behind a fresh sign-in. It covers first setup (enroll the home part, set or change the PIN, agent rights), a health view refreshed every 15 seconds, incident actions (revoke one or all, delete now) and a paged, filtered audit view. Risky actions MUST need a sign-in less than 5 minutes old plus a typed confirmation. In all-in-one mode the admin page is reached through a one-time localhost link instead of a sign-in, and risky actions need the typed confirmation (FR-045).
- **FR-040**: The admin and confirm pages MUST work at three widths (a folded phone, an unfolded phone, a PC), keep page state when a phone is unfolded mid-task, default to a dark theme with a light switch remembered per browser, show every status as a word and an icon, support keyboard use with readable contrast, and show banners with what to do when the home is offline, the Ring session is lost or the store is down. English only in v1.
- **FR-041**: The confirm page MUST show a countdown and a plain description of the action and its reasons.

**Operations and resilience**

- **FR-042**: The system MUST run at least 7 days unattended without a manual Ring re-login. It MUST reconnect within 60 seconds of a link or push drop, with growing delays (1 to 30 seconds, randomised). It MUST resend unacknowledged events from home after 10 seconds, and after a gap MUST catch up Ring's history (up to 24 hours) through the shared Ring limiter.
- **FR-043**: The system MUST alert the owner out of band, by email and SMS, when no heartbeat is seen for 10 minutes, the home is offline for more than 10 minutes, the Ring session is lost, the audit chain does not match, or the audit's write-once copy is more than 1 hour behind. These out-of-band alerts apply to hybrid mode; all-in-one mode has no outside watcher (FR-045).
- **FR-044**: The system MUST guarantee a single active instance per Ring account. An instance that cannot hold the guarantee MUST NOT control anything.
- **FR-045**: The same product MUST run in two modes: hybrid (a cloud part that serves agents, plus a home part that alone talks to Ring) and all-in-one (one machine at home, serving local MCP clients only). Any owner MUST be able to deploy hybrid on their own cloud subscription with the project's infrastructure code and README. In all-in-one mode:
  - arm and lights MUST be off by default and switched on only in configuration; when on, they use the applicable control authorization steps in FR-023 (FR-023 to FR-025);
  - disarm MUST never be offered;
  - the admin page MUST be served on localhost only and opened with a one-time link printed at startup, and risky admin actions MUST need a typed confirmation;
  - the out-of-band alerts (FR-043) and the audit's write-once copy (FR-035) are not provided, because the home machine cannot report its own outage and there is no cloud store.
- **FR-046**: The tool list is the public contract and MUST change only additively: a tool is deprecated before removal. The link between the home part and the cloud part MUST be versioned, and the cloud part MUST accept the current and the previous version.
- **FR-047**: The system MUST publish its public contract (tool inputs and outputs, the event shape) as machine-readable schemas.
- **FR-048**: Tool input schemas MUST be flat (enums and optional fields, no alternatives or nullable unions), so that every target client can use them.

### Traceability & Governance Requirements *(mandatory)*

- **TG-001**: Each user story MUST map to one or more functional requirements.
- **TG-002**: Each requirement MUST identify expected owner role(s).
- **TG-003**: Each requirement MUST identify intended iteration or delivery
  window.
- **TG-004**: Any known spec/implementation conflict MUST include an explicit
  reconciliation path.

**Traceability map** (owner roles: *Implementer* is the coding agent that builds it, reviewed by the chosen reviewer host; *Owner* is the author, who verifies in the pilot. Delivery windows are named here and set into iterations at plan.)

| Story | Requirements | Owner roles | Delivery window |
|---|---|---|---|
| US1 Ask about the home | FR-001-FR-007, FR-033, FR-034, FR-047, FR-048 | Implementer; Owner (pilot, read-only) | v1 MVP |
| US2 Real-time events | FR-008-FR-015, FR-042, FR-044, FR-046 | Implementer; Owner (pilot latency log) | v1 MVP |
| US3 Camera media | FR-016-FR-021, FR-026 | Implementer; Owner (pilot; clip spike S7) | v1 MVP |
| US4 Safe control | FR-022-FR-026, FR-035 | Implementer; Owner (runs the real control actions in the pilot) | v1 MVP |
| US5 Disarm | FR-027, FR-028, FR-041 | Implementer; Owner (switches it on only after the pilot) | v1, shipped off |
| US6 Run and protect | FR-029-FR-032, FR-035, FR-037, FR-039, FR-040, FR-043 | Implementer; Owner | v1 MVP |
| US7 Open-source user | FR-038, FR-045 | Implementer; Owner (README walk-through, both modes) | v1 public release |
| US8 Shared locations | FR-036 | Implementer; Owner (selects event rules) | v1, configurable per household |

**Known conflicts and their reconciliation path (TG-004):**

- **The official Ring API vs the unofficial path:** v1 uses the unofficial path, and its terms-of-service risk is accepted. Spike S1 (an official private-app proof of concept, scheduled during development) decides whether an official adapter replaces or complements it later behind the same Ring boundary. The contract does not change.
- **The 10-second outcome vs unmeasured hops:** the bridge's internal 0.5-second target is enforced in CI. The pilot then showed that most of the delay comes before the bridge. On 2 January 2027 the owner replaced the 10 seconds from end to end with a limit for the bridge's own share (SC-001).
- **The 7-day unattended outcome vs Ring's session behaviour for non-US accounts:** verified by a 7-day soak in the pilot. A failure goes back to plan.

### Key Entities *(include if feature involves data)*

- **Location**: a Ring home the bridge reads, either owned or shared. It has an alarm mode, a time zone and devices. A shared location is read-only under Ring's sharing grant.
- **Device**: a sensor (contact, motion, flood), keypad, base station, camera, doorbell or light. It has a name (any language), type, room, battery level, power mode (battery or wired), online status and current state.
- **Event**: something that happened, with an event id, a per-location sequence number, a priority, a kind, when it occurred and when it was received, the device, a one-line summary, an optional frame link and a late marker.
- **Cursor**: an agent's position in a location's event log. It never skips and has an epoch, so sequence numbers are never reused.
- **Push filter**: per client, which sensors and priorities are pushed beyond the defaults.
- **Media item**: a frame or clip, with its source, capture time, age, camera and retention expiry.
- **Action plan and confirmation**: what a control action will do and, for individually confirmed actions, a one-time confirmation bound to the user, the client and the plan, valid for 2 minutes.
- **Command**: one execution of an authorized action, with a command id and an outcome (done, not done, unknown).
- **Audit entry**: one control, confirmation, media access, security event or configuration change, linked in a tamper-evident chain.
- **Agent client and grant**: an MCP client allowed to connect, with its scopes, rate limits and revocation state.
- **Home part enrollment**: the trusted home part's identity, one per Ring account.
- **Disarm lock**: the count of wrong PIN tries and any active lock, kept across restarts.
- **Configuration**: policy values (priorities, push defaults, thresholds, caps, switches such as disarm, shared locations and control in all-in-one mode, media per camera).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: The bridge adds at most 2 seconds to a HIGH alert at the 95th percentile, and never more than 5 seconds while the connection works. This time starts when Ring's message reaches the home, for a camera on the official interface its signed callback, and ends when the receiving service accepts the alert. It is measured in a pilot log. Ring's own share is measured and reported, but has no limit. A MEDIUM event reaches agents within 30 seconds. The bridge's own processing takes at most 0.5 seconds at the 95th percentile, checked automatically on every change.
- **SC-002**: No HIGH event is lost. In a kill-and-restart test and across a dropped home link, 100% of events are readable from the agent's cursor, with none skipped and no repeats beyond the same event id.
- **SC-003**: The bridge runs at least 7 consecutive days with no manual Ring re-login, recorded in a pilot journal.
- **SC-004**: 0 Disarm or camera-light actions run without valid individual approval. Every arming command requires valid individual confirmation or valid authorization for automatic arming. For actions requiring individual confirmation, 100% of attempts with a missing, expired, reused or foreign confirmation are refused, and every Disarm attempt is refused while Disarm is off or when the request lacks a correct bridge PIN.
- **SC-005**: A lost Ring connection is shown as stale within 2 minutes, and agents receive a HIGH health event.
- **SC-006**: The default overview and device-list replies for a home of about 100 devices stay within about 8,000 tokens.
- **SC-007**: A new open-source user goes from clone to their first event in an MCP client within 15 minutes, in all-in-one mode.
- **SC-008**: No battery camera serves more fresh frames or live sessions in an hour than its configured cap.
- **SC-009**: 100% of control actions, confirmations and media accesses appear in the tamper-evident audit, which is kept 90 days (security and configuration entries: 1 year).
- **SC-010**: When the bridge stops working, the owner receives an out-of-band alert within 15 minutes (agent-derived from the decided alert rules: a 10-minute condition, checked every 5 minutes).
- **SC-011**: The author's deployment costs at most $30 a month, the top of the workshop's $15–30 range, checked on the bill in the pilot. A bill above the ceiling sends the design back to plan. The expected figure is about $23 a month (agent-derived: the sum of the workshop's estimates (cloud hosting about $14.45, database about $6.50, monitoring about $1.50, audit under $0.10), plus small usage charges (SMS, storage)).

## Assumptions

Each assumption carries its evidence tag from the workshop records (known, assumed, research-needed).

- **Ring access (known):** Ring is cloud-only; there is no local Ring API. If Ring or the internet is down, nothing works, and the bridge says so honestly.
- **The unofficial path (known):** v1 talks to Ring through the community client library on the unofficial path. This conflicts with Ring's terms of service, and that risk is accepted with a README disclaimer. Ring's firewall blocks datacenter addresses, which is why only the home part talks to Ring.
- **The official API (unknown, accepted by the owner 2026-11-02; load-bearing):** whether a non-US account can use Ring's official private-app API is unknown. Spike S1 checks it during development and chooses between the known Ring access options recorded in the product-domain record. The plan schedules it.
- **A Ring test from the cloud (unknown, accepted by the owner 2026-11-02):** spike S2 makes one Ring request from the cloud during development. The owner approves the test method when the task runs, because the test can get the account flagged. A pass would not move Ring access to the cloud in v1. It only informs whether a cloud-only mode is worth offering later.
- **Clips in clients (research-needed):** whether ChatGPT and Claude can play clips is checked by spike S7.
- **Latency (assumed):** about 1 to 3 seconds from sensor to Ring to bridge; the push latency of the agent platforms is measured in the pilot.
- **Battery levels (assumed):** per-sensor battery levels are available for Ring Alarm devices; verified on real devices in the pilot.
- **Shared locations (research-needed, not load-bearing):** whether the client library can see shared locations is unverified; US8 depends on it.
- **The pilot (decided):** the pilot runs on production with disarm off. The owner runs every real-world control action; the agent never does.
- **Ring login (decided):** the owner performs the Ring login and 2FA themselves. Nothing identifying the owner's home, cloud subscription or tenant is stored in the repository.
- **Recorded Ring payloads (decided):** they are committed only after a scrub and the owner's review.
- **Sign-in in all-in-one mode (decided in clarify, 2026-11-01):** all-in-one mode has no owner sign-in. It serves local MCP clients only (architecture-core IN2), keeps arm and lights off until the owner switches them on, never offers disarm, and opens the admin page with a one-time localhost link (FR-045). Owners who want cloud agents such as ChatGPT or Claude deploy hybrid on their own cloud subscription (devops-operations DO2). A user-supplied tunnel in front of all-in-one mode was considered and left for later; it would not change the public contract.
- **Other owners' hybrid sign-in (assumed):** the organization identity that comes with an owner's own cloud subscription is enough for the owner sign-in at no extra cost. Not verified.

## Design Workshop Inputs *(lens-informed; the HOW lives here)*

All ten lenses are closed, human-confirmed with scope lens-question. Record: `specs/001-ring-mcp-bridge/lens-applicability.json`.

- `workshop/product-domain.md` and `.yml`: users, pain, MVP, non-goals, constraints, evidence tags.
- `workshop/requirements-nfr.md`: quality priorities, latency budget, event priority and motion policy, the mandatory behaviours.
- `workshop/architecture-core.md`: IDesign decomposition; the hybrid topology plus all-in-one mode; binding constraints; v1 scope; spikes.
- `workshop/integration-api.md`: the tool catalog, reply, error and event shapes, error codes, safety tiers, key sequences.
- `workshop/security-compliance.md`: identity, enrollment, scopes, secrets, audit, risk register, rate limits, privacy.
- `workshop/data-storage.md`: data ownership, stores, consistency, retention, migrations.
- `workshop/observability-resilience.md`: logging, correlation, health, out-of-band alerts, failure modes, recovery.
- `workshop/devops-operations.md`: hosting, infrastructure as code, environments, CI/CD, identities, repository governance.
- `workshop/ui-ux.md`: the admin and confirm pages, journeys, states, layouts at three widths.
- `workshop/component-design.md`: component map v3, the call rules, seams, DTO rule, extension mechanism, amendments.
- `workshop/code-implementation.md` and `implementation-rules.yml`: the stack posture, error handling, testing, layout, dependencies, the rules for implement, and the reviewer host.

## Governance Alignment *(mandatory)*

- **Spec Steward**: the owner (the author) approves the spec at the specify boundary. The Specrew coordinator keeps the spec consistent with the lens records.
- **Iteration Facilitator**: the Specrew coordinator (the AI agent), which drives the boundaries and stops for the owner's verdict at each one.
- **Capacity Model**: set at plan with Specrew's capacity planning. Effort is estimated per task and grouped into iterations; the build effort for the scenario engine and the fake identity provider is estimated there (code-implementation I4).
- **Drift Signals**: requirement-to-task-to-test traceability checks; the drift check between spec, plan, tasks and code; the implement-time code-rules review by rule id against `implementation-rules.yml`; the schema snapshot test that guards the additive contract rule; the dependency check that guards the component boundaries.
- **Human Oversight Points**:
  - the owner's explicit approval at every lifecycle boundary;
  - spikes S1 and S2 (go given 2026-11-02 for development time; the owner approves S2's test method when it runs);
  - every real-world control action in the pilot, run by the owner;
  - switching disarm on;
  - setting shared-household event preferences;
  - reviewing scrubbed Ring payloads before they are committed;
  - any git commit (asked first).
