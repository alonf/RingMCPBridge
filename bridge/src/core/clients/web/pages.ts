// The admin page's templates (T029; FR-040; UX U1-U5): pure functions of their data, written with
// hono's `html` helper, which escapes every value it is given. What comes from the home (the
// enrollment code, the connector's version) is such a value, never raw markup. Every status shows
// as a word and an icon, and every value with its time. English only.
import { html } from "hono/html";
import type { TimeZoneSource } from "../../managers/inquiry/index.ts";
import type { HealthPanel, Banner, StatusRow, Tone } from "./health-panel.ts";
import type { Notice } from "./owner-sessions.ts";
import type { Theme } from "./styles.ts";

type Html = ReturnType<typeof html>;

export const MEDIA_DELETE_CONFIRMATION = "DELETE";

/** Where the page's parts are served. */
export interface PagePaths {
  readonly page: string;
  readonly signIn: string;
  readonly signOut: string;
  readonly approve: string;
  readonly timeZone: string;
  readonly theme: string;
  readonly stylesheet: string;
  readonly script: string;
}

/** Why the sign-in page is shown again, as the owner reads it. */
export type SignInProblem =
  | "refused"
  | "not_owner"
  | "unavailable"
  | "invalid"
  | "expired"
  | "other_browser"
  | "signed_out";

/** The Enroll section's content. */
export type EnrollPanel =
  | { readonly kind: "none" }
  | { readonly kind: "unavailable" }
  | {
      readonly kind: "waiting";
      readonly keyId: string;
      readonly code: string;
      /** Until when the request waits, in the home's time. */
      readonly expiresAt: string;
      /** Whether the owner's sign-in is under 5 minutes old, so the form is shown. */
      readonly fresh: boolean;
    };

/** The Time zone section's content (DRIFT-001-81). */
export type TimeZonePanel =
  | { readonly kind: "unavailable" }
  | { readonly kind: "no_home" }
  | {
      readonly kind: "ready";
      /** The zone in use now, and where it came from. */
      readonly zone: string;
      readonly source: TimeZoneSource;
      /** The zones the owner may choose, the one in use among them. */
      readonly choices: readonly string[];
    };

/** The longest confirmation the form takes: a code with room for spaces. */
export const CONFIRMATION_MAX_LENGTH = 32;
// Letters, digits, the dash and spaces; the browser's pattern syntax wants the dash escaped.
const CONFIRMATION_PATTERN = "[0-9A-Za-z\\- ]+";

const ICONS: Readonly<Record<Tone, Html>> = {
  ok: html`<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
    <path
      fill="currentColor"
      d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm-1.2 14.4-4.2-4.2 1.4-1.4 2.8 2.8 5.8-5.8 1.4 1.4-7.2 7.2Z"
    />
  </svg>`,
  warn: html`<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
    <path
      fill="currentColor"
      d="M12 2 1 21h22L12 2Zm1 15h-2v-2h2v2Zm0-4h-2V9h2v4Z"
    />
  </svg>`,
  bad: html`<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
    <path
      fill="currentColor"
      d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm4.2 12.8-1.4 1.4L12 13.4l-2.8 2.8-1.4-1.4 2.8-2.8-2.8-2.8 1.4-1.4 2.8 2.8 2.8-2.8 1.4 1.4-2.8 2.8 2.8 2.8Z"
    />
  </svg>`,
  none: html`<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
    <path
      fill="currentColor"
      d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm5 11H7v-2h10v2Z"
    />
  </svg>`,
};

const SIGN_IN_PROBLEMS: Readonly<
  Record<SignInProblem, { readonly tone: Tone; readonly text: string }>
> = {
  refused: {
    tone: "warn",
    text: "The sign-in was cancelled or refused. Try again.",
  },
  not_owner: {
    tone: "bad",
    text: "Only the bridge's owner can open this page.",
  },
  unavailable: {
    tone: "warn",
    text: "Microsoft sign-in is not answering. Try again in a few minutes.",
  },
  invalid: {
    tone: "warn",
    text: "The sign-in could not be checked. Try again.",
  },
  expired: { tone: "warn", text: "That sign-in has ended. Sign in again." },
  other_browser: {
    tone: "warn",
    text: "The sign-in finished in a different browser. Sign in again from this one.",
  },
  signed_out: { tone: "ok", text: "You are signed out." },
};

const NOTICES: Readonly<
  Record<
    Exclude<Notice["kind"], "approved" | "time_zone_saved">,
    { readonly tone: Tone; readonly text: string }
  >
