# Campaign Gazetteer — project tracker

This is the project's active record of what we are building, what is delivered,
what remains, and why decisions were made. Refer to it as the **project tracker**
or **project file**. Use `PROJECT.md` at the project root as the same convention
for future projects. Created 2026-11-01; reorganized 2026-11-16.

## How to maintain this file

- Read this file when resuming work. Update it when requirements, priorities,
  decisions, implementation or verification change; do not leave work recorded
  only in chat. Keep README for getting started and AGENTS.md for agent rules.
- Give each work item a stable ID, status, requirements and checkboxes. Record
  dependencies and acceptance checks where relevant. Retain completed items.
- Use Planned, In progress, Blocked, Delivered locally, or Live. Mark individual
  requirements complete only after implementing and verifying them. Record
  deployment separately: working locally does not mean live.
- Distinguish agreed requirements from optional ideas and unresolved decisions.
  Keep detailed technical/source audits in linked documents rather than here.
- This tracker covers the website and records related-tool dependencies. The
  private campaign tools share `C:\Campaign Apps\PROJECT.md` as their master
  tracker, including Wilderness Discovery, room generation, dungeon encounters
  and Endulia. RPG-007 below is a cross-project record, not their work queue.

## Current position and next work

Updated 2026-11-16. The Quartz expansion remains local; the last recorded release
rehearsal says `pushed: false`. The local preview was rebuilt successfully on
2026-11-16 with 25 public notes; Party Knowledge, Base Camp and map routes returned
HTTP 200. This checks preview availability, not completion of the work below.

| Order | Item | Status / next step |
| --- | --- | --- |
| 1 | RPG-008: Request resolution and generated related sections | Delivered locally; ready for owner review. |
| 2 | RPG-004 / RPG-006: Owner review | Review the refreshed wiki/map and resolution workflow before public rollout. |
| 3 | RPG-009: Publishing tools and initial rollout | Tools delivered locally; fresh release rehearsal and verified first deployment remain. |
| Later | RPG-005: Drawing-tool independence | Rendered-image map import and alignment remain planned. |
| Later | RPG-006: Content growth | Search/filtering, district pages and further archive choices as needed. |
| In progress | RPG-010: Consolidate vault and website authoring | Section exporter and three-note pilot delivered locally; 18 campaign entries remain to migrate, with four public-only utility pages retained. |

The numbered RPG sections retain the full feature record, completed work and
remaining requirements. Next-work order above is the current website queue.

## RPG-001: Party Knowledge (working title)

Status: Owner's six active rumors and related camp requests loaded in Quartz;
cluster highlighting ready for testing. Final name remains open.

A shared, player-facing reference for rumors the party has heard, outstanding
requests from NPCs or factions, opportunities and unresolved business, and
general information the party knows. Not every entry is an assigned quest.

- [x] Build the reference for these types of information.
- [x] Make entries easy for the owner to add, edit, and remove without changing
  application code; include this in the editing workflow under RPG-003.
- [x] Connect entries to the map where the party knows a relevant location,
  including information about a broad location rather than an exact hex.
- [x] Let a hex's information panel link directly to relevant Party Knowledge
  entries, alongside a useful summary that can stand on its own.
- [ ] Choose the final name with the owner.

Proposed details to settle: links in both directions between entries and map
locations; exact locations versus approximate areas or directional descriptions;
how to distinguish a rumor from confirmed information. Do not turn an
approximate lead into an exact location the party does not know.

## RPG-002: Settlement Guide (working title)

Status: Chasm Base Camp (2217) populated with the owner's seven NPCs, services,
and requests; linked NPC and knowledge pages ready for testing.

A menu of the locations, NPCs, factions, and services available at specific
settlements or other relevant places in the game world.

- [x] Build entries organized by settlement/place.
- [x] Cover notable locations, NPCs, factions, and available services.
- [x] Link relevant settlement pages from the selected hex's information panel.
- [x] Make the owner's routine additions, edits, and removals easy without
  changing application code; include this in RPG-003.

Proposed connections to settle: open a settlement's guide from the map and jump
back to its location; link people and places to related Party Knowledge entries.

## RPG-003: Owner editing workflow, including hex details

Status: Quartz/Obsidian editing workflow implemented for the local prototype.
The selected source is a dedicated Campaign Site folder in the existing vault.

