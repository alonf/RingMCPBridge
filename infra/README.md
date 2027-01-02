# Operate the Ring MCP Bridge

The hybrid installation runs an Azure core for hosted MCP clients and a home connector on an Ubuntu Hyper-V VM. Run the PowerShell examples from the repository root. Replace values in angle brackets with the values for your own deployment.

## How it works

| Component | Responsibility |
| --- | --- |
| Azure core | Serves MCP, OAuth, the owner admin page and Ring's HTTPS callbacks. Azure SQL holds event history and bridge state. Private Blob Storage holds staged camera media. |
| Home connector | Reads alarm and sensor state using the community Ring library. For paired cameras, the official Ring app supplies signed detections and access to the corresponding recordings. Ring credentials stay at home. |
| MCP client | Signs in through the bridge using the owner's Entra account. It reads the home, receives eligible event notifications and, with media consent, requests a photo or clip for an approved service. |
| Receiving service | Downloads an item using a short-lived URL and its own credential. One approval for the household, camera and service covers recorded media and on-demand frames, bursts and finite clips. |

The VM opens an outbound connection to `wss://<core-host>/link`. Ring sends callbacks to Azure, which forwards them over the enrolled connection for verification at home. The Windows dev tunnel is only for the standalone local pilot.

## First deployment

1. Install PowerShell 7, Azure CLI, GitHub CLI, OpenSSH and Node 24. Sign in with `az login` and `gh auth login`, select the Azure subscription, and run `npm ci --ignore-scripts`. Have an Azure container registry and a GitHub repository with Actions enabled.
2. Follow the owner's bootstrap runbook. Register the Entra app, restrict sign-in to the owner, create the SQL admin group, preview the first bootstrap stage and then apply it. Configure the allowed clients and redirects using the GitHub production environment's `BRIDGE_AGENTS`. Use `read` for monitoring and allow `read` and `media` for a client intended to request recorded media. Configure Azure Monitor's email and SMS contacts with `pwsh -File infra/bootstrap/set-alert-contacts.ps1`. [Bootstrap commands and order](bootstrap/entra-app-registration.md)
3. Preview and deploy a commit with passing CI using the release commands below. Finish the `after-deploy` bootstrap stage, including creation of the core's database user when prompted. Run the Deploy workflow with `action=smoke`. It checks core liveness, readiness and the MCP sign-in challenge.
4. In elevated PowerShell on the Hyper-V host, preview the home VM with the following command. Verify the switch, SSH public key, image and core URL. Rerun with `-Apply` to create the VM. [VM provisioning script](home/new-connector-vm.ps1)

   ```powershell
   ./infra/home/new-connector-vm.ps1 -SwitchName '<switch>' -SshPublicKeyPath "$HOME/.ssh/id_ed25519.pub" -Image 'ghcr.io/<owner>/ring-mcp-bridge:<deployed-full-SHA>' -CoreUrl 'wss://<core-host>/link'
   ```

5. SSH to the VM as `bridge`. Run `ring-bridge-setup` and complete Ring sign-in and 2FA. Run `ring-bridge-start`, then read the enrollment code privately with `docker logs ring-bridge-connector`. Sign in to `https://<core-host>/admin`, compare the code and approve the connector. Approving a replacement revokes the previous connector key.
6. For ordinary monitoring, set the client's URL to `https://<core-host>/mcp`, choose OAuth and complete owner sign-in. Check `get_health` and `get_overview`. [ChatGPT and Claude setup](../README.md#connect-an-agent)

## Deploy, upgrade and roll back

Run the Azure preview from the repository root after CI passes. Keep the chosen branch at the reviewed commit through deployment.

```powershell
$branch = '<release-branch>'
gh workflow run deploy.yml --ref $branch -f action=preview
gh run list --workflow deploy.yml --branch $branch --event workflow_dispatch --limit 5
```

Open the matching run and check the commit, conclusion and Azure what-if output. Then deploy:

```powershell
gh workflow run deploy.yml --ref $branch -f action=deploy
```

Wait for the deployment and smoke test to pass. The workflow builds and tests both CPU architectures, publishes the home image to GHCR and deploys the core image to App Service. A branch push by itself runs checks.