> = {
  media_save_unavailable: {
    tone: "warn",
    text: "The bridge could not check the camera settings. Your changes have not been applied.",
  },
  media_saved: { tone: "ok", text: "Camera permissions saved." },
  media_save_stale: {
    tone: "warn",
    text: "Camera settings changed since you opened this form. Review the current settings and submit your changes again.",
  },
  media_delete_stale: {
    tone: "warn",
    text: "No cached media was deleted. Sign in again to confirm deletion.",
  },
  media_save_unknown: {
    tone: "warn",
    text: "The bridge could not confirm the save. Reload the camera permissions before retrying.",
  },
  media_delete_unknown: {
    tone: "warn",
    text: "The bridge could not confirm deletion. Check storage availability, then retry deletion.",
  },
  media_cleanup_pending: {
    tone: "warn",
    text: "Access to the cached items has been withdrawn. The bridge will retry removing the stored files.",
  },
  media_deleted: { tone: "ok", text: "Cached camera media deleted." },
  not_pending: {
    tone: "warn",
    text: "That request has ended, or a newer one replaced it. Nothing was approved. Compare the code shown now.",
  },
  code_mismatch: {
    tone: "bad",
    text: "The code you typed does not match the request's. Nothing was approved. Check the connector's log, then type its code again.",
  },
  sign_in_stale: {
    tone: "warn",
    text: "Your sign-in is more than 5 minutes old, so nothing was approved. Sign in again, then approve.",
  },
  not_serving: {
    tone: "warn",
    text: "This core is not serving right now, so nothing was approved. Try again in a minute.",
  },
  unavailable: {
    tone: "bad",
    text: "The bridge's database did not answer, so nothing was approved. Try again in a moment.",
  },
  outcome_unknown: {
    tone: "bad",
    text: "The bridge's database did not answer while approving. Reload the page to see whether the connector was approved.",
  },
  time_zone_invalid: {
    tone: "bad",
    text: "That is not a time zone the bridge knows. Nothing was saved. Choose one from the list.",
  },
  time_zone_not_saved: {
    tone: "bad",
    text: "The bridge's database did not answer, so the time zone was not saved. Try again in a moment.",
  },
  no_home: {
    tone: "warn",
    text: "The home has not reported its location yet, so there is no time zone to set. Try again once the connector links.",
  },
};

/** The page shown to anyone not signed in. */
export function signInPage(view: {
  readonly paths: PagePaths;
  readonly theme: Theme;
  readonly problem: SignInProblem | undefined;
}): Html {
  const problem =
    view.problem === undefined ? undefined : SIGN_IN_PROBLEMS[view.problem];
  return frame({
    paths: view.paths,
    theme: view.theme,
    title: "Sign in · Ring MCP Bridge",
    formToken: undefined,
    body: html`<main id="main" class="signed-out">
      <section class="card" aria-labelledby="sign-in-title">
        <h1 id="sign-in-title">Admin page</h1>
        ${problem === undefined ? "" : message(problem.tone, problem.text)}
        <p>
          Only the bridge's owner can open this page. Sign in with your
          Microsoft account; it asks for your password again.
        </p>
        <a class="button primary" href="${view.paths.signIn}">Sign in</a>
      </section>
    </main>`,
  });
}