The owner must be able to maintain Party Knowledge, settlement information,
and the information displayed when a player selects a map hex. Easy editing
is part of the feature requirements, not an assumed benefit of the current site.

- [x] Verify and document how existing reference content and hex details are
  edited today.
- [x] Agree what "easy editing" should look like in practice: simple content
  files, a form/editor, or another workflow. An in-site admin screen is not
  currently present and has not yet been selected as the solution.
- [x] Deliver and document the agreed workflow for Party Knowledge and the
  Settlement Guide, including how changes reach the live site.
- [x] Add a one-click Publish Site launcher and a documented Codex publishing
  command, including scoped source selection, release validation, and checking
  the exact GitHub Pages deployment after a push.
- [ ] Review the existing Hex Kit workflow with the owner; retain it if it
  meets their needs, or implement an easier hex-detail editing workflow.
- [ ] Verify that routine edits survive map republishing and reach the intended
  player-facing entries and map details.

### How editing works today

The site is published from source files. It does not currently offer an owner
login or an editing screen on the website.

| Content | Editable source | Publication |
| --- | --- | --- |
| Realm descriptions and moodboard URLs | `content/site.ts` | Commit/push changes to `main`; the GitHub Pages workflow rebuilds the site. |
| Campaign Primer | `content/campaign-primer.md` | Same site publication workflow. |
| House Rules | `content/house-rules.md` | Same site publication workflow. |
| Selected hex's name and description | The hex's label/name and information/notes in the private Hex Kit `.map` file | Save in Hex Kit, then use `Campaign Tools.cmd` and choose **3 - Update website map** and choose that saved map. |

For hex details:

1. Open the source map in Hex Kit and edit the chosen hex's label/name and
   information/notes. These supply the site's detail heading and description.
2. Save the `.map` file.
3. Double-click `Campaign Tools.cmd` and choose **3 - Update website map** in the project folder and select the saved map.
4. Wait for the launcher to finish publishing and for GitHub Pages to deploy.

The map generator copies `infoLayer[index].label.text` into the public title
(removing a leading four-digit coordinate) and `infoLayer[index].data` into the
public description. The current detail panel displays plain text rather than
rendering Markdown or HTML links.

For hexes covered by Hex Kit's Fog of War, both title and description are
omitted from the public dataset. For an uncovered hex, the entire information
text is published: do not mix GM-only notes into that field. Reveal a hex only
when its label and information are suitable for players.

Do not maintain hex descriptions by directly editing
`content/region1-player-map.json`: it is generated and the next map publication
will replace those changes. The publisher checks and publishes the generated
map data and tile images together with opted-in wiki notes; it does not publish
unselected reference-code edits.

## RPG-004: Choose the publishing and editing approach

Status: Quartz selected and stood up locally; owner acceptance pending.

The owner requested a broader review of ready-made tools, emphasizing free and
open-source alternatives before further custom implementation.

- [x] Survey campaign managers, open-source wikis/publishers, and editors that
  could work with the current site. See [campaign tool survey](docs/campaign-tool-survey.md).
- [x] Choose which finalist workflows to try using the same settlement,
  rumors, and map sample.
- [ ] Verify owner editing, phone access, approximate-location handling, map
  updates, privacy, and export in the selected trial(s).
- [x] Record the chosen approach and any migration or integration work needed.

Selected approach: Quartz 5 alongside the existing map and reference pages.
The owner chose a dedicated publishing folder in their existing Obsidian vault.
See [Quartz setup](docs/quartz-setup.md). Local checks cover writing/import, search,
wiki-to-map and map-to-wiki navigation, publication boundaries, and multi-hex
reported-area highlighting. Arbitrary rendered-map import remains future work.
Owner acceptance is still needed before public rollout.

The earlier alternatives and their tradeoffs remain documented in the tool
survey. The implementation now follows the owner's Quartz selection.

## RPG-005: Map summaries, content links, and drawing-tool independence

Status: Hex-linked summaries, navigation, and multi-hex reported-area highlighting
implemented locally. Rendered-image import remains pending.

The owner may replace Hex Kit with another drawing tool, possibly Campaign
Cartographer. The intended publishing workflow is to render a player-facing
map and display campaign information through the website. Keep campaign
information usable across changes of drawing program.