Match the home connector to the configured Azure image. The updater reads the full tag from App Service in your active Azure CLI subscription, connects to the VM by SSH and runs `ring-bridge-update <tag>` when needed. It checks Docker health afterward. A healthy matching image keeps running. [PowerShell updater](home/update-home-connector.ps1)

```powershell
$app = '<app-service-name>'
./infra/home/update-home-connector.ps1 -AppName $app -CheckOnly
./infra/home/update-home-connector.ps1 -AppName $app
```

On the Hyper-V host the updater discovers the current IPv4 address for VM `ring-bridge` when it can read Hyper-V. Use `-VMName` for another name. DHCP can change the address after reboot. From another PC, supply a stable DNS name or reserved address with `-SshHost`. SSH checks the trusted VM host key. A private launcher can supply these settings for a no-argument update.

After an upgrade, check `/readyz`, then call authenticated `get_health`. Wait for fresh home data before testing a device and a new event. To roll back, select a known-good full image SHA present in both registries and compatible with the current schema and infrastructure template:

```powershell
gh workflow run deploy.yml --ref $branch -f action=deploy -f image_tag='<previous-full-SHA>'
```

**Upgrading again after going back** to the release of 2 December 2026 (`77cf043`) needs a build of iteration 006 or later. An iteration 005 build would report a broken event audit chain. Stop the older core first, so that none of its writes ends after the newer one has started:

1. Prepare the image before you stop anything, because Ring's callbacks are lost while the app is stopped. If the image is already in your registry, use `-f image_tag=<full-SHA>` in step 3, so that nothing is built. Otherwise start the Deploy workflow with **deploy** now and wait until both `image` jobs have finished.
2. Stop the app with `az webapp stop --name <app-service-name> --resource-group <resource-group>`. When the workflow is already running, do this as soon as its job `publish` starts. Nothing holds the workflow back: if its step "Deploy the Bicep and the core's image" has started before the app is stopped, the order is not certain. Then check step 4 with care.
3. Run the Deploy workflow, if it is not running yet. When that step has finished, and at least one minute after the stop, start the app with `az webapp start` and the same names. The smoke test waits up to 10 minutes for it.
4. Read the security history on `/admin#activity`. If the older core stored or deleted an event, it shows `event_audit_restarted`, and about a minute later `event_audit_checked` with the result `checked`. The alert `event_audit_restarted_<number>` is then expected. It can come a second time if the core was offline within the next 24 hours. If the older core changed nothing, there is no restart and no entry. In both cases the health sample must say `audit_mismatch` 0.

While the app is stopped, Azure answers Ring's callbacks with 403, and Ring does not send those again. A home of iteration 005 or later finds such a press in Ring's history and reports it late. The older home does not do that for a camera with official access. Choose a quiet time and keep the stop short.

Wait for smoke to pass and rerun the home updater. Database recovery is a separate operation.

Going back changes the program, not the data. The database keeps its new schema. After going back from iteration 005 to the release of 2 December 2026 (`77cf043`):

- The home finds no photo or clip for official-camera events that iteration 005 recorded.
- A press whose callback Ring repeats around the change can appear twice.
- Lost presses on a paired camera are no longer recovered.
- A home with controls turned on cannot connect to that core. Turn the controls off first.

## Enable controls on a hybrid connector

After the core and home connector run matching releases that support controls, choose the capabilities to enable in `/etc/ring-bridge/bridge.env` on the home VM. All three default to `false`.

| Setting | Set to `true` to enable |
| --- | --- |
| `BRIDGE_ARM_ENABLED` | Any signed-in agent, including a read-only or media-only connection, can request Arm Home or Arm Away for an owned household. Explicit automatic requests can execute immediately. Away to Home always requires a separate owner decision. |
| `BRIDGE_CAMERA_LIGHT_ENABLED` | Confirmed on, off and timed operation of supported Ring cameras' built-in lights. The client also needs the `control` scope. |
| `BRIDGE_DISARM_ENABLED` | Allow an owned home to advertise Disarm support. The owner must separately enable each home and approve every request. |

