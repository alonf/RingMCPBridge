import { html } from "hono/html";
import type { AdminManager } from "../../managers/admin/index.ts";
type Agent = Awaited<ReturnType<AdminManager["connections"]>>[number];
type History = Awaited<ReturnType<NonNullable<AdminManager["activity"]>>>;

function clientFields(token: string, client: string) {
  return html`<input type="hidden" name="form_token" value="${token}" /><input
      type="hidden"
      name="client"
      value="${client}"
    />`;
}
function revoke(token: string, agent?: Agent) {
  const text = agent ? "Revoke connection" : "Revoke all connections";
  const phrase = agent ? "REVOKE" : "REVOKE ALL";
  return html`<details class="access-revoke">
    <summary>${text}</summary>
    <p>
      ${agent ? "Stop access for this connection." : "Stop access for every listed connection."}
      Revoked entries remain blocked across restarts. This also removes media
      approvals.
    </p>
    <form action="/admin/connections" method="post">
      ${clientFields(token, agent?.client_id ?? "")}
      <input
        name="operation"
        type="hidden"
        value="${agent ? "revoke" : "all"}"
      />
      <label
        >Type <strong>${phrase}</strong> to confirm<input
          name="confirmation"
          autocomplete="off"
          required
      /></label>
      <button type="submit">${text}</button>
    </form>
  </details>`;
}
/** The owner's mark for a receiver that is not an agent (FR-016, K17). */
function photoSize(token: string, agent: Agent) {
  return html`<details>
    <summary>Change photo size</summary>
    <p>
      Mark this connection only if it is an external service, such as face
      recognition. It then receives larger event photos from the cameras you
      approved for it. Agents receive at most 1280 pixels.
    </p>
    <form action="/admin/connections" method="post">
      ${clientFields(token, agent.client_id)}<input
        type="hidden"
        name="operation"
        value="service"
      />
      <label class="check"
        ><input
          type="checkbox"
          name="enabled"
          value="yes"
          ${agent.externalService ? "checked" : ""}
        />
        External service</label
      >
      <label
        >Type <strong>SAVE</strong> to confirm<input
          name="confirmation"
          autocomplete="off"
          required
      /></label>
      <button type="submit">Save photo size</button>
    </form>
  </details>`;
}
export function connectionCards(
  agents: readonly Agent[],
  token: string,
  fresh: boolean,
  arm: boolean,
  lights: boolean,
  eligible: boolean,
) {
  return html`<section
    class="card owner-access"
    id="connections"
    aria-labelledby="access-title"
  >
    <div class="card-head">
      <h2 id="access-title">Connections</h2>
      <a href="#activity">Activity history</a>
    </div>
    <p>
      Permission changes apply to all owned homes. Shared homes remain read
      only. The bridge checks each signed-in grant on every call. After adding a
      scope, reconnect and approve it.
    </p>
    ${fresh ? "" : html`<p><a href="/admin/sign-in">Sign in again</a> to change access.</p>`}
    <div class="connection-grid">
      ${agents.map((agent) => {
        const revoked = agent.revoked_at !== undefined;
        const control = !revoked && agent.scopes.includes("control");
        const canEdit = control || agent.controlDisabled;
        const reason = revoked
          ? "Revoked"
          : !control
            ? "Control permission off"
            : !eligible
              ? "No enabled home or connector unavailable"
              : "Requires a control grant, URL prompt and owner PIN";
        return html`<article class="connection">
          <h3>${agent.platform ?? "MCP client"}</h3>
          <bdi class="hint">${agent.client_id}</bdi>
          <p class="${revoked ? "tone-bad" : "tone-ok"}">
            ${revoked ? "× Revoked" : "✓ Listed"} ·
            ${revoked ? "No access" : agent.scopes.join(", ") || "No scopes"}
          </p>
          <dl>
            <dt>Automatic arm</dt>
            <dd>
              ${revoked ? "Blocked" : arm ? "Any signed-in connection" : "Unavailable on connector"}
            </dd>
            <dt>Camera lights</dt>
            <dd>
              ${control && lights ? "Control grant and confirmation required" : "Unavailable"}
            </dd>
            <dt>Event photos</dt>
            <dd>
              ${revoked || !agent.scopes.includes("media") ? "Unavailable" : agent.externalService ? "External service: larger photos from approved cameras" : "Agent: up to 1280 pixels"}
            </dd>
            <dt>Disarm</dt>
            <dd>${reason}</dd>
          </dl>
          ${
            !revoked && fresh && canEdit
              ? html`<details>
                  <summary>Change control permission</summary>
                  <form action="/admin/connections" method="post">
                    ${clientFields(token, agent.client_id)}<input
                      type="hidden"
                      name="operation"
                      value="control"
                    />
                    <label class="check"
                      ><input
                        type="checkbox"
                        name="enabled"
                        value="yes"
                        ${control ? "checked" : ""}
                      />
                      Allow control</label
                    >
                    <label
                      >Type <strong>SAVE</strong> to confirm<input
                        name="confirmation"
                        autocomplete="off"
                        required
                    /></label>
                    <button type="submit">Save permission</button>
                  </form>
                </details>`
              : !revoked && !canEdit
                ? html`<p class="hint">
                    Control is outside this client's configured scopes.
                  </p>`
                : ""
          }
          ${!revoked && fresh && agent.scopes.includes("media") ? photoSize(token, agent) : ""}
          ${!revoked && fresh ? revoke(token, agent) : ""}
        </article>`;
      })}
    </div>
    ${agents.length ? "" : html`<p>No connections configured.</p>`}
    ${fresh && agents.some((agent) => agent.revoked_at === undefined) ? revoke(token) : ""}
  </section>`;
}
export function historyPage(
  history: History,
  client: string,
  outcome: string,
  older: boolean,
  category = "commands",
) {
  const next =
    history.next &&
    new URLSearchParams({
      client,
      outcome,
      category,
      at: String(history.next.at),
      id: history.next.id,
    });
  return html`<section
    class="card owner-access"
    id="activity"
    aria-labelledby="activity-title"
  >
    <h2 id="activity-title">Control activity</h2>
    <form action="/admin#activity" method="get" class="filters">
      <label
        >History<select name="category">
          ${[
            ["commands", "Control commands"],
            ["audit-90d", "Control and media audit"],
            ["audit-1y", "Security and settings audit"],
          ].map(
            ([key, title]) =>
              html`<option value="${key}" ${category === key ? "selected" : ""}>
                ${title}
              </option>`,
          )}
        </select></label
      >
      <label
        >Connection ID<input
          name="client"
          maxlength="400"
          value="${client}"
          placeholder="All connections"
      /></label>
      <label
        >Outcome<select name="outcome">
          ${["", "done", "not_done", "unknown", "allowed", "denied", "accepted", "unconfirmed", "confirmed", "approved", "locked", "rejected", "owner_declined"].map((value) => html`<option value="${value}" ${outcome === value ? "selected" : ""}>${value.replaceAll("_", " ") || "All outcomes"}</option>`)}
        </select></label
      >
      <button type="submit">Search</button>
    </form>
    <p class="hint">
      Times in UTC. Accepted means a mediator acknowledged a notice. Delivery to
      a person remains unverified.
    </p>
    ${history.rows.length ? "" : html`<p>No matching entries.</p>`}
    ${history.rows.map(
      (row) =>
        html`<details class="command">
          <summary>
            <time>${new Date(row.at).toISOString()}</time> ·
            ${row.action.replaceAll("_", " ")} ·
            ${row.outcome.replaceAll("_", " ")} · <bdi>${row.client}</bdi>
          </summary>
          <dl>
            <dt>Household</dt>
            <dd>${row.home}</dd>
            ${
              "reference" in row
                ? html`<dt>Sequence</dt>
                    <dd>${row.id}</dd>
                    <dt>Subject</dt>
                    <dd>${row.subject}</dd>
                    <dt>Reference</dt>
                    <dd>${row.reference}</dd>`
                : html`<dt>Command</dt>
                    <dd>${row.id}</dd>
                    <dt>Advance notice</dt>
                    <dd>${row.advance}</dd>
                    <dt>Original outcome</dt>
                    <dd>${row.outcome}</dd>
                    <dt>Outcome notice</dt>
                    <dd>${row.after}</dd>
                    <dt>Connector report</dt>
                    <dd>
                      ${row.reported}
                      ${row.reportedAt ? new Date(row.reportedAt).toISOString() : ""}
                    </dd>`
            }
          </dl>
        </details>`,
    )}
    ${older ? html`<a href="/admin?${new URLSearchParams({ client, outcome, category }).toString()}#activity">Newest entries</a> · ` : ""}
    ${next ? html`<a href="/admin?${next.toString()}#activity">Older entries</a>` : "End of results"}
  </section>`;
}
