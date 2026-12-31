# Connector Link Protocol (home connector to cloud core)

**Feature**: `001-ring-mcp-bridge` | **Stage**: plan (Phase 1 design artifact) | **Date**: 2026-11-02

This is the contract between the home connector and the cloud core in hybrid mode (H). It transcribes:

- integration-api D1-D4 and D8;
- security-compliance SC2;
- component-design X2, CD4 and A4;
- observability-resilience OR2 and OR5;
- the plan-time resolutions CRP 1, CRP 4, PT-07, PT-08, PT-25, PT-26 and PT-30 of 2026-11-02 (`../research.md`).

Citation keys are in `../data-model.md`. **[P]** marks a name proposed here, not in the records or the resolutions.

In all-in-one mode (A) there is no link: Ring Access calls Execute in process, and Connector Link and Core Link are not used (CD map v3).

## Transport and identity

| Rule                                                                                                                                                                              | Source                         |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------ |
| One WebSocket over TLS (WSS), dialed out from home. No inbound ports at home; no Azure Web PubSub or Relay                                                                        | IA D1, AC B6, AC P7            |
| One duplex session: events up, commands down, replies correlated                                                                                                                  | IA D3                          |
| The core proves itself with its TLS certificate                                                                                                                                   | IA §Auth per boundary (4), SC2 |
| The connector proves itself at every hello by signing a fresh challenge with its own key pair, made at home. It gets no OAuth token                                               | SC2                            |
| One connector per Ring account: a new enrollment revokes the old key                                                                                                              | AC B7, SC2, FR-032             |
| Both ends use the Link transport utility. It knows frame types, versions and priority only, never Ring or bridge words. The Host owns its lifetime, one instance per process      | CD X2                          |
| In the core, Connector Link receives events, state messages and heartbeats, and checks the hello. Ring Access sends commands and correlates replies. At home, Core Link does both | CD X2, CD map v3               |
| Frame encoding and framing belong to the Link transport. The wire encoding is not recorded                                                                                        | CD X2                          |

## Versioning

- The protocol version is stated at hello. The core accepts the current version (N) and the previous one (N-1) (FR-046, IA D2).
- The receiver declares each message (CD4):
  - Connector Link declares `EventMessage` and the other home-to-core messages at N and N-1, including the catch-up-done marker (CD-A4);
  - Core Link declares `CommandMessage`.
- Contract tests run both ends against N and N-1 fixtures (IA D6, CD4).
- A connector older than the core shows as "connector behind" on the admin page (DO carry-forward to ui-ux). The hello therefore carries the connector's version [P field].
- Iteration 004 proposes an optional `control_actions` allowlist on authenticated hello. An omitted list means no new control actions. Ignore unknown values, bind capabilities to this session, clear them on disconnect and check both at prepare and before dispatch. An authorized caller requesting a control missing on the legacy connector receives `ACTION_DISABLED` before dispatch. Previously supported events, media and reads keep their existing contracts. The core released on 2 December 2026 (`77cf043`) refuses a `hello` with this field, so turn the controls off at home before going back to that core.
- Iterations 001 and 002 ship link version 1 together. Iteration 001 implements its session and state messages, and iteration 002 adds `event` and `catchup_done`, which are part of version 1's message set (PT-07). Version 1 is not released to other owners before iteration 004, so this needs no version bump. The catch-up-done marker is part of the message set at every version, and the N-1 contract test is added with the first version bump (PT-07).

## Frames