/** The admin page for the signed-in owner. */
export function adminPage(view: {
  readonly paths: PagePaths;
  readonly theme: Theme;
  readonly formToken: string;
  readonly health: HealthPanel;
  readonly enroll: EnrollPanel;
  readonly timeZone: TimeZonePanel;
  readonly disarm?: Html | undefined;
  readonly connections?: Html | undefined;
  readonly activity?: Html | undefined;
  readonly cameras?: Html;
  readonly mediaDelete?: { readonly action: string; readonly fresh: boolean };
  readonly notice: Notice | undefined;
}): Html {
  const mediaLinks = html`
    ${view.connections ? html`<li><a href="${view.paths.page}#connections">Connections</a></li>` : ""}
    ${view.activity ? html`<li><a href="${view.paths.page}#activity">Control activity</a></li>` : ""}
    ${view.disarm ? html`<li><a href="${view.paths.page}#disarm">Alarm controls</a></li>` : ""}
    ${view.cameras !== undefined ? html`<li><a href="${view.paths.page}#cameras">Camera permissions</a></li>` : ""}
    ${view.mediaDelete ? html`<li><a href="${view.paths.page}#media-storage">Cached camera media</a></li>` : ""}
  `;
  return frame({
    paths: view.paths,
    theme: view.theme,
    title: "Admin · Ring MCP Bridge",
    formToken: view.formToken,
    body: html`<details class="menu">
        <summary>Menu</summary>
        ${navigation(view.paths, "Sections menu", mediaLinks)}
      </details>
      <div class="shell">
        <div class="side">
          ${navigation(view.paths, "Sections", mediaLinks)}
        </div>
        <main id="main">
          <h1 class="page-title">Bridge admin</h1>
          ${view.notice === undefined ? "" : notice(view.notice)}
          ${healthSection(view.health, view.paths)}
          ${enrollSection(view.enroll, view.formToken, view.paths)}
          ${timeZoneSection(view.timeZone, view.formToken, view.paths)}
          ${view.disarm ?? ""} ${view.connections ?? ""} ${view.activity ?? ""}
          ${view.cameras ?? ""}
          ${
            view.mediaDelete
              ? html`<section id="media-storage" class="card">
                  <h2>Cached camera media</h2>
                  ${
                    view.mediaDelete.fresh
                      ? html`<form
                          action="${view.mediaDelete.action}"
                          method="post"
                        >
                          <input
                            type="hidden"
                            name="form_token"
                            value="${view.formToken}"
                          />
                          <label
                            >Type ${MEDIA_DELETE_CONFIRMATION} to delete cached
                            photos and clips for all households
                            <input
                              type="text"
                              name="confirm"
                              required
                              pattern="${MEDIA_DELETE_CONFIRMATION}"
                              autocomplete="off"
                              spellcheck="false"
                            />
                          </label>
                          <button type="submit">
                            Delete all cached camera media
                          </button>
                        </form>`
                      : html`<p>
                            Deleting cached media requires a sign-in less than
                            five minutes old.
                          </p>
                          <a
                            class="button"
                            href="${view.paths.signIn}?then=media-storage"
                            >Sign in again to delete cached media</a
                          >`
                  }
                </section>`
              : ""
          }
        </main>
      </div>`,
  });
}

/** The Health section alone: in the page, and as the poll's answer. */
export function healthSection(panel: HealthPanel, paths: PagePaths): Html {
  return html`<section id="health" class="card" aria-labelledby="health-title">
    <div class="card-head">
      <h2 id="health-title">Health</h2>
      ${panel.asOf === undefined ? "" : html`<span class="as-of">as of ${panel.asOf}</span>`}<a
        class="button"
        href="${paths.page}"
        data-refresh
        >Refresh</a
      >
    </div>
    ${panel.banners.length === 0 ? "" : html`<div class="banners">${panel.banners.map(banner)}</div>`}
    ${
      panel.rows.length === 0
        ? html`<p class="hint">No health could be read.</p>`
        : html`<ul class="rows">
            ${panel.rows.map(row)}
          </ul>`
    }
  </section>`;
}

/** The poll's answer once the session has ended. */
export function signedOutHealth(paths: PagePaths): Html {
  return html`<section id="health" class="card" aria-labelledby="health-title">
    <div class="card-head"><h2 id="health-title">Health</h2></div>
    <div class="banner banner-warn">
      ${ICONS.warn}<strong>You are signed out</strong>
      <p>
        Your session ended. <a href="${paths.page}">Sign in again</a> to see the
        health.
      </p>
    </div>
  </section>`;
}

