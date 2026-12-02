# Campaign Gazetteer

This project publishes to GitHub Pages at
https://rastan187.github.io/campaign-gazetteer/ from `rastan187/campaign-gazetteer`,
branch `main`. Keep this hosting arrangement unless the owner asks to change it.

## Local RPG library

The owner's RPG book library location is saved as `rpgLibrary` in ignored
`.wiki.local.json`. Read it first for library questions and inspect those local
books directly; the separate RPG catalogue indexes additional files and does not
establish local ownership.

## Writing and publishing

- On this PC, read ignored `.wiki.local.json` before choosing an authoring source.
  Its `publication` selection enables a section-only three-note pilot: Base Camp,
  Odo Falk and the runoff request are maintained in normal campaign notes. Their
  former Campaign Site entries are pointers. Other entries still use the selected
  Campaign Site source. See `docs/vault-section-authoring.md` and the private local
  `outputs/vault-migration/pilot-ledger.json` for current ownership. Edit the
  canonical Player Knowledge section/approved Properties, never a duplicate or
  generated `wiki/content`. Preserve `site_path` when moving/renaming a note.
- If the owner asks to build **and publish**, finish the requested changes,
  validate, publish, and verify the GitHub Pages deployment without adding a
  separate conversational confirmation for routine scoped content. Preview-only
  requests remain local. Platform/tool approvals still apply; do not change
  authentication scopes, account security, or branch protections to bypass them.
- Use `Campaign Tools.cmd` and choose **2 - Publish site notes** for ordinary note publication. For command-line use,
  run Node 22+ with `scripts/publish-site.mjs`; `--check` performs a full release
  rehearsal without pushing. This PC's bundled Node 24 is selected by
  `scripts/publish-site.ps1`.
- For site-code/reference changes, add each intended repository-relative path
  with `--include PATH` and optionally `--message TEXT`. Inspect the selected
  release diff. Do not use a broad `git add .` in the owner's writing checkout.
  The publisher stages only the selected files in a separate release checkout,
  preserves other local changes, and stops on concurrent conflicting edits.
- A cloud/remote session cannot read the local vault. In that case, explicitly
  use `--snapshot` to publish approved repository notes and explain that local
  Obsidian edits are not included. Coordinate source changes before later local
  publishing; do not silently overwrite newer public content with older notes.
- `outputs/site-publish/last-publication.json` records the exact pushed commit
  and deployment status. A Git push alone is not deployment success. Wait for
  the workflow matching that commit; report failures and the run URL accurately.
  Never force-push `main`.

## Content boundaries and checks

Request state lives on its canonical Obsidian knowledge note: `status`, optional
`resolution`, and `people`/`places` association lists. Generated related sections,
directory references and map lists read that state. Do not maintain duplicate
active-request prose on person/settlement pages or edit generated wiki output.
See `docs/request-workflow.md` for resolving, reopening and page placement.

For loose-note polishing, preserve the owner's rough/GM material and update only
the appropriate Player Knowledge section using established player-known facts.
Flag uncertainties rather than infer that GM truth is public. Section publication
requires `site_publish: true`; only approved Properties and referenced public
assets may enter the sanitized snapshot. Do not copy raw mixed notes, source
mappings, private ledgers or backups into Git. Preview and publishing share the
same importer. Ordinary edits do not authorize a live release.

Keep GM-only notes, original `.map` files, private map overrides, local machine
configuration, credentials, backups, and research outside publication. Mark
reported areas using all hexes the players know, without identifying a secret
exact site. Preserve existing page URLs, reference anchors, and the approved
shared Google Sheets character ledger.

The initial reviewed integration file list is `scripts/site-release-files.json`;
it is used automatically only when the publisher has not yet reached `main`.
Do not add unrelated files to it just because they are present in the workspace.

Release validation builds the combined Next/Quartz static export and runs
`npm run test:pages` in the exact candidate tree. See `docs/publishing.md` for
operation, recovery, and limitations. Read and maintain root `PROJECT.md`, the
active project tracker (also called the project file), as requirements,
priorities, decisions and delivery status change. Preserve completed items and
stable IDs; distinguish planned work, locally verified work and live deployment.
The former `docs/development-backlog.md` is a pointer, not a second work list.
