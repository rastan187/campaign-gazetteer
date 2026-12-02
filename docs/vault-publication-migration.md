# Vault authoring migration plan

Prepared 2026-11-16. Implementation work order for RPG-010 in [PROJECT.md](../PROJECT.md).
Progress update: the section-only exporter and three-note pilot are implemented
and verified locally. Base Camp, Odo Falk and runoff use normal campaign notes.
The remaining 22 pages keep their current sources (18 campaign entries plus four
index/help pages). No live deployment performed. See
[current authoring instructions](vault-section-authoring.md).

## Intended result

Maintain one canonical note per person, place or request in the normal campaign
organization. Opted-in notes supply a clearly bounded Player Knowledge section
to the website. Their other content remains private. Both the GM views and the
public views refer to the same request state. Generated deployment snapshots
remain necessary; manually maintained duplicate public prose does not.

Not every vault note needs a public section or new Properties. Only selected
public entities are migrated. Hex Kit artwork/field-note publication and the
Google Sheets ledger remain separate workflows.

## What is already established

- Existing Quartz pages, map integration, canonical request state and generated
  website sections work locally. Reuse these rather than rebuild the website.
- The regular campaign folder has 112 Markdown/Base files at this inspection;
  that is context, not a migration target or selection for publication.
- There are 25 currently public notes: 12 people, 8 knowledge/request entries,
  1 settlement and 4 index/help pages. Exclude the 3 templates and 2 unpublished
  test notes from the public migration count.
- Filename discovery found clear candidates for Base Camp, Odo Falk and Old
  Beak. A candidate is not an approved merge. Some other NPCs exist inside the
  Base Camp note and rumors are bundled in a larger GM document.
- The Tenochatl request is now **resolved**, with the owner's outcome retained.
  Runoff-channel and Elmar requests are active. Do not reset them to an earlier
  template, test snapshot or older GM rumor list.
- The current importer publishes the entire body/properties of opted-in notes
  from Campaign Site. It cannot safely publish mixed GM notes yet. Its source
  lookup, preview watcher and release importer also assume one source folder.
- Read-only inventory: `outputs/vault-migration/inventory.json`. It includes
  current URLs, source paths, request state and candidate matches; it stays
  local/ignored. No vault notes were edited by that inventory.

## Recommended authoring contract to settle first

These defaults are implemented for the pilot except the explicitly optional
completion checkbox. The table remains the contract for the rest of the migration.

| Concern | Recommended default |
| --- | --- |
| Publication selection | An explicit `site_publish` checkbox on selected notes. Nothing publishes merely because it has a matching heading. |
| Public text | Exactly one level-two heading `## Player Knowledge`. Include nested subheadings until the next heading of level two or higher. |
| Missing/duplicate boundary | Stop that selected export clearly and retain the last successful snapshot; never fall back to the whole note. |
| Page identity | A stable `site_path`, matching the current website path. Renaming/moving the vault note must not rename the website page. |
| Public Properties | An explicit list: public title, page type, preview summary, publicly known map/hex information and applicable request fields. Do not copy all frontmatter. |
| Exact versus known location | Keep `site_hexes` separate from the GM note's `hex` or true site. Existing approximate areas retain all equally marked hexes. |
| Shared request state | One canonical request owns state, public outcome and associations. Resolve references through canonical note identity to stable website paths. |
| Completion control | Retain current `status` during the first cutover. A Resolved checkbox is the recommended separate UX improvement, subject to a decision; never maintain two independently editable completion fields. |
| Page placement | Keep the already built generated request/history sections. Public source text controls the narrative and section position; generator owns the lists. |
| Index/help pages | Keep a small public-only Campaign Site area for navigation, generated overviews, templates/help. It is not another copy of the campaign. |
| GM request overview | Add an Obsidian Requests Base listing the same canonical notes and editing their actual status/outcome. Keep this Base private. |

The final property names can be simplified after checking for collisions with
existing vault Properties. Keep private machine paths/source mappings out of the
public repository. A mixed note's existing `publish` flag must not accidentally
enable whole-note publication through a second route.

## Work order

### 1. Prepare a migration ledger and recovery baseline

- [x] Produce a first read-only public-page inventory and current request states.
- [ ] Review all 25 entries against existing campaign material. For each, record
  canonical note path (existing or proposed), current website path, public text,
  public metadata, associations, private material to retain, unresolved conflicts
  and migration state. Keep the detailed ledger private under outputs/.
- [ ] Reconcile differences; neither "newer file wins" nor "GM copy always wins"
  is sufficient. Preserve the owner's edits and raise actual campaign-fact or
  player-knowledge uncertainties rather than inventing a resolution.
- [x] Snapshot the selected vault notes, existing public export, source selection
  and relevant links before edits. Record hashes so edits made while we work are
  detected. Back up out of publication; specify how to restore the old workflow
  without discarding newer source edits.

Deliverable: a reviewed source-to-page map, conflict list and recovery baseline.

### 2. Define the public extraction contract

- [x] Finalize the defaults above: source folders, heading, opt-in, public fields,
  URL identity, associations, attachments and completion-control scope.
- [x] Specify links and embeds. Public references must resolve to an approved
  exported page/section/block. An embed must never pull a private section simply
  because the containing note also has a public section. Reject missing/private
  references and cycles with an actionable local error.
- [x] Exclude hidden Obsidian comments and unused/private metadata/assets from
  exported content. Define behavior for code fences, heading examples, duplicate
  headings and nested subheadings; use structural parsing, not a loose text split.
- [x] Establish migration ownership: exactly one active authoring source per
  website page. Explicit mappings can temporarily select either the old public
  note or new canonical note; never silently fall back to an old duplicate if
  the selected new source becomes invalid or missing.

