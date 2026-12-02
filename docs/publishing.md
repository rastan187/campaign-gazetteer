# Publish the campaign site

## Normal workflow on this PC

1. Write in `C:\Obsidian\main\Campaign Site`. Use the templates for new entries
   and check `publish` on notes intended for players.
2. Optionally run **Campaign Tools.cmd**, then choose **1 - Preview site** to review the result.
3. Double-click **Campaign Tools.cmd**, then choose **2 - Publish site notes**. Leave its window open until it reports
   **Live:** with the website URL, or an error explaining what stopped.

The publisher imports all opted-in notes, selects referenced assets, builds the
exact release, checks public links/map coordinates and publication behavior,
pushes the changes to `main`, and waits for the matching GitHub Pages deployment.
The first publication can take longer because the isolated checkout installs
dependencies and the pinned Quartz engine.

The first run also includes the reviewed wiki/map/publisher implementation
listed in `scripts/site-release-files.json`. Later runs publish only the approved
notes and map-link index unless additional source paths are explicitly selected.
It does not publish unrelated files just because the writing checkout is dirty.

## Ask Codex to do it

Examples:

- “Add this rumor to Party Knowledge and publish it.”
- “Update Delfido's dogs-for-sale information and publish the change.”
- “Build this settlement page, connect it to hex 1805, and publish it.”
- “Change the page layout and publish the site.”

Codex should use the Obsidian source on this PC, implement and test the request,
then use the same publisher and verify deployment. `AGENTS.md` records these
project instructions for future chats. A request that includes publishing is
the direction to publish; no extra custom OpenAI service, API key, subscription,
or background automation is needed for this workflow. Normal platform approvals
and repository access requirements still apply.

This PC already has a GitHub CLI login with repository/workflow access. If the
login expires, signing in again may require the owner. A remote Codex environment
does not automatically have access to the PC's Obsidian vault or credentials.

## Commands

Use Node 22+ (the Windows launcher finds the bundled Node 24):

```sh
node scripts/publish-site.mjs --check
node scripts/publish-site.mjs
node scripts/publish-site.mjs --include app/map/map-viewer.tsx --include app/map/map.module.css --message "Improve map details"
```

`--check` performs the same import, isolated build, and tests without committing
or pushing to GitHub. It writes `outputs/site-publish/last-check.json`, including
the release checkout path and selected file list. Inspect that checkout's staged
diff to review exactly what would be published.

`--include PATH` adds only the named source file/directory. Include every required
companion file, such as a component, its stylesheet, or a new dependency's lock
file. Public note updates are included by default too. Do not select the whole
repository. Obsidian's `publish` checkbox controls note inclusion, not a live
save-to-website connection.

For a remote session with no local vault:

```sh
node scripts/publish-site.mjs --snapshot --include content/house-rules.md
```

This explicitly uses the approved notes in the repository. It does not include
unsynced local vault edits. When changing those notes remotely, reconcile the
corresponding Obsidian source before later local changes are published.

## What the publisher preserves

Publishing works from the writing checkout's current branch without switching
it, resetting it, or staging its other changes. The release starts from the
latest remote `main`; an isolated checkout receives only selected public changes.
Per-file hashes in ignored `outputs/site-publish/published-state.json` allow
repeat releases from the same writing branch without rolling back newer live
files that were not edited locally. Competing edits to the same selected file
stop with a reconciliation message. A branch update during validation also
stops rather than overwriting it; normal fast-forward pushing supplies the
final concurrency check.

Only GitHub receives the approved public source and build artifacts. The vault,
machine-local source configuration, backups, dependencies, generated exports,
and original GM maps remain on this PC. The standard GitHub Actions workflow
builds the checked-in public snapshot; it never accesses the vault.

## Errors and recovery

- Broken/unpublished note link or bad hex: correct the source note and retry.
  A failed import/build/test does not push changes.
- Concurrent live edit: ask Codex to reconcile it with the local source, then
  retry. The publisher never force-pushes.
- Network/login failure before pushing: restore the connection/login and retry.
- Push succeeded but deployment failed: the console and
  `outputs/site-publish/last-publication.json` identify the commit. Ask Codex to
  inspect/fix that deployment. Do not assume the live site changed merely
  because Git accepted the push.
- Interrupted publisher: keep `outputs/site-publish/published-state.json`; it
  records previous releases. A stale lock left by a dead process is recovered
  automatically. If a live process still owns it, let that publication finish.

Release candidates and reports are retained under ignored `outputs/site-publish`
for inspection. Their dependency directories are removed after checks to avoid
retaining a full Node/Quartz installation for every publication.