| Frame                    | Direction    | Purpose                                                               | Fields                                                                                                                                                                                                                          | Through the outbox | Declared by                                            | Iteration | Source                   |
| ------------------------ | ------------ | --------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------ | ------------------------------------------------------ | --------- | ------------------------ |
| `enroll` [P]             | home to core | "enroll me": asks to be trusted                                       | `public_key`, `code` (the code the connector printed) [P names]                                                                                                                                                                 | no                 | Connector Link                                         | 001       | SC2                      |
| `enrolled` [P]           | core to home | the owner approved; older keys are revoked                            | `key_id` [P]                                                                                                                                                                                                                    | -                  | Core Link                                              | 001       | SC2                      |
| `hello`                  | home to core | opens a session                                                       | `version`, `key_id`, `connector_version`, `session_id` [P names]                                                                                                                                                                | no                 | Connector Link                                         | 001       | IA D2, SC2, OR2          |
| `challenge` [P]          | core to home | a fresh challenge for this session                                    | `nonce` [P]                                                                                                                                                                                                                     | -                  | Core Link                                              | 001       | SC2                      |
| `challenge_response` [P] | home to core | the challenge signed with the connector's private key                 | `signature` [P]                                                                                                                                                                                                                 | no                 | Connector Link                                         | 001       | SC2                      |
| `hello_ok` [P]           | core to home | the session is accepted at a version                                  | `version` [P]                                                                                                                                                                                                                   | -                  | Core Link                                              | 001       | IA D2                    |
| `event` (`EventMessage`) | home to core | one normalized event                                                  | see "EventMessage"                                                                                                                                                                                                              | yes                | Connector Link                                         | 002       | CD4, IA D7               |
| `inventory` [P]          | home to core | a full snapshot of the locations, devices and device state            | see "Device inventory and state"                                                                                                                                                                                                | yes                | Connector Link                                         | 001       | PT-30                    |
| `device_state` [P]       | home to core | one device's state changed                                            | see "Device inventory and state"                                                                                                                                                                                                | yes                | Connector Link                                         | 001       | PT-30                    |
| `inventory_request` [P]  | core to home | asks the home for a fresh `inventory`                                 | `request_id` [P]                                                                                                                                                                                                                | -                  | Core Link                                              | 001       | PT-30                    |
| `catchup_done` [P]       | home to core | one recovery batch is finished (005; before that, the whole catch-up) | `message_id` [P], which is the batch ID from 005                                                                                                                                                                                | yes                | Connector Link                                         | 002       | CD-A4, PT-07             |
| `ack` [P]                | core to home | the message is committed; the outbox may clear it                     | `message_id` [P] (an event's `message_id` is its `event_id`)                                                                                                                                                                    | -                  | Core Link                                              | 001       | AC B10, DS4, OR §journey |
| `heartbeat` [P]          | home to core | every 15 s; the home's health summary                                 | Ring session, push, outbox depth, the event backlog (`event_backlog`: the count and the oldest's age, T044), the inventory owed after a version (`inventory_owed_after`, DRIFT-001-38), last Ring event, error counts [P names] | no                 | Connector Link                                         | 001       | OR §journey, OR1, OR5    |
| `cmd` (`CommandMessage`) | core to home | one command, sent once                                                | see "CommandMessage"                                                                                                                                                                                                            | -                  | Core Link                                              | 003       | IA D8 step 7, CD4        |
| `result`                 | home to core | the command's outcome                                                 | `command_id`, `outcome`, `alarm_mode` (D8: "mode"), `as_of`, `error_code` [P]                                                                                                                                                   | not recorded       | not named; the CD4 receiver rule points to Ring Access | 003       | IA D8 step 10            |
| `media_chunk` [P]        | home to core | capture bytes, in small chunks                                        | `command_id`, `index`, `final`, the bytes [P]                                                                                                                                                                                   | no                 | not named                                              | 003       | CD X2                    |

"Through the outbox" means the message is written to the Outbox Store first, sent at least once, resent after 10 s without an `ack`, and cleared only on its `ack` (AC B10, OR5, PT-07, PT-30).

WSS ping and pong belong to the Link transport (CD X2).

A connection the core refuses is closed with a reason [P]: version not accepted, key not enrolled or revoked, or challenge failed.

### EventMessage

Fields [P names unless noted]: `event_id`, `location_id` (PT-24), `kind`, `occurred_at`, `received_at`, `device_id`, the device's `name` and `room` (untrusted), `summary` (untrusted-derived), `from_history`, `person`, `device_type` (the device's type as the home knows it: a camera's from DRIFT-002-19, every type from T062), `armed` (whether the home saw the location armed, past any exit delay, when it happened; T062), `device_state`, `data`. Required: `event_id`, `location_id`, `kind`, `occurred_at`, `received_at`, `summary` and `from_history`. Declared in iteration 002 by T041 (`bridge/src/core/clients/connector-link/messages/`).