- [ ] Support a rendered map image as the background, with a configured hex
  overlay and alignment. The current renderer uses generated Hex Kit tiles;
  importing an arbitrary map image is not already implemented.
- [x] Clicking a hex displays what the party knows about that hex, with a
  summary useful enough that following another link is optional.
- [x] Support formatted summary text with inline links and/or a related-entry
  list leading to settlements, Party Knowledge entries, and other site content.
- [x] Provide links from reference entries back to the relevant map hex where
  appropriate, using stable map/hex identifiers.
- [x] Maintain public summaries and relationships independently of the map
  drawing application's file format, with the easy editing required by RPG-003.
- [ ] Replacing artwork with the same map extent preserves notes and links.
  Changing bounds, orientation, or hex layout requires deliberate realignment
  or remapping instead of silently moving existing content to different hexes.
- [ ] Preserve the player-safe publication boundary: a rendered background must
  already omit concealed GM details; website notes and links expose party
  knowledge only.

The owner is open to running a wiki and the bespoke map in parallel. Normal
links between them are sufficient for the initial integration. Pulling live
wiki text into the map panel is an optional later integration, not a prerequisite.

Implemented area behavior: an entry's `hexes` list creates an automatically
generated map link. Opening it fits and outlines the entire list. Selecting a
member hex retains the outlines; selecting another location replaces the area;
a visibility control hides only the outlines; shared links and
Back/Forward preserve the entry context. Chucha's reported prison area is the
first three-hex example. All hexes are marked equally, without publishing a
distinguished precise site. Graph view has been removed from the wiki.