/** The bridge PIN applies to the owner. Enabling Disarm is per owned household. */
export function disarmSettings(view: {
  token: string;
  configured: boolean;
  enabled: readonly string[];
  locked: boolean;
  fresh: boolean;
  capable: boolean;
  homes: readonly {
    name: string;
    ownership: string;
    location_id: string;
    alarm_mode?: string;
    as_of?: number;
  }[];
}): Html {
  const field = (operation: string) =>
    html`<input type="hidden" name="form_token" value="${view.token}" /><input
        type="hidden"
        name="operation"
        value="${operation}"
      /><label
        >Type <strong>${operation.toUpperCase()}</strong> to confirm<input
          name="confirmation"
          autocomplete="off"
          required
      /></label>`;
  const title = view.configured ? "Change PIN" : "Set PIN";
  return html`<section
    id="disarm"
    class="card owner-access"
    aria-labelledby="control-title"
  >
    <h2 id="control-title">Alarm controls</h2>
    <p>
      Automatic arm requests are available to signed-in connections for owned
      homes with arming enabled. Disarm requires control access, a supported
      private confirmation prompt and your bridge PIN every time.
    </p>
    ${view.locked ? html`<p role="alert">Disarm locked after five incorrect PINs. Try again after 15 minutes.</p>` : ""}
    ${!view.fresh ? html`<p><a href="/admin/sign-in">Sign in again</a> to make security changes.</p>` : ""}
    ${view.homes.map((h) => {
      const enabled = view.enabled.includes(h.location_id);
      const owned = h.ownership === "owned";
      const reason = !owned
        ? "Shared · Read only"
        : !view.configured
          ? "Set your bridge PIN first"
          : !view.capable
            ? "Connector offline or Disarm disabled on the connector"
            : view.locked
              ? "Temporarily locked"
              : enabled
                ? "Enabled for eligible connections"
                : "Off";
      return html`<article>
        <h3>${h.name} · ${owned ? "Owned" : "Shared"}</h3>
        <p class="hint">
          <bdi>${h.location_id}</bdi> · Alarm: ${h.alarm_mode ?? "unknown"}
          ${h.as_of ? new Date(h.as_of).toISOString() : ""}
        </p>
        <p>Disarm · ${reason}</p>
        ${owned ? html`<a href="#connections">Review connection permissions</a>` : html`<p>Alarm and light controls unavailable.</p>`}
        ${
          owned && view.fresh && (enabled || (view.configured && view.capable))
            ? html`<form method="post" action="/admin/disarm">
                <input
                  type="hidden"
                  name="home"
                  value="${h.location_id}"
                />${field(enabled ? "disable" : "enable")}
                <button type="submit">
                  ${enabled ? "Disable" : "Enable"} Disarm for ${h.name}
                </button>
              </form>`
            : ""
        }
      </article>`;
    })}
    <h3>Bridge PIN · ${view.configured ? "Set" : "Not set"}</h3>
    ${
      view.fresh
        ? html`<details>
            <summary>${title}</summary>
            <form method="post" action="/admin/disarm" autocomplete="off">
              <p>
                Choose 6 to 8 digits, different from your Ring PIN. Changing
                this PIN switches Disarm off for all homes. Enable each home
                separately afterwards.
              </p>
              <label
                >New bridge PIN<input
                  type="password"
                  name="pin"
                  autocomplete="new-password"
                  inputmode="numeric"
                  pattern="[0-9]{6,8}"
                  required
              /></label>
              <label
                >Repeat PIN<input
                  type="password"
                  name="repeat"
                  autocomplete="new-password"
                  inputmode="numeric"
                  pattern="[0-9]{6,8}"
                  required
              /></label>
              ${field("pin")}<button type="submit">${title}</button>
            </form>
          </details>`
        : ""
    }
  </section>`;
}
/** The freshly signed-in owner chooses one transition for the household shown. */
export function armConfirmationPage(view: {
  disarm?: boolean;
  client: string;
  expiresAt: number;
  remainingMs: number;
  paths: PagePaths;
  theme: Theme;
  formToken: string;
  name: string;
  home: string;
}): Html {
  return frame({
    ...view,
    title: view.disarm
      ? "Confirm Disarm · Ring MCP Bridge"
      : "Confirm Away to Home · Ring MCP Bridge",
    body: html`<main id="main" class="signed-out">
      <section class="card" aria-labelledby="arm-title">
        <h1 id="arm-title">
          ${view.disarm ? "Disarm this household?" : "Change from Away to Home?"}
        </h1>
        <p>${view.name} (${view.home})</p>
        <p>Requested by <bdi>${view.client}</bdi></p>
        <p>
          Expires at <time>${new Date(view.expiresAt).toISOString()}</time> ·
          <span role="timer" data-remaining-ms="${view.remainingMs}"
            >${Math.ceil(view.remainingMs / 1000)} seconds left</span
          >
        </p>
        <p>
          ${view.disarm ? "This stops alarm protection and may not cancel a monitoring response." : "Home mode can leave some sensors unarmed."}
          Approving lets the requesting agent make this change once before the
          request expires.
        </p>
        <form method="post">
          <input
            type="hidden"
            name="form_token"
            value="${view.formToken}"
          />${view.disarm ? html`<label>Bridge PIN<input type="password" name="pin" inputmode="numeric" autocomplete="off" maxlength="8" required /></label>` : ""}<button
            type="submit"
            formnovalidate
            name="decision"
            value="decline"
          >
            Decline
          </button>
          <button type="submit" name="decision" value="approve">
            ${view.disarm ? "Approve Disarm" : "Approve Away to Home"}
          </button>
        </form>
      </section>
    </main>`,
  });
}