- **Recovered events** (T053): after a gap the home reads Ring's camera history from its catch-up mark and sends what is missing as `event` messages with `from_history: true`, under the ids their pushes have; the core stores them late and does not push them one by one (FR-013).
- Normalize builds it from Ring's payload as a tolerant reader. An unknown Ring kind becomes `ring.other`, with Ring's name kept as untrusted text (CD4).
- Ring strings are marked untrusted at the edge (CD map v3 Normalize, FR-033).
- It carries no priority: Classify sets the priority in the core from policy data (FR-009, CD map v3 Classify).
- It carries no `late` flag. Ingest stamps `received_at` (the connector's own receive time), and the core's Classify engine decides `late` (PT-25).
- `from_history` [P] is `true` for an event Ingest read from Ring history after a gap. It states where the event came from, not whether it is late. Classify needs it because such an event is received at home long after it occurred (see Open item 1 in `../data-model.md` "Resolved at plan").
- `device_state` [P] is present when the event changes a device's state: the device's full current entry, as in the `device_state` message, with its `state_version`. State applies it latest-wins, like a `device_state` message (PT-30, DRIFT-001-06, DRIFT-002-10).
- `person` [P] is `true` when Ring reported a person with the event. Normalize sets it from Ring's payload, so the core's Classify engine never reads Ring's own subtypes (FR-009, DRIFT-002-13).
- The core answers with the existing `ack`, whose `message_id` is the event's `event_id`. There is no separate event ack (DRIFT-002-10). It acks only after the event's transaction commits, and also acks an event it already holds (a repeat), one it can never store (an id or kind longer than its column), and one from a shared location of a kind its policy does not keep there (T063), so none is sent again forever (DRIFT-002-13).
- **From a shared home** (T063): the home sends only `alarm.triggered` and `flood`, each summary starting with the home's name; the core keeps the kinds its policy's `shared_locations` names and withholds the rest unstored.
- **`data.recovery` and `data.recording`** (005): see "Recovery batches and estimated times".
- A core that does not take events yet logs the message and leaves it unacked, and the link stays open. The same holds for a message type a core does not know. So `event` joins link version 1 without a version bump (PT-07).

### Recovery batches and estimated times

Iteration 005 (P01). Both ends refuse a message with a field they do not know, and a refused message stays unacked. These facts therefore use shapes that the previous version already accepts. Link version 1 stays as it is.

**In the event's `data`:**

| Field                                        | Type              | Meaning                                                                                               |
| -------------------------------------------- | ----------------- | ----------------------------------------------------------------------------------------------------- |
| `recovery.batch_id`                          | UUID              | the recovery batch that was open when the home wrote the event                                        |
| `recovery.delayed`                           | `true`, or absent | Ring's signed callback reached the home more than 3 minutes after the press or motion                 |
| `recording.started_at`, `recording.ended_at` | UTC times         | the recording's interval from Ring's official history. Present only when `occurred_at` is an estimate |

**Exact and estimated time.** `occurred_at` is exact when it comes from a signed callback, a community push or community history. Ring's official history gives only the recording's interval. For an event known only from there, `occurred_at` is the start of the recording and `data.recording` is present. Pre-roll video can move that start before the real press. The home never presents it as exact, and the summary text ends with "(time estimated)". The core keeps that ending when it shortens a long summary. A callback that arrives later changes neither the time nor the interval.

**Event IDs.** The ID of an event from an official camera is made from the account, its link, the kind and Ring's ID, so the same Ring ID under a new link gives a new event. Callbacks of a link that an earlier release confirmed keep the IDs that release gave them.

**One event for each press.** Ring's callbacks and recordings arrive in any order, and an overlapping recording can be listed later. The home decides from everything it knows around that time, and gives nothing a fixed partner:

- A recording published from history stands for one press. A callback gets no event only when each callback without an event, this one included, has a published recording of its own that covers it.
- A recording gets no event when a callback of its own can explain it.
- A recording that cannot be explained is published. When it could just as well be another recording that misses its press, the home publishes neither and sends `health.history_incomplete`. It does so whether Ring lists the two together or one after the other. While a callback may still come, the home waits.
- A callback that a household rule drops is recorded without an event. It still explains its recording, so the press does not come back from history when the rule is removed. If Ring sends that callback again after the rule is gone, it is told, as in the release before. The callback may also never reach the home. So the home keeps the household rules that held before, with the time each set ended. Sets that ended more than two days ago are no longer needed. The home deletes them when a camera rule next changes, so they can stay stored for longer. A recording that no callback explains gets no event when the current rules drop it, or when rules did that held at any moment from a minute before it began until it ended. A press just before or after a rule can therefore stay untold when its callback is lost. A set of rules ends for the home when it receives the next one. If the household removes a rule while the link is down, the home counts it until it is connected again. This covers the household's rules, not a change of the rules in the home's own settings.
- When Ring moves a recording's start, or lists one recording twice, the home keeps the widest interval it was given.
- A recording that waits for its callback is written down at once, with its private reference in the sealed file. It is decided later, under the rules that hold then, also after a restart and when Ring no longer lists it. One that began before the current pairing or account link is never used, also when Ring lists it again with a later start.
- When Ring names a recording's lens only later, the home decides again. It sends the event that turns out to be missing, or `health.history_incomplete` when a callback's event may be missing.
- The private reference is saved before the outbox knows the recording. If the home stops in between, the next read takes the recording from that reference, even if Ring no longer lists it.

**When an event is late.** The core sets `late` for any of these:

- `from_history` is true;
- the event reached the core more than 2 minutes after `received_at`;
- `recovery.delayed` is true.

The 3 minutes apply only to signed callbacks of paired cameras. They keep Ring's first five delivery attempts live, because the fifth comes about 2 minutes and 36 seconds after the event. No other kind is judged by its `occurred_at`, so an alarm or a flood is never silenced because Ring was slow. A batch ID alone does not make an event late.

**Batches.** The home keeps at most one batch open and saves its ID in the outbox file.

- A batch opens with each new session, with the first recovered or delayed event, and with each hourly history read. The hourly batch closes events that became late on an open link, for example while the core could not write. Each event the home writes while a batch is open carries its ID.
- The home ends the batch with `catchup_done`, whose `message_id` is the batch ID. It does so when a session is open, every history read the batch depends on has succeeded, and an inventory read in this session is in the outbox. The core therefore normally knows each household before the marker arrives. If the inventory is saved only after the marker, for example because its write failed once, the core sends that household its own summary as soon as it knows the household. It then closes exactly the events that the marker would have closed, also those without a batch ID.
- A recording that is held back and began before the current session opened also keeps the batch open. A newer one does not, because on a busy camera there is always one. It goes into a later batch.
- A failed history read keeps the batch open, and the home tries again with a growing wait.
- Each kind of recording is read on its own. When one kind fails, the home still sends what the other kind showed. Before it stores anything, it checks that Ring still lists the camera in the paired household, for kept callbacks as well. When a later page of a read fails, the home uses the pages it has, and its place in the history does not move.
- A recording that ends in the future is not used, and makes its read incomplete.
- A read of Ring's official history starts 15 minutes before the end of the last complete one, up to 25 hours ago, so a few failed tries lose nothing. When more time passed, the home writes a `health.history_incomplete` event for the household, once, together with the progress that leaves the gap behind. The time counts from the first try, also when that one failed.
- After 15 minutes of failures with a session open, or when the account link is gone, the home writes a `health.history_incomplete` event for each affected household and then ends the batch. The 15 minutes count for each camera on its own, so one that keeps failing does not hide another. It keeps its place in the history, so a later read continues from there. What that read finds goes into a new batch. Two defects of this report are known: it can be lost when the account is linked again before the batch ends (`0659312b`), and when no camera's history can be read, a household whose only camera is switched off by a rule gets one too (`acff91f5`).
- While no session is open, the batch stays open. An empty batch gives no summary.

**What the core does with the marker.** In one transaction it closes the late events that carry this batch ID and those that carry none. The second group holds events that waited at home for more than 2 minutes, and everything from a previous connector. It never closes the events of another batch that may still be open. A late event stored more than an hour ago has lost its marker, for example after a connector rollback, and the next marker closes it. Each household with closed events gets one `bridge.events_recovered`. A repeated marker changes nothing. An event that arrived before the inventory counts only if its household's ownership lets that kind be pushed. A summary's kept push remembers the ownership it was made under, so a household that became shared meanwhile gets no push. It is finished only when every subscription was looked up. A later try leaves out those it already reached, and a finished push is not sent again, unless the core restarted meanwhile.

**Before the inventory names the household**, an owner's choice to drop or only store a camera's person events already applies. A choice to push them applies only once the household is known.

**Sending order.** A marker goes out after the acks of all events written before it. New events do not wait for a marker or for its ack.

**Limits on evidence** (the numbers proposed in the 005 hardening gate):

| Rule                                                                                                     | Value                                                                               |
| -------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| Hold evidence found only in history while the link is up, so that a callback still on its way stays live | until 3 minutes after the recording ends                                            |
| Reread before the last complete read, because Ring lists an event only after it ends                     | 15 minutes                                                                          |
| The same for the community history of an unpaired camera [P] | 60 minutes |
| Repeat the read after a reconnect                                                                        | until 15 minutes after it                                                           |
| Oldest history read                                                                                      | the latest of 24 hours ago, the current account link and the pairing's `activeFrom` |
| How much older than those 24 hours a read may start, to join the last complete one | 1 hour |
| Tolerated difference when a recording ends ahead of the home clock | 60 seconds |
| After a pairing or an account link starts, nothing is taken from the official history for | 60 seconds |
| An extra read leaves a press to its push | until 15 minutes after the press |
| Tolerated difference when a callback is ahead of the home clock                                          | 60 seconds                                                                          |
| Unacked recovery events at one time, out of the 50 events in flight                                      | 40                                                                                  |
| Longest wait for a callback before the home answers 503 so that Ring retries                             | 4 seconds                                                                           |
| Least time between two calls to Ring's official API; the community API keeps its 1 second                | 0.2 seconds                                                                         |

**Calls to Ring.** Both APIs share one queue, one call at a time, with callbacks first and history last. Each API has its own spacing, backoff and circuit, so an outage of one does not stop the other. A callback's household check, and the token refresh it may need, can start beside a running call and passes the backoff and an open circuit. Otherwise a slow recording request would make the callback miss its 4 seconds.

**Official motion without a subtype.** The home stores plain motion and never claims a person. If a household rule would drop either plain motion or a person there, it drops the event and counts it. A signed motion of this kind carries `data.person_unknown: true` [P]. The core then applies the owner's choice for the camera's person events, if that is to drop or only store them. The core keeps the field for itself: neither the tools nor a push show it. Community motion without `person` carries no such mark and follows the rules for plain motion.

**A household that is missing from an inventory.** If a batch ends meanwhile, the household's late events keep waiting. It gets its summary when an inventory names it again with the same ownership.

**An empty subtype.** The home treats an empty subtype in Ring's history as none. So it does not hide a person that Ring named before, and a motion with nothing else counts as one without a subtype. When Ring later gives another subtype that is not empty, that one counts.

**Regular and extra reads.** The home reads the community history when it starts, when a session opens, and one hour after its last attempt. Only these regular reads move a camera's place in the history. The home also reads in between, for example after a failed read or a late callback. Such an extra read takes only presses that are more than 15 minutes old and does not move the place to its own time. The push of a newer press may still come, and that one is told as live. If it does not come, the home reads again when the 15 minutes are over. Until a regular read of a camera finished once, an extra read tells nothing of it. A push that comes later than that finds its press already told, as a late event. After a change of the camera's household, pairing or rules, an extra read tells nothing of that camera until the next regular read. There is one follow-up it can finish. When a gap of more than 24 hours was found before the inventory named the household, it reports the gap once the household is known, and then sets the place to the time of the regular read that found it. A motion waits for the next regular read, up to an hour, because Ring may still change its label.

**When a camera's household, pairing or rules change.** The next regular read of its community history starts where the last complete one ended, and later reads go back no further than the end of that next read. The same holds for the first read after an update, for the first finished read of a camera, and for rules that change and change back between two regular reads. Rules that change during a read count as well: that read tells nothing from before the camera's place. So a press that its callback told is not told again, a rule that is removed does not bring back what it dropped, and a new household does not hear of the time before it had the camera. A press after the last read before the change can still come twice, once from its callback or from the official history and once from the community history.

**What Ring lists late.** The community history is read every hour and, while the camera's household, pairing and rules stay the same, 60 minutes back. In that part the home knows an event by its camera, its kind and Ring's own ID. So a label that Ring changes, such as a person, does not make a second event, and a press is told even when a motion of the same visit has the same ID. A press at an unpaired camera that Ring lists later than that can be missed without a report. So can one that Ring lists only after the last regular read before such a change or an update.

**What Ring does not give.** Only the part of a camera's history that is newer than its place must be read. The 60 minutes before it are read when Ring gives them. If they fail, or hold a damaged entry, the camera counts as read. A damaged entry in the newer part makes the read incomplete: the home tries again. The entry does not hold the place, because a press that a rule dropped could otherwise come back when the rule is removed. The next read therefore no longer needs the entry, and the home normally does not report it as missing. An entry that Ring gives properly only more than about an hour later is not recovered.

**When a pairing comes into force.** The home remembers since when it has run with each pairing. It notes this when it starts, before it takes the first event, so a run of any length counts. It takes nothing from Ring's official history from before that time, because the community history answered for the camera then. It adds a minute, because Ring's clock can be ahead of its own. The same minute counts after an account is linked. A press in that minute comes from its callback only. A pairing that is new, restored or set to an earlier start therefore repeats no press. At the first start after an update from a release without this memory, each configured pairing counts as in force since its own start. So do not change pairings in the same step as that update.

**Community history out of order.** Ring lists a camera's events from new to old. After the first event that breaks this order, the home reads the camera's history to its end. If 20 pages do not reach it, or a page fails, the read is incomplete, unless the entries out of order are all older than the camera's place. The place moves even so once an entry from before it, or an empty page, came. The home reads the last hour again, but a press further back on a page that never came is missed.

**Mixed versions.**

| Connector               | Core                        | Result                                                                                                                                                                                                                                                             |
| ----------------------- | --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| previous                | 005                         | Events carry no batch ID, so each marker closes all late events that have none, as before. A signed motion without a subtype carries no mark, so it counts as plain motion, as before.                                                                                                                                                                         |
| 005                     | previous (after a rollback) | The core stores `data` without reading it. History events are late as before and keep the estimate in their summary text. A marker closes every waiting late event, so one outage can give more than one summary. A delayed callback is pushed as live, as before. |
| rolled back to previous | 005                         | Waiting messages were written in accepted shapes and are sent as they are. The home finds no photo or clip for events whose IDs name the account link or come from history.                                                                                                                                                                                         |

### Device inventory and state

These two messages fill the core's State (PT-30).

| Message        | When it is sent                                                                                                                                                                                                                                                           | Fields [P names]                                                                                                                                                                                                                                                                                                                                                                                                                    |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `inventory`    | on every session start, after the catch-up (from 002), on `inventory_request`, when a location's alarm mode changes, because no other message carries a location (DRIFT-001-19), and from a fresh read after Ring reports an alarm device added or removed (DRIFT-001-41) | `message_id`; `snapshot_version` [P]; `session_id` [P], present when the Ring read the inventory carries began in a session still open as it is written; `locations` (each: `location_id`, `name`, `time_zone`, `alarm_mode`, `ownership`, `as_of`, `state_version`); `devices` (each: `device_id`, `location_id`, `name`, `type`, `room`, `battery_pct`, `battery_low`, `power_mode`, `online`, `state`, `as_of`, `state_version`) |
| `device_state` | when one device's state changes without an event                                                                                                                                                                                                                          | `message_id`, and the device's full current entry: the same fields as a device in `inventory` (`device_id`, `location_id`, `name`, `type`, `room`, `battery_pct`, `battery_low`, `power_mode`, `online`, `state`, `as_of`, `state_version`)                                                                                                                                                                                         |

Rules:

- **Latest-wins:** the core keeps the highest `state_version` applied per device. It applies a snapshot entry, a `device_state` message or an event's state only if its `state_version` is higher (PT-30).
- **Full state, never a delta:** every message that carries a `state_version` carries the device's complete state, never only the changed fields. So when latest-wins drops an older or resent message, no field is lost (the T001 hardening review, 2026-11-03; DRIFT-001-06).
- **Locations too:** each location entry carries its own `state_version`, from the same home counter as devices. The core applies a location's fields only if that version is higher than the one it holds for that location, so a resent older inventory cannot roll back an alarm mode (DRIFT-001-08).
- **The counter:** the home keeps `state_version` in the Outbox Store, so it survives a connector restart [P].
- **Snapshots in order** [P] (CP-14 review round 3): an inventory's `snapshot_version` comes from the same counter, drawn before its entries' versions. It is required: version 1 is not released before iteration 004 (PT-07), so no deployed home sends an inventory without it. The core keeps the newest one it applied. It acks, but skips, an inventory at or below that one, so a resent older inventory cannot bring back what a newer one removed. A newer inventory removes each stored entry it leaves out whose version is below its `snapshot_version`, so an empty one clears the home.
- **A session's own inventory** [P] (CP-14 review rounds 3 and 4): `session_id` names the session the inventory's Ring read began in, and only while that session is still open as the inventory is written. An inventory read before a session opened, or sent on an alarm mode change from such a read, names no session, so it does not end the new session's refresh. A read that finishes after one begun later is dropped, because the later read's picture is newer. After a session opens, the core keeps the home's data stale until an inventory composed for that session is stored (FR-006). A heartbeat says the link is up, not that the data has caught up.
- **A change the home could not write** [P] (CP-14 review round 5, DRIFT-001-38): when a change Ring reports cannot be written to the outbox (a full disk), the heartbeat carries `inventory_owed_after`, the newest `state_version` the home wrote before that change (the latest such, if changes keep failing), until an inventory read in the session is queued. The core keeps the data stale from the last sign of life before that heartbeat until it stores an inventory for that session with a higher `snapshot_version`. An older inventory sent again does not end it, nor does a heartbeat whose `inventory_owed_after` is null, since the inventory that pays it may still be on its way; a debt that an inventory already stored for the session paid is ignored. The field is required: version 1 is not released before iteration 004 (PT-07).
- **A new enrollment:** when a session of a newly enrolled key opens, the core resets its stored versions and forgets the newest snapshot, because the new connector's counter starts again [P] (DRIFT-001-32). The core checks a link's key a last time and claims State in one turn, one link at a time, so a check that read an older key as active before the owner approved a newer one cannot claim State after the newer key's session did [P] (DRIFT-001-37).
- **Field names:** they are the contract names. A device's type is `type` on the link and in the tools; State maps it to its storage column `kind` (PT-26, CD4).
- **Untrusted text:** names and rooms are untrusted text (FR-033).

### CommandMessage

Fields: `command_id`, `action`, the bypass list (`bypass`, device ids), `deadline_at` (IA D8 step 7). Also [P names]:

- `location_id`, `device_id` and `auto_off_s` for lights;
- `request_id` and `client_id`, for correlation (OR2).

For Arm Home in 004, `cmd` carries `location_id` and `source_mode` from the bound plan. The destination is encoded by `action`. Negotiate support before issuing this command. Immediately before calling Ring, Execute checks fresh mode for that household against `source_mode`. If unavailable, stale or changed, return `not_done` without a Ring call. This applies equally to interactive and automatic requests. A new prepare is required.

Captures for frames, bursts and clips travel as commands to Execute (CD map v3 Execute). Their action names are [P], set with the media work in 003.

## Sequences

### Session start (001)

```text
 HOME (Core Link)                         CORE (Connector Link)
   |--- WSS connect (dialed out) ------------>|  TLS: the core's certificate
   |--- hello {version, key_id, ...} -------->|  version N or N-1? key enrolled? (Settings)
   |<-- challenge {nonce} --------------------|
   |--- challenge_response {signature} ------>|  verified against the enrolled public key
   |<-- hello_ok {version} -------------------|
   |--- inventory (through the outbox) ------>|  State: latest-wins by state_version
   |=== events, state, heartbeats up; commands down; media chunks last ===|
```

Sources: SC2, IA D2, CD X2, PT-30.

### Event upload, ack and resend (002)

```text
 Ring push -> Push Listener -> Ingest (stamps received_at) -> Normalize -> Outbox Store
 HOME --- event (EventMessage) ---------------------------> CORE
          Event manager: Classify sets priority and late (from received_at);
          ONE transaction: dedupe on event_id, next seq, append (Event Log),
          update State, append the audit entry (event_ingested); commit
 HOME <-- ack {message_id} --------------------------------- CORE (only after the commit)
 Outbox Store clears the row.          Then Delivery pushes (<= 0.5 s p95 inside the bridge)

 No ack within 10 s: the home resends. On reconnect, unacked messages go oldest first.
 A repeat is dropped on event_id. A failed commit is not acked, so the home resends.
```

Sources: AC B10, DS4, OR5, FR-042, CD key flow 1, SC-001, PT-23, PT-25.

### Reconnect, catch-up and the recovery summary (002; reconnect 001)

```text
 link drops -> HOME: reconnect with backoff 1 s, doubling, capped at 30 s, full jitter
                     (a returning core is reached within 60 s)
 link back  -> Ingest:
   1. drain the outbox, oldest first (every row keeps the received_at it was stamped with)
   2. if Ring pushes were missed: one Ring history read per location for the gap
      (up to 24 h), through the shared Ring limiter; each event found: from_history = true
      (005: also Ring's official history for each paired camera)
   3. catchup_done, then a fresh inventory, both through the outbox
      (005: catchup_done ends one batch, see "Recovery batches and estimated times")
 CORE: Classify marks late = true for an event that arrives more than 2 min after its
       received_at, for an event with from_history = true, and (005) for a delayed
       callback. Late events are stored
       like any event and are readable by cursor, not pushed one by one.
       On catchup_done: one bridge.events_recovered event to every agent, whatever its
       priority (priority = the highest among the late events); none late: no summary.
```

Sources: OR5, CD-A4, FR-013, FR-042, PT-07, PT-25, PT-30. `catchup_done` goes through the durable outbox, so a lost marker cannot hide a late HIGH event (PT-07). The summary covers the events Classify marked late since the session opened [P].

### Heartbeat and home offline (001; alerts and health events 002)

```text
 HOME --- heartbeat every 15 s {Ring session, push, outbox depth, inventory owed,
          last Ring event, error counts} ---> CORE (Health engine via Event)
 CORE: 2 min without a heartbeat  -> home offline: reads stale (stale_since),
                                     control and media HOME_OFFLINE,
                                     HIGH health.home_offline to every agent (002)
       heartbeat again             -> health.home_online (002)
       10 min                      -> out-of-band alert to the owner (email and SMS; H only; 002)
 Ring unavailable for 2 min -> HIGH health.ring_unavailable; when it answers again
       -> health.ring_restored (both 002)
 heartbeat reports the Ring session lost -> the admin page's health banner (001) and
       HIGH ring.session_lost to every agent (002); its out-of-band alert comes in 004
```

Sources: OR5, OR §Failure modes rows 1-3, AC B12, FR-015, FR-043, DA Option B, CRP 4, PT-29. Connector logs stay at home; only the health summary rides the heartbeat (OR1, SC7).

The core counts a heartbeat at the time its frame arrived, on its own clock, even when it waited behind a slow store, and the 2 minutes run from then. A heartbeat that arrived 2 minutes ago or more leaves the home offline. A session's opening counts when the core records it: the home sends nothing between its signed answer and `hello_ok`, so that wait is the core's [P] (CP-14 review round 5, DRIFT-001-38).

### Command and result (003)

```text
 CORE (Ring Access)                       HOME (Core Link -> Execute)
   |--- cmd {command_id, action, bypass, deadline_at, ...} -->|  sent ONCE
   |                                       command_id already seen? -> stored result
   |                                       past deadline_at?       -> drop: not_done
   |                                       action not allowlisted? -> refuse
   |                                       else Ring Adapter call (shared limiter)
   |<-- result {command_id, outcome, alarm_mode, as_of} -------|
 no result within 60 s: TIMEOUT, outcome unknown, never retried;
 a late result still reaches the audit and the event.
 link drops with the command in flight: HOME_OFFLINE, outcome unknown, never re-sent
 and never retried; Execute still runs it at most once and reports the late result
 when the link reconnects.
```

Sources: IA D8 arm table, IA §Rules surfaced 1, CD X2, FR-024, spec Edge Cases, CRP 1. `BRIDGE_UNAVAILABLE` is reserved for the core's own database or Blob being down (CRP 1). A light's auto-off timer is kept at home by Execute and Outbox Store, so it fires even if the core or the link is down (CD C3, CD key flow 2).

A connector can advertise `control_result_ack_v1` alongside its control actions. The core sets `ack_result: true` only on commands sent to such a connector. The home commits the execution outcome and the outgoing `control_receipt` together. The receipt carries the command ID, outcome, connector timestamp and message ID (`result-<command_id>`). A reconnect resends the receipt under the same enrolled key. The core matches the key and command ID, stores the first report and acknowledges the receipt after commit. A repeat leaves the first report in place. Peers without this capability use the original `result` message.

### Media chunks (003)

After `hello_ok`, a paired connector announces `media_capable` on that session. The core sends one `media_request` at a time with a fresh request ID, the bridge household, camera and event IDs, the representation and the sound policy. Home resolves the signed callback under its current Ring account link. It can reply `pending`, `missing`, `failed` or `busy`. A recorded item being prepared stays pending. An occupied transfer slot returns busy. On-demand media and Ring history use the same slot. The overlapping request receives a retryable MCP tool error with a retry delay while the original transfer continues.

For an available item, home sends a `media_reply` with status `start`, capture time and expected byte length. Each binary `media_chunk` carries the request ID and byte offset. Home waits for each write before queuing the next 32 KiB chunk. Events, commands and heartbeats have priority over waiting chunks (CD X2, AC B11). The core accepts `complete` only after receiving the declared length in order on the same session. A deadline, cancellation, or disconnect discards the incomplete item. Only the core stages bytes in private storage.

**Larger photos (005).** A connector that can fetch them sends `service_still_capable` with an empty body, right after `media_capable`. An older core logs the unknown message and keeps the session. The capability is not in `hello`, because the core released on 2 December 2026 closes the link on a `hello` field that it does not know. Only on such a session may the core add `variant: "service"` to a `media_request` for a frame. An older home drops a request with an unknown field, so the core must never send the field without the capability. Without the field, home fetches a photo of at most 1280 px on the longest edge.

Home takes the proportions from the capabilities of the event's own lens, never from another lens, and respects a lower stated resolution. The photo fits within 1280 by 1080 for an agent and 1920 by 1080, the largest that Ring documents, for a service. The core reads the size from the file and refuses a larger one, both when it issues a link and when it serves one. If Ring answers 400, home asks once more, within 1280 by 720 in the same proportions, and keeps that size for the rest of the request. If the proportions are unknown, home asks for 1280 by 720.

**Deleted camera frames (006).** Home keeps the last frame of each camera in memory. The core makes sure that nobody receives one from before the owner's last deletion or older than the retention time of cached media (FR-021, FR-037). The link gets no new message and no new field.

- Each request for a single frame carries `maxAge`: the whole seconds since the later of the last deletion and the start of the retention time, or the client's own limit if that is shorter. The released home already obeys this field. The age is a duration, so different clocks at home and in the core do not matter.
- The time of the last deletion comes from the stored owner change, so it survives a restart of the core. If the core cannot read it, it does not send the request.
- A request that started before a deletion and ends after it gives the client a retryable error and no picture.
- The core removes `cachedAt` from an answer if that frame is no longer allowed.
- `cacheOnly` together with `maxAge: 0` means "drop the frame of this camera". After a deletion, the core sends it once for each camera to a connected home that sent `service_still_capable`. Home drops the frame before it looks up the camera, answers `unavailable` and does not call Ring. The core never sends this pair for a client. If a client's request would lead to it, the core answers without asking home.
- Home drops each frame by itself after 7 days, also without a request.

If home is not connected during a deletion, the frame can stay in its memory until home restarts or the 7 days end. It is never served. The released home never gets the drop request and keeps its frame in the same way.

### Enrollment and re-enrollment (001)

```text
 HOME: Setup CLI makes a key pair (the private key never leaves home)
       and prints an enrollment code
 HOME --- enroll {public_key, code} ------------------------> CORE: holds the request
 OWNER: on the admin page, after a fresh sign-in, checks that the code matches the
        connector's log, then approves (a typed confirmation, sign-in < 5 min old)
 HOME <-- enrolled {key_id} --------------------------------- CORE: any older key revoked
 then: a normal session start; at every hello, a fresh challenge is signed
```

Sources: SC2, FR-032, US6 scenario 1, UX U4. How long a pending request lives is carried to a later plan (G13 in `../data-model.md`).

## Ordering, priority and guarantees

| Rule                                                                                                                                                                  | Source                             |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------- |
| Events, `inventory`, `device_state` and `catchup_done`: at least once, through the outbox; events deduped by `event_id`, state applied latest-wins by `state_version` | IA D4, AC B10, PT-07, PT-30        |
| Commands: at most once; never re-sent after a drop; each `command_id` runs once at home                                                                               | IA §Rules surfaced 1, IA D8 step 8 |
| Sending order: commands, events, state messages and heartbeats before media chunks                                                                                    | CD X2                              |
| A command's reply and the event it causes arrive in the order the home sent them (one session)                                                                        | CD X2                              |
| Correlation: `event_id` end to end; `request_id`, `command_id` and `client_id` carried in link messages; a connector session id on every log line                     | OR2                                |
| Never on the link: the Ring token, push credentials or Ring's session hardware ID (the "device ID" of SC4, not a sensor's `device_id`). Connector logs stay at home   | AC B5, SC4, FR-032, OR1            |