Research note: Campaign Cartographer 3+ supports embedded map notes and
clickable hotspots that open them; this is not identical to Hex Kit's per-hex
fields, and image export does not transfer those interactions into the website.
See [ProFantasy's map-note tutorial](https://rpgmaps.profantasy.com/informative-maps-02-map-notes/).

## RPG-006: Readability and navigation as content grows

Status: Compact Party Knowledge trial implemented locally; further scaling
choices remain open for owner review.

- [x] Give each knowledge entry a short preview and expandable full account.
- [x] Automatically list new public knowledge notes by category.
- [x] Group by Rumors, Requests, and Known information; move resolved entries
  to a separate section. Xochiya's original rumor is listed under Requests
  because it asks for news of Elmar; its complete account remains unchanged.
- [x] Establish a clearer page-title, section-heading, entry-title, and body
  hierarchy; add section jump links usable on phones.
- [x] Show settlement directory tables as stacked contacts at phone widths.
- [x] Fix repeated map summaries and keep outline visibility separate from
  the information displayed in the panel.
- [x] Add person, settlement, and knowledge templates and document the actual
  new-note and publication workflow.
- [ ] Review this layout with the owner using the current content.
- [ ] Add filtering by place, source, or text when the overview becomes large.
- [ ] Decide whether resolved entries should eventually have a separate page.
- [ ] For large settlements, trial district subpages and short service/contact
  indexes while keeping detailed people and places on their own linked pages.

Use categories for the type of information and status for whether it is still
current. Geographic filters are a separate concern; do not create one long list
of mixed category names, places, and completion states. Keep the default view
compact without hiding the complete text behind a mandatory page change.

## RPG-007: Standalone wilderness discovery prototype

Status: Delivered locally on 2026-11-13, separate from this website and its
GitHub repository, following the owner's explicit standalone-app clarification.
The canonical private app now lives at
`C:\Campaign Apps\Wilderness Discovery`; open `C:\Campaign Apps` for its
launcher alongside Player Map Exporter and Campaign Tools. Original installations
are retained as recovery copies. No publication or synchronization
was performed. Its own README and docs contain the source/adaptation ledger,
integration findings, examples, launch instructions and validation evidence.
On 2026-11-17, the owner merged private-tool planning into
`C:\Campaign Apps\PROJECT.md`. The former Wilderness tracker now points there;
this website tracker remains separate. Shared-dashboard implementation is planned.

- [x] Terrain/road one-check generation, known-route suppression, seeded results,
  Hyperborea creature data, editable review and local records.
- [x] Private campaign-compatible Markdown copy/download and reviewable merges
  using the current Hexes folder, quoted hex identifiers and native Base fields.
- [x] Inspect the actual private/public/Owlbear workflows and verify that private
  exports are excluded by the existing publication transformer in isolated tests.
- [x] Validate table behavior, real-note merges, browser persistence/export and
  wide/narrow layouts; disclose authored substitutions and incomplete coverage.
- [x] Revision 1.1: broaden ACKS unique terrain, resolve applicable Hyperborea
  lair treasure and improve local lair situations; retain current lair chances.
  The approved supplement workflow rolls a terrain row and lets the referee
  select a supported creature, excluding Natural/Celestial. It supports 185
  source names/families across nine mapped terrains. Forty automated tests and
  wide/narrow browser checks pass; old records remain readable.
- [x] Main encounter reference follows the private vault's monster-callout
  format: compact stats, attacks, named abilities, morale and resolved carried/
  lair treasure. Leader and promoted-monster cases are covered; desktop/phone
  layout and unchanged stored results verified. No vault source edits.
- [x] Revision 1.2: implement all 24 previously omitted NPC encounter templates
  using the supplied supplement's appendices, core class statistics, source
  loadouts/repertoires, escorts and carried wealth. Default civilized encounters
  now use quick NPC parties. Personal coinage passed a 1,700-case audit and
  normal-default card/export checks. All 46 tests and browser checks pass.
- [x] Label initial posture as an authored cue with actual reaction unrolled;
  enumerate the main force explicitly and show additional leaders and total
  population. Verified the 50-orc / eight-leader example at both widths.
- [x] Add an explicit one-click Replace & regenerate button beneath Generate,
  using a fresh seed while retaining terrain/travel options and kept records.
  Regular Generate retains its confirmation; desktop/phone placement checked.
- [ ] Planned standalone-app addition: dungeon-level random encounters, with
  a source-table audit, depth-based selection, usable encounter references and
  private dungeon-key export that does not require a wilderness hex ID.
- [ ] Planned standalone-app addition: an expandable pointcrawl for Endulia's
  Endless City, grounded in the gazetteer's ruined districts, dormant wonders
  and Ilunza/Reclaimed Seat. Generate connected sites and meaningful routes,
  retain established places and keep referee keys private. The app's local
  `PROJECT.md` records proposed scope, acceptance criteria and open decisions;
  neither new mode is implemented or scheduled yet.
- [x] Revision 1.3.0 restores core ACKS terrain procedures before the new modes: haven,
  challenge/dimensions, hazard, disease/poison selections and omitted carcass-age,
  shortcut, spoilage and other effects. The 2026-11-15 private procedure audit
  distinguishes missing rules from authored detail and intentional exclusions.
  The private revision ledger records source rules, conversions and remaining
  referee preparation; this is not a claim that all source material is automated.
- [x] Source the developer-written situations/lair details/magical discoveries
  from published generation tools. Owner requested a stronger-model research
  prompt covering the local `E:\books\RPG` library and external material;
  saved in the private app's `research/source-research-prompt.md`. Source report
  received/reviewed on 2026-11-15; private `docs/source-brief-review.md` records
  source priorities, remaining conversions and preparation gaps. Suitable d4
  Caltrops activities with Dolmenwood fallback replace invented activity/posture
  lists in 1.3.0. Dread Laironomicon and published magical design/portal prompts
  are integrated. Owner approved visible preparation drafts for improvisation.
  56 automated checks and isolated desktop/phone browser flows pass.
- [x] Renamed known-route label to Encounters only (known route).
  Keep creature/NPC and quiet results, suppress new terrain, preserve lair chances.
  Owner will use this option; no separate wilderness encounter-only mode planned.
- [x] Revision 1.3.1 fixes unique discoveries inheriting unrelated magical-site
  prompts. Actual relic facts/treasure now lead the description; optional design
  prompts are separate. Jewellery forms use a published table while ACKS values
  stay intact. Sixty-four automated checks and seven desktop/phone browser flows
  pass, including unchanged legacy records and 1.3.0 backup restore. Remaining
  magical preparation choices stay explicit; dungeon/Endulia scope is unchanged.
- [x] **Output-legibility presentation delivered in 1.4.0.** The private app PROJECT.md
  incorporates the full plan: plain-language facts/rules, explicit improvisation
  questions, readable treasure/counts, actual lair placement suggestions, preserved
  original source wording, matching private exports and readable roll summaries.
  69 tests and 36 browser flows pass; 500 seeded outcomes remain unchanged.
  All 13,450 activity and 7,000 lair entries retain their original wording; an
  individual manual literary edit of every source entry is not claimed. Include the lost Lesser Terrain appearance qualifier.
  Investigated cache seed e55b63f699b0bdb1 replays all 96 steps; N+D treasure and
  eight magic items are valid, so no probability/quantity change is required.
- [ ] Review the chooser after table use and simplify if cumbersome/busy.
  The app's private
  `PROJECT.md`, NPC coverage and unique-terrain matrix record delivery,
  conversions and remaining referee preparation. Owner decision on 2026-11-15:
  show NPC accessible spells, leave preparation and other NPC extras out; keep
  day/night suitability manual. The app remains standalone and private.
- [x] After wilderness checks passed, installed Wilderness Discovery and Player Map
  Exporter with their complete folders to `C:\Campaign Apps`; added a Campaign
  Tools shortcut back to this project. Owner authorized the move on 2026-11-15.
  Preserve browser records, vault/maps/assets and existing publication workflow;
  updated launcher targets and verified all three. No Desktop placement. Original
  app folders retained as recovery copies; no user browser-profile data cleared.

Execution order: core wilderness repairs and relocation delivered; output-legibility presentation and checks delivered; next are dungeon
encounters and the Endulia pointcrawl. The two new modes can
be reordered; no day/night automation or additional NPC-generation scope is added.

Integration findings: the private hex index is now under
`10 RPG/Campaign/Hexes`; the old D&D/CLAUDE.md paths are stale. Current vault
house rules use encounter checks per 3 MP, while this requested prototype uses
ACKS territory/road throws and leaves scheduling to the referee. Private hex
keys do not automatically become public wiki summaries or Owlbear pins.

## RPG-008: Request resolution and generated related sections

Status: Delivered locally on 2026-11-16; owner review and publication pending.
The combined Next/Quartz build, 48 Pages checks and an additional permanent
rendered-resolution regression passed (49 automated checks total). An isolated
resolved-request build and desktop/phone browser checks verified propagation
without completing any actual campaign request. See [request workflow](docs/request-workflow.md).

Goal: maintain each request once, with a predictable place for it on related
pages. Resolution must not require finding and rewriting repeated descriptions.

### Agreed editing workflow

- One canonical Obsidian knowledge note per request (`category: request`).
- Only required completion edit: change `status: active` to `status: resolved`.
  An optional `resolution` records the player-facing outcome; no required date
  or additional bookkeeping. Return to `active` to reopen.
- Retain the original account, URL, associations and history. Resolving never
  means deleting/unpublishing. Save for preview; publish for live updates.
- Associate people and settlements once on the request note. Generate their
  sections from those associations, rather than maintaining matching lists on
  every page or inferring relationships from incidental prose mentions.
- Keep the structure extensible to related rumors/knowledge and future faction/
  location pages. Not every knowledge entry is a task.

### Page structure and implementation checklist

- [x] Document status, optional resolution and person/place associations in the
  templates and editing guide. Preserve existing closed/archived/resolved notes
  compatibly rather than silently reactivating them.
- [x] Automatically generate a consistent related-entry section on supported
  person and settlement pages, including newly created pages. Keep its position
  predictable and separate from hand-written biography, services and background.
  Hide empty sections; use templates to keep the editing layout clean.
- [x] Put active requests under **Outstanding requests**, resolved ones in a
  collapsed **Past requests** section with outcomes when supplied. Keep directory
  references status-aware so completed requests no longer look active.
- [x] Move completed Party Knowledge entries to a collapsed **Resolved** section.
  Keep Rumors / Requests / Known information for active entries.
- [x] Display status and outcome on the request's own page and relevant map
  panels. Resolving a request must not remove its location or reveal secret hexes.
- [x] Replace repeated changing descriptions in NPC biographies, settlement
  lists/directories and map summaries with generated references/summaries.
  Keep stable background prose editable. Arbitrary prose cannot be rewritten
  automatically; document that boundary.
- [x] Migrate runoff-channel, Tenochatl and Elmar requests and their associations
  without changing campaign facts or deleting unrelated owner edits.

### Execution order and acceptance checks

1. Implement canonical fields, relationship lookup and validation. Only opted-in
   public entries contribute public sections; reject broken associations clearly
   without leaking private/unpublished content.
2. Generate the sections, status-aware references and map data; migrate current
   notes and update templates/documentation.
3. In an isolated fixture, edit only the Elmar request to resolve it. Verify the
   overview, Xochiya page, Base Camp directory/outstanding/history sections,
   request page and applicable map panels all agree after the rebuild.
4. Verify reopening, missing optional outcome, multiple people/places, empty
   sections, publication boundaries and desktop/phone readability. No duplicate
   requests, lost history or stale active descriptions should remain.
5. Review locally, then include in an authorized release and verify deployment
   separately. Do not mark this feature Live based on local checks alone.

Optional later: a convenient local completion control if property editing is
still cumbersome. A writable website completion button is outside initial scope;
it needs secure owner access and synchronization back to the source notes.

## RPG-009: Publishing tools and first public rollout

Status: Tools delivered locally on 2026-11-01; first public rollout pending.

- [x] Consolidate preview, notes, map publishing, Owlbear export and useful links
  in Campaign Tools.cmd; use the isolated site publisher for website maps.
- [x] Validate scoped releases, preservation of local work, conflict detection
  and deployment monitoring. Earlier full candidate rehearsal: 43 checks passed;
  later release-core changes: nine regression checks passed. Historical checks
  are not a fresh release sign-off.
- [x] Record [everyday workflow](docs/everyday-workflow.md),
  [publishing details](docs/publishing.md) and Codex instructions in AGENTS.md.
- [ ] Complete owner review of the expansion and current public content.
- [ ] Run a fresh combined release rehearsal, inspect selected files and fix
  failures after final changes.
- [ ] Publish the approved expansion and verify the exact GitHub Pages run;
  record the actual commit, date and deployment result here.

## RPG-010: Consolidate normal vault notes and website authoring

Status: In progress as of 2026-11-16. The section-only exporter and three-note
pilot are delivered locally. Base Camp, Odo Falk and the runoff request now use
canonical normal-vault notes; their old entries are pointers. The remaining 18
campaign entries still need migration; four index/help pages can stay public-only.
All 54 Pages checks passed; the final attachment fingerprint change also passed
the five section-export tests. The combined build passed, normal-vault watching
was verified, and 146 text artifacts excluded the checked private source snippets.
The pilot preserves all 25 public records and the owner's Tenochatl resolution.
No GitHub push/deployment. Current instructions: [section authoring](docs/vault-section-authoring.md).

Implementation work order and recommended defaults:
[vault publication migration](docs/vault-publication-migration.md). It separates
the private mapping/reconciliation ledger, section-only exporter, pilot, full
migration, Obsidian dashboard, Codex polishing workflow and eventual live release.

The dedicated Campaign Site folder duplicates content in the regular campaign
vault. Base Camp, Odo Falk and the rumors/hooks document provide examples.
Some NPCs exist as sections inside a location rather than standalone notes;
mapping is not always one-to-one. Regular notes mix player-known facts with
GM-only plans/details. Legacy public-only pages still import whole opted-in
notes. The new explicitly selected route extracts bounded public sections and
approved Properties from mixed notes; it never falls back to whole-note export.

### Agreed direction and remaining migration

- Keep one canonical note per person, place and request in the normal campaign
  organization. Give mixed notes an explicit **Player knowledge** section and
  keep referee additions outside it. Request status, outcome and associations
  live once on the canonical request note and feed both GM and public views.
- Extend the publisher to select explicit public sections from approved source
  paths. Never publish a whole mixed note and then try to infer/remove secrets.
  Missing/ambiguous section boundaries must stop or omit export clearly.
- Copy only approved public properties, links and referenced assets. Preserve
  stable website URLs independently of vault folder/file names. Private hex
  identity does not automatically become an exact publicly known location.
- Generated public snapshots and indexes may still exist for deployment; the
  owner should not maintain their prose manually. Campaign Site can become
  an index/template area instead of a second authored campaign.
- Add an Obsidian Requests Base view of the canonical notes so the owner can
  inspect/edit status and outcomes from one table. Website related sections
  continue to derive from the same associations. Consider a completion checkbox
  alongside this work; no checkbox migration is approved or implemented yet.
- Initial migration should reconcile the current Base Camp/NPC/request sample,
  preserve the owner's latest Tenochatl resolution, retain backups and existing
  links, and explicitly surface conflicting facts rather than silently prefer
  an older duplicate. Expand only after checking public/private output.
- The owner still decides what players know. Automatic copying of all GM edits
  or AI judgments about what is public are outside this proposal.

Earlier alternative (not selected for the pilot): keep existing public notes as the source for shared
passages and embed them in the regular GM notes using native Obsidian embeds.
This avoids copying that prose twice without changing the publisher, but retains
separate GM/public files. The active pilot now uses section extraction.

### Acceptance checks for a selected implementation

- [x] Agree the canonical-note layout and explicit publication selection.
- [ ] Edit a shared player-facing fact once and verify both GM reading view and
  the website show it without another manual copy.
- [ ] Resolve/reopen a request once and verify the Obsidian dashboard plus all
  website person/settlement/overview/map references agree.
- [ ] Verify private prose, properties, links, exact sites and unrelated assets
  never enter public Markdown, indexes, HTML, search data or release commits.
- [ ] Preserve website URLs and verify existing vault links after migration;
  test renamed notes, absent public sections and unpublished targets.
- [ ] Update templates, guides, preview watching and publishing commands, and
  retire duplicate authored notes only after a verified, recoverable migration.

### Discord campaign log and wiki handoff

The private Campaign Tools tracker at C:/Campaign Apps/PROJECT.md owns DIS-001, the planned Discord-to-Codex logging and posting workflow. For the Gazetteer, the pilot will prepare verified player-known facts in the canonical Obsidian notes using the existing section authoring and scoped publishing process. Check that private log material stays out of the website's preview and release outputs.

## Existing constraints

- Publish only information available to players, including map links and any
  approximate-location markers. Keep private GM source maps outside the repo.
- Preserve existing page URLs and stable reference anchors.
- Keep the shared Google Sheets character ledger unchanged unless separately
  requested. It is distinct from the site's older `/characters/` prototype.
- Use plain, functional labels. Retain the owner's preference against
  decorative eyebrow headings and promotional entry-point boxes.

## Decision log

- 2026-12-01: Recorded the Gazetteer wiki handoff for private Campaign Tools item
  DIS-001. The planned workflow uses the existing player-knowledge publication
  boundary. The Discord connection and handoff still need a pilot.

- 2026-11-19: Added the owner's supplied gem entry to the canonical private
  Campaign Magic Items vault note, with a contents link, related faction
  references and a direct Magic items link from the Campaign Hub. The existing
  Items directory includes the note automatically. Saved and read back the
  vault edits; no player-facing export or publication performed.

- 2026-11-17: Added the private vault's `World/Outer Planes.md` reference with
  17 adopted campaign plane names and D&D mappings; linked it from the world
  premise and Salon of Applause notes. Recorded the owner's arena-gate premise
  and Yabbo's arrival through a gate, retaining contestant status, destinations
  and his proposed Limbo origin as open development. Vault files were saved and
  read back successfully. No player-facing export or publication performed.

- 2026-11-16: Started RPG-010 with a private 25-page source ledger, backups and
  hash-checked three-note cutover. The importer structurally extracts Player
  Knowledge and approved Properties, resolves canonical authoring links, rejects
  private/invalid targets and never falls back to a retired duplicate. Preview
  and release share it. Base Camp/Odo/runoff now use normal notes, with original
  GM text preserved and old notes reduced to pointers. Added normal templates
  and a private Requests Base. All 54 Pages checks and watcher verification pass;
  inspected 146 text artifacts for known private snippets. Remaining 18 campaign
  entries are not migrated; four utility pages can remain public-only. Owner GUI
  review and public release remain pending. No GitHub push.

- 2026-11-16: Prepared the RPG-010 migration work order and read-only inventory:
  25 public pages (12 people, eight knowledge entries, one settlement, four
  utility/index pages). Filename candidates identify Base Camp, Odo Falk and Old
  Beak; other mappings require review. Preserve the owner's resolved Tenochatl
  entry. Build/test section extraction before switching sources, pilot Base Camp/
  Odo/runoff, then migrate remaining content. Record Codex polishing and a private
  Requests Base in the target workflow. No source edits or publication performed.

- 2026-11-16: Owner identified duplicate maintenance between the regular vault
  and Campaign Site. Read-only comparison confirmed overlap and mixed GM/public
  source material. Added RPG-010 with canonical-note/public-section extraction
  as a proposal, native embeds as a smaller alternative, and a shared Obsidian
  Requests dashboard. Source migration and the design choice remain pending.

- 2026-11-16: Delivered RPG-008 locally. Public knowledge notes own status,
  optional outcome and people/place associations; generated sections and
  status-aware references feed Party Knowledge, NPCs, settlements and map
  panels. Migrated three camp requests and six NPC pages, retaining source
  backups and unrelated owner edits. The 48 Pages checks plus a permanent
  rendered-resolution regression passed (49 total); a resolved
  fixture and phone/desktop browser checks verified history, outcomes and map
  propagation. Real campaign requests remain active. No GitHub push/deployment.

- 2026-11-16: Adopted **project tracker** as the common name and root PROJECT.md
  as the project-file convention. Retained existing IDs, completed work and
  history; added a website work queue and separate local/live status. Added
  RPG-008 for one-edit request resolution and generated page sections, and
  RPG-009 for the tools and pending first deployment. Documentation only;
  resolution propagation is planned, not implemented or deployed.

- 2026-11-01: Added the first two requested features and the owner's requirement
  for easy editing, including hex details. Names remain provisional. Map links
  for Party Knowledge are requested; the specific marker design and other
  proposed cross-links still need design decisions.
- 2026-11-01: Verified current editing behavior against `content/reference.ts`,
  `scripts/build-hex-map.mjs`, `scripts/publish-map.ps1`, and
  `app/map/map-viewer.tsx`. No feature implementation or deployment performed.
- 2026-11-01: Completed a broader tool survey, including free/open-source
  candidates and source-available licensing distinctions. Added RPG-004 to
  track the still-open platform choice and proposed practical evaluation.
- 2026-11-01: Owner clarified the desired hex interaction: useful party-knowledge
  summaries with links to deeper content. Added RPG-005 for rendered-map support,
  stable hex records independent of the drawing tool, and coexistence with a
  wiki. No wiki/editor choice or feature deployment has been made.
- 2026-11-01: Owner selected Quartz and a dedicated publishing folder in their
  existing vault. Created Campaign Site with clearly labeled test entries,
  explicit publication filtering, a local preview, and hex-linked summaries.
  Combined static build and 18 checks passed; browser testing verified search,
  map/wiki navigation, and a saved source edit appearing in the preview. Local
  prototype only; no GitHub push or public deployment performed.
- 2026-11-01: Loaded the owner's six rumors and seven Base Camp NPCs into the
  public Obsidian collection; added related people and camp requests. Retained
  the old dummy notes as unpublished. Implemented multi-hex highlighting and
  automatic entry map links, removed the graph, and verified the reported
  three-hex area at normal and phone widths. Local preview only.
- 2026-11-01: Owner reported duplicate/disappearing Base Camp map content and
  selected compact expandable knowledge previews. Separated outline visibility
  from panel context, deduplicated primary entries, added a categorized generated
  overview and drafting templates, and improved heading hierarchy and phone
  settlement directories. Preserved the owner's Base Camp edits. Local only.
- 2026-11-01: Fixed stale rumor state after leaving and returning through Map
  navigation. Ordinary Map links open a fresh overview; URL selections are no
  longer restored from session storage. Selecting another named location or a
  hex outside the reported area replaces the rumor panel and its URL context.
  Unnamed member hex inspection and deliberate Back/Forward remain supported.
- 2026-11-01: Added Publish Site.cmd and Codex project instructions. Releases
  import opted-in Obsidian notes, build/test an isolated candidate from current
  main, preserve unrelated local work, stop on competing edits, and wait for
  the deployment associated with the pushed commit. --check rehearses the same
  release without pushing. Initial public rollout remains separate from setup.

- 2026-11-01: Consolidated the three launchers into Campaign Tools.cmd with
  preview, publish, map update, Owlbear exporter, writing folder, live site,
  release rehearsal and workflow guide. Map updates now use the isolated
  site publisher rather than requiring the writing checkout to be on main.
