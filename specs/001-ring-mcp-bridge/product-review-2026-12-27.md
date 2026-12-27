# Ring MCP Bridge owner input for iteration 005

**Product review · 27 December 2026**

These 14 answers inform scope and acceptance criteria. They carry no workshop receipt or lifecycle verdict. Implementation, deployment, publication and live testing require separate authorization.

The owner confirmed the Deep review depth and retained the [earlier users and stakeholders description](workshop/product-domain.md#users-and-stakeholders) unchanged. The original problem statement and system description stand alongside the later additions.

## Users and stakeholders

- **Primary user:** the author, who owns the Ring account and uses AI agents daily (known).
- **Secondary users:** other Ring owners who use the public MIT-licensed GitHub project (known).
- **Who can be harmed:**
  - The author's household, through a wrong arm/disarm or a missed alert.
  - The owners of locations shared with the author. Their consent and privacy are involved.
  - Visitors and passers-by who appear on camera.
  - The author's Ring account, which can be blocked or terminated.

The [original operator entry](workshop/product-domain.yml#L14) also applies. The author operates the first installation. Other users operate their own installations.

**Original purpose · 23 October 2026**

Let an AI agent know what is happening at home (doorbell, motion, sensors, alarm, flood) in real time, reason about it, and act within safe limits.

## Pain and current workaround

- **Today:** the Ring app, Alexa Announce, and Ring notification emails that ChatGPT reads and reacts to (known).
- **The gap:** information reaches the agent late, the agent sees no device or sensor state, and it cannot act.

### Owner-confirmed addition · 27 December 2026

The operating bridge now addresses much of the original problem. The remaining gaps include reliable outage recovery, delivery verification and appropriate image quality for authorized downstream services. The owner retained the original problem statement above. “Today” refers to the original workshop date.

## Existing system and context

### Original system description · 23 October 2026

The owner confirmed the [earlier description](workshop/product-domain.yml#L24). Ring MCP Bridge began as a new integration between MCP clients such as Claude Code and ChatGPT and the Ring cloud through official and community interfaces. Current Ring information depends on cloud connectivity. The original installation included one owned household in Israel with Ring Alarm, contact, motion and flood sensors, cameras and doorbells. Shared households depend on configuration and permissions.

### Bridge in operation · 27 December 2026

The owner confirmed this addition. The operating bridge has an Azure-hosted core and a continuously running home connector. It uses official Ring callbacks and media access alongside community interfaces. It provides persistent event storage, independent client cursors and proactive notifications. Existing integrations include ChatGPT Dot, Claude and authorized external media recipients such as KnownFaces.

The direction for iteration 005 is to extend this architecture while preserving compatibility, permissions and operational continuity.

## Constraints

The owner confirmed this classification on 27 December 2026. Retain applicable existing constraints and introduce no additional constraints at this stage.

- Staffing, MIT licensing with compatible dependencies, and the existing hosting arrangement remain acceptable.
- Current Ring information depends on the Ring cloud. Provider capabilities, API limits and data availability constrain the bridge. Community interface compatibility and account exposure remain operational risks.
- Keep the [original uncertainties](workshop/product-domain.md#constraints) in the historical record. The private partner application and hybrid Azure deployment work for this installation. Official history returned both December 16 doorbell recordings. Direct community API access from Azure remains unverified and is unnecessary for this deployment.
- Architecture, recovery requirements, media permissions, development practices and live-operation approvals remain in their respective areas. This classification changes none of them.

## Outcomes and success metrics

The owner confirmed the [original success measures](workshop/product-domain.md#success-metrics-confirmed), the following [specification targets](spec.md#measurable-outcomes) and two additional quality measures on 27 December 2026. Recovery and delivery acceptance tests remain open.

- HIGH events must reach every connected agent within 10 seconds of the trigger. The 95th percentile goal is 5 seconds. MEDIUM events must arrive within 30 seconds. Bridge processing must take at most 0.5 seconds at the 95th percentile. Snapshots must never delay delivery.
- Run for at least seven consecutive days without a manual Ring sign-in. A new self-hosting user should receive their first event within 15 minutes of cloning. High-risk actions require valid authorization under SC-004.
- After an interruption, readers must recover 100% of eligible events with no duplicate logical events. Detect connection failures within two minutes and notify the owner of bridge failure within 15 minutes.
- **Recovery accuracy.** Recovered events retain their original priority. Label estimated occurrence times explicitly. Keep the recording interval and update the evidence if a late callback provides the trigger time.
- **Image quality.** Verify correct aspect ratio and retained detail for authorized external recipients using synthetic images. Preserve existing permissions and the 1280-pixel agent limit. Recovery takes precedence and image work remains subject to capacity.

## MVP, non-goals and long-term vision

On 27 December 2026 the owner confirmed the [original scope](workshop/product-domain.md#mvp-confirmed), v1 exclusions and vision with three clarifications. These add no device categories or control capabilities.

The MVP covers device inventory, health and battery monitoring, alarm and sensor state, durable prioritized history with persistent cursors, real-time MCP notifications, snapshots and event recordings. It includes authorized arming and camera light controls. Disarm is disabled by default and requires protected PIN entry and explicit owner approval. Shared locations are optional and read-only by default.

V1 excludes face recognition or identification inside the bridge, hosted multi-user SaaS, changes to Ring settings, two-way audio, continuous recording, panic or emergency dispatch, non-Ring devices and a built-in automation rules engine.

The [original vision](workshop/product-domain.yml#L61) remains unchanged.

> My home(s) as a safe, queryable, event-driven MCP surface usable by any AI agent.

### Scope clarifications

- **Reliability.** Losing an eligible HIGH event fails acceptance even when the other capabilities work.
- **Authorized external intelligence.** The bridge may securely supply high-quality media to explicitly authorized recipients such as KnownFaces. The external service performs recognition and identification.
- **Practical replaceability.** Keep Ring integration methods, MCP clients and authorized downstream services independently replaceable wherever practical.

## Alternatives and differentiation

On 27 December 2026 the owner retained the [October comparison](workshop/product-domain.md#alternatives-beaten) as historical context. It covered Home Assistant with ring-mqtt and ha-mcp, third-party Ring MCP servers, the official Ring MCP server and Alexa. The Ring app and email notifications were the [earlier workaround](workshop/product-domain.md#pain-and-current-workaround). No alternative was reassessed.

The owner retained the [original differentiators](workshop/product-domain.yml#L67). These are Ring-specific tools, durable event history with real-time push, sensor battery tracking, server-enforced safety and authorization, and support for multiple households.

The owner also confirmed four product goals.

- **Recovery reliability.** Recover missed events and reconcile duplicates across available Ring sources. Recovery acceptance remains open.
- **Agent independence.** Support concurrent AI clients with independent event cursors.
- **Secure interoperability.** Share selected media securely with explicitly authorized external services such as KnownFaces.
- **Owner control.** Support self-hosting, auditable operations and explicit owner control of permissions and integrations.

## Adoption, rollout and change impact

The owner confirmed the [original rollout strategy](workshop/product-domain.md#rollout-and-name) and all six additions on 27 December 2026. Pilot in the owner's home first. The intended public project is Ring MCP Bridge (`ring-mcp-bridge`) on GitHub under MIT, with an explicit disclaimer that it is unofficial and unaffiliated with Ring or Amazon, and no Ring logo.

1. Continue using the owner's installation as the primary field validation environment.
2. Preserve existing connections, subscriptions, permissions, event history and cursors across upgrades.
3. Require explicit owner authorization, verified migrations and a rollback procedure for deployment.
4. Complete controlled field testing before accepting recovery.
5. Maintain installation, upgrade, troubleshooting and recovery instructions for self-hosting users.
6. Leave public release to a separate owner decision after readiness and security review.

This workshop decision authorizes neither deployment nor publication.

## Compliance and regulatory requirements

For now, the owner requires no additional named regulatory or compliance framework for Ring MCP Bridge. The project need not assess or mandate a particular framework beyond applicable law and the established privacy and security requirements. The owner expects adopters with framework-specific needs to handle those needs for their own installations.

This decision defines the current product scope. It leaves open which laws apply and what legal obligations any party has.

## Data residency

The owner retains the existing deployment model. For now, the product imposes no additional geographic restrictions on data residency. Preserve existing data protection, encryption, retention and access controls. Self-hosting adopters may select their region and handle the residency requirements of their deployment. The bridge makes no promises about where third-party services process data.

## Systems and data to carry over

The owner confirmed the following upgrade requirements. Implementation and preservation of each item still require verification.

- Preserve existing Ring account connections, camera pairings and device mappings.
- Preserve existing compatible MCP client connections.
- Preserve retained events with their identifiers, priorities, sequence numbers and timestamps.
- Preserve subscriptions, filters, independent cursors and unacknowledged events.
- Preserve valid authorizations, camera permissions, encrypted storage and audit history.
- Preserve recording references, authorized sharing and retention policies.
- Preserve household settings, thresholds and operational preferences.
- Preserve existing MCP tool contracts and supported database formats.

Use backward-compatible extensions wherever practical. Database upgrades must preserve retained data and must never replay completed control actions. The owner identified no additional legacy migration or external data-import requirements.

## Where the system must run

The owner confirmed two deployment modes on a shared codebase.

- **Hybrid (H).** An Azure-hosted core works with a continuously running home connector. Preserve the existing Azure and home connector installation and compatibility with its container-based deployment. Self-hosting adopters must be able to deploy this architecture in their own Azure subscriptions.
- **All-in-one (A).** The bridge runs on one local machine for local MCP clients without requiring an Azure subscription.

The owner requested no additional mandatory hosting platforms or operating systems. Cloud-only deployment remains outside the current scope.

## Operators and support hours

The owner confirmed that the bridge should run unattended 24 hours a day, seven days a week, with automatic reconnection and recovery. The owner operates their own installation with AI assistance. Other adopters operate and support their own installations.

Alert the operator whenever human intervention is needed, including outside working hours. Human support is best effort, with no mandatory staffing hours or guaranteed response time. Production changes require owner authorization.

## Budget

The owner accepts the forecast of about $23 per month for this Azure deployment. Keep the $30 monthly ceiling for now and revisit it with the owner if needed. Tax is not relevant to the owner's Azure benefit. New paid services or a higher ceiling require separate owner approval.