/** A page for a request the admin page cannot take, such as a form from another site. */
export function refusedPage(view: {
  readonly paths: PagePaths;
  readonly theme: Theme;
  readonly text: string;
}): Html {
  return frame({
    paths: view.paths,
    theme: view.theme,
    title: "Not done · Ring MCP Bridge",
    formToken: undefined,
    body: html`<main id="main" class="signed-out">
      <section class="card" aria-labelledby="refused-title">
        <h1 id="refused-title">Nothing was done</h1>
        ${message("bad", view.text)}
        <a class="button" href="${view.paths.page}">Back to the admin page</a>
      </section>
    </main>`,
  });
}

function frame(view: {
  readonly paths: PagePaths;
  readonly theme: Theme;
  readonly title: string;
  readonly formToken: string | undefined;
  readonly body: Html;
}): Html {
  const other: Theme = view.theme === "light" ? "dark" : "light";
  return html`<!doctype html>
    <html lang="en" data-theme="${view.theme}">
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>${view.title}</title>
        <link rel="stylesheet" href="${view.paths.stylesheet}" />
        <script src="${view.paths.script}" defer></script>
      </head>
      <body data-signed-in="${view.formToken === undefined ? "no" : "yes"}">
        <a class="skip" href="#main">Skip to the content</a>
        <header class="top">
          <span class="brand">Ring MCP Bridge</span>
          <form method="post" action="${view.paths.theme}" data-theme-switch>
            <input type="hidden" name="theme" value="${other}" /><button
              type="submit"
            >
              ${other === "light" ? "Light theme" : "Dark theme"}
            </button>
          </form>
          ${view.formToken === undefined ? "" : html`<form method="post" action="${view.paths.signOut}"><input type="hidden" name="form_token" value="${view.formToken}" /><button type="submit">Sign out</button></form>`}
        </header>
        ${view.body}
      </body>
    </html>`;
}

function navigation(paths: PagePaths, label: string, mediaLinks: Html): Html {
  return html`<nav aria-label="${label}">
    <ul class="nav-list">
      <li><a href="${paths.page}#health">Health</a></li>
      <li><a href="${paths.page}#enroll">Enroll connector</a></li>
      <li><a href="${paths.page}#time-zone">Time zone</a></li>
      ${mediaLinks}
    </ul>
  </nav>`;
}

function enrollSection(
  panel: EnrollPanel,
  formToken: string,
  paths: PagePaths,
): Html {
  return html`<section id="enroll" class="card" aria-labelledby="enroll-title">
    <div class="card-head"><h2 id="enroll-title">Enroll connector</h2></div>
    ${enrollBody(panel, formToken, paths)}
  </section>`;
}

function enrollBody(
  panel: EnrollPanel,
  formToken: string,
  paths: PagePaths,
): Html {
  switch (panel.kind) {
    case "none":
      return html`<p>
        No connector is asking to enroll. After you run the setup and start the
        connector, its request shows here for 10 minutes.
      </p>`;
    case "unavailable":
      return message(
        "bad",
        "The enrollment request could not be read: the bridge's database did not answer. Reload the page in a moment.",
      );
    case "waiting":
      return html`<p>
          A connector asks to enroll. Compare this code with the one the setup
          printed and the connector's log shows:
        </p>
        <p class="code">${panel.code}</p>
        <p class="hint">
          Approve only if it matches the code the setup printed at home. The
          request waits until ${panel.expiresAt}. Approving makes this connector
          the home's only one: any older connector key is revoked.
        </p>
        ${panel.fresh ? approveForm(panel.keyId, formToken, paths) : signInAgain(paths)}`;
  }
}

function approveForm(keyId: string, formToken: string, paths: PagePaths): Html {
  return html`<form method="post" action="${paths.approve}">
    <input type="hidden" name="form_token" value="${formToken}" />
    <input type="hidden" name="key_id" value="${keyId}" />
    <div class="field">
      <label for="confirmation"
        >Type the code from the connector's log to approve</label
      >
      <input
        id="confirmation"
        name="confirmation"
        required
        autocomplete="off"
        autocapitalize="characters"
        spellcheck="false"
        maxlength="${CONFIRMATION_MAX_LENGTH}"
        pattern="${CONFIRMATION_PATTERN}"
        aria-describedby="confirmation-hint"
      />
    </div>
    <p id="confirmation-hint" class="hint">
      Letters and digits; the dash and spaces may be left out.
    </p>
    <button class="primary" type="submit">Approve</button>
  </form>`;
}