Deliverable: sample person, settlement and request notes plus test fixtures.
No real source switch before the exporter handles them safely.

### 3. Build and test the publisher changes

- [x] Add an export adapter that reads approved normal-vault notes, extracts only
  public content/fields and produces the existing sanitized Quartz input format.
  Reuse the current collection, request and map generators downstream.
- [x] Support explicit migration mappings and the remaining public-only utility
  pages. Reject duplicate public paths and ambiguous source identities.
- [x] Resolve links/associations from real vault paths/aliases into stable public
  paths. Preserve existing note relationships across moves and handle references
  to existing headings/blocks deliberately.
- [x] Copy only approved referenced assets. Do not follow arbitrary private
  embeds, filesystem escapes or symlinks; do not auto-publish linked notes.
- [x] Update source selection in both `scripts/wiki.mjs` and
  `scripts/publish-site.mjs` to use the same adapter. Update preview watching for
  selected sources/approved assets and source renames. Avoid divergent preview
  and release behavior.
- [x] Keep CI/remote publication working from the sanitized snapshot. Private
  notes, full-vault snapshots and private migration ledgers never enter Git.
- [ ] Add positive and negative tests using distinctive secret marker text in
  prose, Properties, comments, links, embeds and assets. Verify public Markdown,
  map indexes, HTML and search data exclude it, and failures retain the prior
  snapshot. Inspect the release candidate selection too.

Deliverable: a section-only exporter proven on disposable fixtures before real
notes are changed.

### 4. Migrate a small pilot

- [x] Start with Base Camp, Odo Falk and the runoff-channel request. Merge shared
  public facts into Player Knowledge sections of the selected canonical notes;
  retain GM-only text and existing unrelated edits. Give a request its own note
  rather than keep independent active-status prose inside multiple documents.
- [x] Create a proper NPC/request note where none exists. Do not treat a keyed
  hex or a mention in a table as an interchangeable person note.
- [x] Switch only these mapped public pages to their new authoring sources.
  Keep other pages on their current explicit source during the pilot.
- [x] Verify the same website URLs, links, map summaries, section placement and
  known hexes. Edit one public fact once; verify the GM reading view and website.
- [ ] Resolve/reopen in a disposable pilot copy and verify all generated sections
  and the Obsidian Requests view. Preserve real campaign statuses.

Deliverable: a working, reviewable pilot and comparison with the old output.

### 5. Migrate the remaining current content

- [ ] Work through the reviewed ledger for the remaining people and knowledge
  entries. Preserve the actual Tenochatl resolution and original accounts.
- [ ] Split shared rumors/requests into canonical individual notes as needed;
  replace duplicated GM overview passages with embeds/links or a Base view.
  Leave unrelated GM rumor tables and planning material intact.
- [ ] Update vault links, associations, templates and public navigation. Maintain
  old website paths independently of the new authoring folder structure.
- [ ] Ensure every public page has exactly one source. Old duplicate notes may
  temporarily become pointers/embeds; mark them as retired authoring sources.
  Keep recovery copies outside active authoring/publication. Do not delete first.

Deliverable: all 25 public pages accounted for, with no second editable copy of
their shared prose or request status.

### 6. Make the everyday workflow clear

- [ ] Provide normal-vault templates with the optional public section and minimal
  Properties. Provide a private Requests Base for viewing/editing request state.
- [ ] Document automatic Obsidian saving, optional browser preview and separate
  live publication. Keep the existing Campaign Tools entry point.
- [ ] Record the Codex polishing workflow in AGENTS.md and the owner guide: read
  a named note/session, preserve loose GM notes, write a presentable Player
  Knowledge section from established player-known facts, flag uncertainties and
  use the same exporter. No live publication unless directed.
- [ ] Keep session notes and working drafts private by default. They are input
  material for an explicitly requested edit, not automatically published pages.

Deliverable: one short usable workflow for manual writing and Codex-assisted
writing, with no expectation of copying content between folders.

### 7. Verify cutover and handle live publication separately

- [ ] Verify edits, resolution/reopening, public/private boundaries, backlinks,
  search, attachments, map clusters, renames and desktop/phone readability.
- [ ] Run the combined build and current Pages checks plus migration-specific
  checks. Review a sanitized release diff and confirm it includes no private
  note or unapproved material.
- [ ] Change the normal source selection only after pilot/full-content checks.
  Retire the old authoring route, document recovery and mark RPG-010 delivered
  locally. Keep pending live publication visible as a separate status.
- [ ] When publishing is authorized, run the scoped publisher, verify the exact
  GitHub Pages deployment and record the commit/result in the tracker.

## Decisions and scope boundaries

The work can begin with the ledger and exporter contract. Recommended defaults
are sufficient for routine implementation choices; ask the owner only where
facts conflict, a player's knowledge is uncertain or a meaningful workflow
choice cannot be inferred. Do not add a confirmation gate for every note.

The Resolved checkbox, automatic browser reload and a website admin editor are
separate improvements. None is required to migrate the content safely. The
Requests Base is included because it exposes the same existing state inside
Obsidian without introducing another database or writable copy.

Remaining editorial work is intentional: the owner or Codex acting on clear
instructions decides what is player-known. The pipeline automates extraction,
linking, generated sections and deployment, not campaign knowledge decisions.

## Pilot verification record

The local ledger is `outputs/vault-migration/pilot-ledger.json`; its backup
folder and before/after hashes support recovery. `verification.json` records
25 stable public records, the retained Tenochatl resolution, watcher checks and
146 inspected text artifacts. All 54 Pages checks passed, with five section tests
rerun after the final attachment-fingerprint improvement. Normal-vault templates
and a private Requests Base are installed; owner review of that native Obsidian
view remains pending. No current campaign request was completed by these tests.