Check that `ring-bridge-start` passes the selected settings to Docker. On older VMs, update the launcher's Docker arguments from [the VM setup script](home/new-connector-vm.ps1) before restarting the connector. An image upgrade alone leaves the installed launcher in place. Run `ring-bridge-start`, check `get_health`, then inspect authenticated `tools/list` for `prepare_action` and `confirm_action`. If a command reports an unknown outcome, check the current device state before issuing another command.

### Optional private Disarm

Leave Disarm disabled until the owner is present for a controlled trial. Local all-in-one mode does not offer it.

1. The standard core identity has read access to Key Vault. Before PIN setup, authorize secret writes only at the individual `pin-hash` scope. Follow [Microsoft's secret-level role assignment instructions](https://learn.microsoft.com/en-us/azure/key-vault/general/rbac-guide) using the deployment outputs `coreIdentityPrincipalId` and `keyVaultName`. If a secret must exist to assign its role, create it once with a non-secret placeholder before first setup. Never replace an existing verifier. Never enter the PIN in the portal or a shell.
2. After enabling connector support, sign in to `/admin#disarm`. Choose a dedicated 6–8 digit bridge PIN, enter it twice and type **PIN**. A PIN change turns off Disarm for every household. Enable each owned household separately by typing **ENABLE**. To turn it off, type **DISABLE**. These changes require a sign-in less than five minutes old.
3. Use an authorized connection with the control scope and multi-round URL prompts. Verify the bridge address, sign in again and check the requesting client, household and countdown. Enter the PIN only on the private page and approve the single request. Return to the client to resume it within two minutes. Never dictate or type a PIN into chat. A restart cancels the request.
4. Five incorrect attempts trigger a HIGH event and lock Disarm for 15 minutes across restarts. After expiry, start a new request. Check the current alarm state before retrying any uncertain outcome.

### Approve a change from Away to Home

Check the household and both modes on the private bridge page, sign in when prompted, and approve or decline within two minutes. A compatible MCP client can offer to open the page and resume the request. If it returns `awaiting_confirmation`, finish the same request with `confirm_action` after approval. Opening the link alone leaves the alarm unchanged. Other clients receive a link to the same page.

### Receive automatic arming notices

Agents and other services with read access can subscribe to signed `ring.event` webhooks or use the authenticated MCP event stream. Each mediator can relay notices through its own channel. Use `get_events` with a saved cursor for catch-up. Match the household by `location_id`, correlate both events by `control.command_id`, and deduplicate by `event_id`.

- `control.arm_advance` identifies the intended action. This is an informational notice. Ring applies its configured exit delay.
- `control.arm_outcome` carries `control.outcome` and `control.advance_notice`. A failed advance notice does not cancel an authorized command.

The requester receives the command result and both notice statuses. A webhook returning HTTP 2xx establishes acceptance by a mediator. A stream write alone leaves receipt unconfirmed. If no eligible mediator is connected, the bridge records a failed attempt. The owner can check current alarm mode independently through `get_overview`.

## Configure official Ring callbacks

Open the private app's **Account linking** page, enter the four URLs and save. [Ring Developer Console](https://developer.amazon.com/ring/console/apps)

| Field | Production URL |
| --- | --- |
| Account Link URL | `https://<core-host>/ring/link` |
| App Homepage URL | `https://<core-host>/ring/home` |
| Token Exchange URL | `https://<core-host>/ring/token` |
| Webhook URL | `https://<core-host>/ring/webhook` |

Allow the tester account in the private app, select devices in Ring and complete linking. Keep the credentials CSV, account database and camera IDs outside Git. Install the private camera-pairing configuration on the VM and choose a UTC switchover time. When migrating a pilot, preserve the encrypted linked-account database and keep one process renewing its grant. Verify an actual signed detection for the paired camera. [Pairing and migration procedure](../specs/001-ring-mcp-bridge/quickstart.md#pair-an-official-ring-camera-with-the-connector)

## Manage the running bridge

| Task | Where and what to check |
| --- | --- |
| Health | Open `/admin` or call `get_health`. Check the home link, Ring session, push reception, database, backlog and data freshness. Use `/livez` and `/readyz` for HTTP monitoring. |
| Client access | Maintain client IDs, allowed redirects and scopes in `BRIDGE_AGENTS`, then deploy. Removing an agent from the listing revokes its access on subsequent checks. |
| Camera permissions | Open `/admin#cameras` to see all households and cameras. On the camera card, choose the person-detection action, enable media access, and check or clear each receiving service. Its existing approval covers both event recordings and on-demand capture. Clearing it withdraws both. Select **Save permissions** on that camera. **Include sound in clips** is a separate choice. |
| Event rules | Configure household rules in the core and connector. `push` stores and forwards, `store_only` makes events queryable without a push, and `drop` discards them. The camera page also offers a person-detection preference. [Rule examples](../README.md#events-from-shared-households) |
| Monitoring tools | Use `get_overview`, `list_devices`, `get_device`, `get_events` and `get_health`. Keep the returned cursor to resume a paged read. ChatGPT can also expose event subscription actions. Alarm mode is available as a status read. |
| Event recovery after a core restart | Each reader saves its own `next_cursor` for each household after processing a page. After a restart call `get_events` with that cursor and the same filters, process pages through `has_more: false`, and deduplicate by `event_id` across push and pull. A committed event can miss its webhook when the core stops. Webhook retries do not survive a restart. |
| Operator alerts | First verify the email address: Azure sends a one-time code that expires after 30 minutes, and an address that is not verified gets no alerts. The action group can show it as enabled all the same. Use **Resend** in the action group for a new code. Then use Azure Monitor's **Test action group** and check receipt on each configured channel. Verify a real fired/resolved rule evaluation separately. |

### Manage connections and investigate an action

Open `/admin#connections` after signing in as the owner. Check the effective rights for the intended connection and household. Shared homes are read-only. Disabling control for one connection persists across restarts. Restoring it is limited by the configured permissions. Revoking a connection also removes its media approvals. Read the confirmation carefully before revoking all connections. Risky edits require a recent sign-in and the displayed confirmation text.

Open `/admin#activity` and select a history. The command view preserves the first outcome alongside any later connector report. An unknown outcome can mean the action happened but the reply was lost. Check current state before making a new request. An accepted notice means a mediator acknowledged it. Only the recipient can verify display.

Use the control and media audit for confirmations, outcomes and access, or security and settings for PIN attempts, enrollment and permission changes. Filter by connection ID or outcome and use **Older entries** to page. Timestamps are UTC. Never put a PIN, access token or signed URL in a search.

### Check the audit copy before rollout

The hybrid template adds private containers `audit-90d` and `audit-1y` with protected append writes and expiry rules. Review the storage account's existing lifecycle policy before deploying, because Azure applies one policy per account. The pilot policies remain unlocked. Restrict administrative access to changing these policies and check the effective roles. The application uses managed identity and conditional appends. Its existing account-wide contributor role also supports media deletion. Do not treat this as proof of a locked policy or an append-only identity.

The core keeps an independent hash chain per retention class. Previously stored events stay readable until expiry and predate the verification anchor. Only control and media entries (90 days) and security and configuration entries (365 days) go to the daily append blobs. The 30-day event chain and local-only installations have no external copy.

For hybrid operation verify that the health rule receives `audit_mismatch`, `audit_lag_ms` and, when an unconfirmed copy expires, `audit_copy_gap`. A mismatch, a gap or a delay over one hour triggers the existing out-of-band rule. For a mismatch preserve both copies and stop relying on the affected history until independently reconciled. For lag, check managed identity access, storage reachability and policy configuration. The copier retries a matching prefix automatically. Never clear the cursor, overwrite the blob or remove a retention policy to quiet an alert.

Each active problem has its own alert, named by its `reason`, and each one ends on its own. When the core is silent, only `core_heartbeat_missing` is reported, because nothing is known about the rest.

The alert `event_audit_restarted_<number>` appears for 24 hours after an older version of the core ran on this database and the newer version took over again. The number is the entry in the security history on `/admin#activity`. If you did not go back to an older version, treat it as a possible change to the database. The entry `event_audit_checked` then gives the result of the check of the older part. The result `mismatch` also raises `audit_chain_mismatch`.

### Acknowledge a gap in audit copies

Hybrid retention still expires control and media records after 90 days and security and configuration records after one year. Starting with core migration 26, each affected chain retains the highest expired sequence without a confirmed archive copy. This warning survives a restart and successful transfers of newer entries. It does not establish that the archive lost bytes, since a write may have succeeded without an acknowledgment. Inspect the archive, record the affected range and reconciliation outcome in the incident record, and restore healthy shipping before acknowledging. Historical gaps before migration 26 require separate investigation.

With migration 27, the copier records the confirmed byte count and day with its cursor. If expiry removes an unconfirmed part of a day, it checks the actual length of that day’s blob and saves the offset adjustment before the next append. Retries and integrity checks use the same position. The retention periods and original hashed entries stay unchanged. The copier still reports a mismatch if the blob is shorter than its recorded confirmed prefix or retained bytes differ. Upgrading cannot establish a confirmed byte count for an earlier copy without this metadata.

When the alerts `audit_chain_mismatch` and `audit_copy_gap` are active together, investigate both. Preserve the evidence for the integrity check before handling the gap. Acknowledging the gap does not reset the saved offset.

An authorized database operator can inspect the outstanding markers with the following query.

```sql
SELECT chain, copy_gap_seq FROM audit_chain WHERE copy_gap_seq IS NOT NULL;
```

After the owner acknowledges the recorded incident, bind the reviewed chain and sequence as parameters to this statement. A zero row count means the marker changed, already cleared or still has retained entries awaiting copy. Recheck before proceeding. Acknowledgment preserves the archive cursor, chain and retention settings. It does not recover expired records.

```sql
UPDATE audit_chain SET copy_gap_seq = NULL
WHERE chain = @reviewed_chain AND copy_gap_seq = @reviewed_seq
  AND (copied_seq >= next_seq - 1 OR base_seq = next_seq - 1);
```

## Find and test the media tool

Ordinary sign-in at `/mcp` requests only `read`. Use the opt-in URL `https://<core-host>/mcp/media` for agents that need recorded event media or on-demand camera capture. It requests `read media`. The URL selects the sign-in flow. Access still requires a listed client, the owner's explicit consent and owner authentication.

1. **Obtain a media grant.** In ChatGPT, configure a custom MCP connection with the opt-in URL and OAuth. A separate connection lets you keep the ordinary monitoring connection. Start authorization. On the bridge page check the client identity, select **Allow camera media and sign in** and complete owner sign-in. Close the page to decline. The client must be listed for both scopes. A 401 challenge and protected-resource metadata show what can be requested.
2. **Verify authenticated discovery.** Inspect the new connection's authenticated MCP `tools/list` reply. Look for `share_event_media` in `result.tools[].name`. Use the connected server's tool scan when it exposes the discovery result. If the client hides the result, record this check as pending until you have protocol evidence for that client. Keep the token inside the client. A diagnostic client's grant proves only that client's access.
3. **Refresh ChatGPT's actions.** Refresh the app's tool list. Where the workspace offers **Action control**, open **Workspace settings → Apps → the Ring app → … → Action control**, review the new action and enable it. Start a new chat with the media connection and check that ChatGPT can select the tool. [ChatGPT app management](https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt)
4. **Test the approved camera and receiver.** Set their permission in `/admin#cameras`. Trigger a fresh detection and read it with `get_events`. Call `share_event_media` using the event's `location_id`, `device.id` (as `device_id`), `event_id`, the approved `receiver_id` and `kind` of `photo` or `clip`. For `pending`, retry after `retry_after_s`. For `ready`, have the receiver fetch the returned `uri` with its own credential. Verify the JPEG opens and the MP4 plays, including audio when enabled.

The owner page shows **Effective access** for each receiving service on the selected camera. Expand **Recent denied media handoffs** to compare the UTC timestamp, source IDs and receiver with the request. An older row may have no recorded reason. A denied share from the signed-in requester means its token passed the tool's media-scope check.

To request an event handoff, the signed-in requester needs both media scope and read access to the source household. The receiving service needs media scope, its own current credential and owner approval for that household and camera. A receiver can download its granted item with a media-only token. Owner browser playback is recorded separately from a receiver download.

To check ChatGPT image delivery, call `test_media_image` on the approved household and camera. It returns a synthetic JPEG with three colored shapes and reads no camera footage. Then call `share_event_media` for a fresh recorded photo with ChatGPT itself as the approved receiver. For photos up to 1 MiB the MCP reply includes image content. Larger photos, clips and shares addressed to another receiver use the authenticated item URL. A browser opening the URL on its own does not supply the receiving service's credential.

### Direct camera reads, event preferences and battery reports

Deploy the core first, then upgrade the Hyper-V connector to the matching release using the home update instructions above. Direct camera tools appear in authenticated `tools/list` once the enrolled connector advertises support. Use the media connection and approve that client for the individual camera. An existing approval for recorded media also authorizes that service to request on-demand captures from that camera. The same audio setting and capture limits apply. Verify authenticated discovery of `get_frame`, `get_burst` and `get_clip` before refreshing the connector in ChatGPT.

If Ring declines a fresh request, the reply contains no image. A busy transfer returns the retryable MCP error `CONNECTOR_BUSY`; wait for `retry_after_s` and repeat the request. `RATE_LIMITED` means a request or capture limit was reached.

| Tool | What to ask for |
| --- | --- |
| `get_frame` | A JPEG by camera ID. Pass `max_age_s` for a maximum age or `fresh: true` to request a new capture. The reply gives the capture time, source and age. |
| `get_burst` | Five to eight JPEGs from one short camera session. |
| `get_clip` | A recorded clip by event ID, or a finite 1–30 second capture by camera ID and duration. Fetch the private MP4 with the requesting client's credential. The reply includes three key frames and honors the camera sound setting. |
| `get_motion` | Recent motion and active rooms within the household and time window. Motion alone leaves occupancy unknown. |
| `get_history` | Device or household history from a starting timestamp. Use the returned cursor with the same filters until it disappears, including after an empty page. Shared households return retained events and applicable bridge controls. |
| `set_push_filter` | Change this client's delivery rules by household, device, event kind or priority. Each client can enable or mute eligible LOW notifications. FR-010 requires household-eligible HIGH and MEDIUM notifications for each connected client. |

Under **Camera permissions → Household event rules**, choose a camera, sensor type or alarm, optionally enter an event kind, and save **Push**, **Store only** or **Drop**. The connector remembers the last synchronized rules through a restart. Each battery camera defaults to six fresh captures or live sessions per rolling hour. Change its cap on the camera panel. Cached reads use no camera slot. The core also limits each client's requests through `BRIDGE_FRAMES_PER_HOUR` and `BRIDGE_CLIPS_PER_HOUR` (defaults 60 and 20).

For a ready clip, an authenticated receiving service can open `uri` with its bridge credential. When the requester is the receiver, `get_clip` and `share_event_media` also return `browser_playback_url`. Label this link **Browser playback** in the conversation. It opens the exact original MP4 in a browser after owner sign-in. Each new request or seek requires a valid owner session, receiver credential, camera approval, sound policy and item grant. The link expires within five minutes. If it expires during sign-in or the core restarts, request a new link for the same event. A new on-demand capture is a different item. No connector or Ring credential belongs in a browser address.

To repeat the synthetic playback check locally, install the Playwright Chromium headless shell and run the following from PowerShell. The test uses an isolated core, synthetic identities and generated MP4s. Chromium checks that playback advances and that audio decodes only for the sound-enabled fixture.

```powershell
npx playwright install --only-shell chromium
$env:RING_TEST_BROWSER_PLAYBACK = '1'
try { npx vitest run bridge/test/host/paired-camera.test.ts } finally { Remove-Item Env:RING_TEST_BROWSER_PLAYBACK }
```

Battery alerts use `BRIDGE_BATTERY_THRESHOLD_PCT` (default 20) and optional device overrides in `BRIDGE_BATTERY_THRESHOLDS`, for example `{"sample-device":30}`. A low reading or Ring low flag produces one alert until recovery. A weekly digest summarizes eligible devices in each owned household. The first maintenance run starts the seven-day interval. A client can mute the weekly report with a filter for `battery.digest` while keeping individual low-battery alerts.

Record those four results independently. If an operation returns HTTP 403, record whether it came from MCP authorization, a share call, a receiver download or Ring's upstream media request. Each checks different credentials or permissions. Keep tokens, item URLs and household data out of shared logs.