function signInAgain(paths: PagePaths): Html {
  return html`<p>
      Approving needs a sign-in less than 5 minutes old. Sign in again, then
      compare and approve.
    </p>
    <a class="button primary" href="${paths.signIn}?then=enroll"
      >Sign in again</a
    >`;
}

function timeZoneSection(
  panel: TimeZonePanel,
  formToken: string,
  paths: PagePaths,
): Html {
  return html`<section
    id="time-zone"
    class="card"
    aria-labelledby="time-zone-title"
  >
    <div class="card-head"><h2 id="time-zone-title">Time zone</h2></div>
    ${timeZoneBody(panel, formToken, paths)}
  </section>`;
}

function timeZoneBody(
  panel: TimeZonePanel,
  formToken: string,
  paths: PagePaths,
): Html {
  switch (panel.kind) {
    case "unavailable":
      return message(
        "bad",
        "The time zone could not be read: the bridge's database did not answer. Reload the page in a moment.",
      );
    case "no_home":
      return html`<p>
        The home has not reported its location yet. Once the connector links,
        choose its time zone here.
      </p>`;
    case "ready":
      return html`${zoneInUse(panel.zone, panel.source)}
      ${timeZoneForm(panel, formToken, paths)}`;
  }
}

function zoneInUse(zone: string, source: TimeZoneSource): Html {
  switch (source) {
    case "owner":
      return html`<p>
        Times in agents' answers and on this page are in
        <strong>${zone}</strong>, which you chose.
      </p>`;
    case "ring":
      return html`<p>
        Times in agents' answers and on this page are in
        <strong>${zone}</strong>, from Ring. Choose another to use it instead.
      </p>`;
    case "utc":
      return message(
        "warn",
        "Ring gives no time zone the bridge can use, so times are in UTC. Choose your home's time zone and save it.",
      );
  }
}

// With no zone but UTC's, the page's script starts the list at the browser's own zone.
function timeZoneForm(
  panel: Extract<TimeZonePanel, { readonly kind: "ready" }>,
  formToken: string,
  paths: PagePaths,
): Html {
  const browserDefault = panel.source === "utc";
  return html`<form method="post" action="${paths.timeZone}">
    <input type="hidden" name="form_token" value="${formToken}" />
    <div class="field">
      <label for="time-zone-choice">Home time zone</label>
      <select
        id="time-zone-choice"
        name="time_zone"
        aria-describedby="time-zone-hint"
        ${browserDefault ? html` data-browser-default` : ""}
      >
        ${panel.choices.map(
          (choice) =>
            html`<option
              value="${choice}"
              ${choice === panel.zone ? html` selected` : ""}
            >
              ${choice}
            </option>`,
        )}
      </select>
    </div>
    <p id="time-zone-hint" class="hint">
      ${browserDefault ? "The list starts at your browser's time zone when the page can tell it." : "The list starts at the time zone in use."}
    </p>
    <button class="primary" type="submit">Save time zone</button>
  </form>`;
}

function notice(shown: Notice): Html {
  if (shown.kind === "time_zone_saved") {
    return message("ok", `Saved. Times are now in ${shown.zone}.`, "status");
  }
  if (shown.kind === "approved") {
    const revoked =
      shown.revoked === 0
        ? ""
        : ` ${String(shown.revoked)} older connector key${shown.revoked === 1 ? " was" : "s were"} revoked.`;
    return message(
      "ok",
      `Approved. The connector links within a minute.${revoked}`,
      "status",
    );
  }
  const { tone, text } = NOTICES[shown.kind];
  return message(tone, text, "status");
}

function message(tone: Tone, text: string, role?: "status"): Html {
  const shade = tone === "none" ? "warn" : tone;
  return html`<div
    class="banner banner-${shade}"
    ${role === undefined ? "" : html` role="${role}"`}
  >
    ${ICONS[tone]}
    <p>${text}</p>
  </div>`;
}

function banner(shown: Banner): Html {
  return html`<div class="banner banner-${shown.tone}">
    ${ICONS[shown.tone]}<strong>${shown.title}</strong>
    <p>${shown.action}</p>
  </div>`;
}

function row(shown: StatusRow): Html {
  return html`<li class="row">
    <span class="row-label">${shown.label}</span
    ><span class="badge tone-${shown.tone}"
      >${ICONS[shown.tone]}${shown.word}</span
    ><span class="row-detail">${shown.detail}</span>
  </li>`;
}
