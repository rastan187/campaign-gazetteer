# Quartz wiki setup

Quartz 5 is configured alongside the existing Campaign Gazetteer. The wiki is
served at `/campaign-gazetteer/wiki/`; existing pages retain their URLs. The map
can show summaries and links from wiki entries associated with a hex.

## Owner workflow on this PC

The writing source is **C:\Obsidian\main\Campaign Site**, inside the existing
Obsidian vault. It contains the owner's six active rumors, seven Base Camp NPC
profiles, related contacts and requests, and a Chasm Base Camp page at hex 2217.
The two original dummy pages are retained as unpublished notes. The graph view
is disabled; search, normal links, and backlinks remain available.

1. Double-click **Campaign Tools.cmd**, then choose **1 - Preview site** in the project folder. It builds the
   combined site, starts the preview, and watches the publishing folder.
2. Open <http://127.0.0.1:4175/campaign-gazetteer/wiki/>.
3. Edit a note in Campaign Site using Obsidian. Save, wait for **Wiki refreshed**
   in the preview window, and refresh the browser.
4. Open the prison rumor and select **Show reported area on map**, or visit
   <http://127.0.0.1:4175/campaign-gazetteer/map/#entry=party-knowledge%2Fprison-beneath-the-hills>.
   All three reported hexes (1418, 1518, 1519) are outlined equally.

The launcher's first build can take a little while. Keep its window open while
testing. Closing it stops the preview. Node 22+ is required; the launcher uses
the bundled Node 24 runtime when available instead of the PC's older Node 18.

## Which notes are imported

### Creating notes

A blank Obsidian note does not inherit Properties from its directory. Duplicate
`Campaign Site/Templates/person`, `settlement`, or `knowledge`, move the copy to
the corresponding folder, rename it, and update its `title`. The copied
Properties include an unchecked `publish` checkbox. Alternatively configure
Obsidian's core Templates folder as `Campaign Site/Templates` and insert one.
No additional Obsidian plugin is required.

Checking `publish` opts into the next import/build; it does not immediately
publish to GitHub. New public notes appear in search and the folder browser.
The curated Settlements index and settlement contact links are maintained in
those notes. Party Knowledge is generated automatically from public notes with
`kind: knowledge`: set `category` to `rumor`, `request`, or `knowledge`, provide
a short `summary`, and use `status: active`. `resolved`, `closed`, and `archived`
statuses move entries into a separate archive section. The source index uses
`collection: knowledge` and a `<!-- campaign:entries -->` placeholder.

The web overview shows compact previews with native expandable details. The
complete accounts remain in exported HTML, including without JavaScript.
Section jump links and clearer heading sizes support navigation. Settlement
tables become stacked contact rows at phone widths while remaining ordinary
Markdown tables in Obsidian.

- Only Markdown notes within Campaign Site with boolean `publish: true` are
  imported. A note with `draft: true` is excluded even if publication is enabled.
- Hidden folders, Templates, and Private are excluded. Symbolic links are
  rejected. Nothing elsewhere in the vault is scanned for content.
- Only image/PDF files referenced by the approved notes are copied. Store them
  inside this publishing folder, for example `Campaign Site/attachments`.
- Internal links must resolve to an approved note or attachment in this folder.
  Links to unpublished or out-of-folder notes stop the import and identify the
  problem. URLs to public webpages and existing site routes are allowed.
- Use Properties in Obsidian to change `publish`, or edit the YAML block at the
  top of a note. Publication includes the complete note body; keep GM-only text
  in other notes outside this collection.

The importer creates the reviewed public copy in `wiki/content` and its map
index in `wiki/map-links.json`. Subsequent imports replace that generated copy,
including removing retired notes and unused attachments. Edit the vault source
on this PC, rather than the generated copy in the repository.

## Map links

For a settlement or knowledge entry associated with the current map:

```yaml
title: Example lead
publish: true
map: region-i
location: approximate
hexes:
  - "1418"
  - "1518"
  - "1519"
summary: A short paragraph containing what players know at a glance.
```

The coordinates must be quoted four-digit strings and exist on the published
map. Multiple hexes can refer to the same note. The importer adds a map link to
the published article automatically. That link selects the entry's full hex
list, fits the map to its extent, and draws equal borders around the listed
hexes. Use `location: approximate` to label a reported area; the default is a
known location. Do not add a concealed exact location to public metadata.

The map panel displays the entry's summary and a link to the full article.
Clicking an unnamed hex inside the reported area retains its outlines and
permits inspecting its field notes. Clicking another location or any hex outside
the area replaces the rumor context and writes a normal hex link. **Fit location**
restores framing and outlines. **Hide outlines**
and **Show outlines** affect only map markings, retaining the summary, links,
selected hex, and area context. A location's primary summary appears once,
even when it is both the selected hex and the active wiki entry. Choosing a
location from the search index leaves the previous area context.
**Copy area link** preserves the context for sharing.
Browser Back/Forward restores the entry and selected hex. Old `#hex-2217` links
continue to work.

Ordinary Map navigation uses a fresh document and fits the full map without a
selected lead or hex. It does not restore a rumor's framing or selection from
session storage. Following an explicit rumor/hex URL or using browser Back can
still return to that selection.

Chucha's three-hex reported area is the first cluster example. Other rumors
retain their original wording without invented map coordinates. Arbitrary
map-image import and replacement of Hex Kit's publication process remain future
work under RPG-005.

## Publication and portability

The preview is local. Saving a vault note does not automatically push it to
GitHub or publish it on the live website.

When ready to publish, double-click **Campaign Tools.cmd**, then choose **2 - Publish site notes** in the project folder.
It imports the notes, builds and checks an isolated release, pushes it, and waits
for the matching GitHub Pages deployment. Your working branch and unrelated
edits are preserved. The first publication includes the explicitly listed wiki
integration; later publications include approved notes by default. See
[publishing instructions](publishing.md) for Codex use and recovery.

For a rehearsal without a push, run `node scripts/publish-site.mjs --check`
using Node 22+. Codex can add individual site-code files with `--include PATH`
when a request involves implementation changes as well as notes.

CI builds the checked-in public snapshot; it has no access to the private vault
and needs no Obsidian account, token, or extra subscription. The machine-local
source selection is in ignored `.wiki.local.json`. `wiki/source.example.json`
shows the format for another computer.

## Developer commands

- `npm run wiki:setup`: download and install the pinned Quartz engine if needed.
- `npm run wiki:import`: validate and copy the approved source notes.
- `npm run wiki:build`: import if a local source is configured, then build only
  the wiki into `out/wiki`.
- `npm run wiki:preview`: build the combined site and run the watched preview.
- `node scripts/wiki.mjs site-build`: rebuild the combined export without
  starting another server.

From a checkout with Node 22+, verify publication behavior with:

```sh
node --test tests/wiki-publication.test.mjs
node --test tests/map-details.test.mjs tests/map-selection.test.mjs tests/wiki-rendered.test.mjs tests/public-pages.test.mjs tests/inventory-undo.test.mjs
```

The engine is downloaded from the official Quartz repository at the commit and
archive checksum in `wiki/config.json`. Its dependencies use the upstream lock
file. Downloaded source, dependencies, build caches, and local npm tooling live
in ignored `wiki-engine`; no nested Git repository is introduced. Campaign
styling and link handling are tracked in `wiki/custom.scss` and `wiki/quartz.ts`.

Quartz is MIT licensed. Source: <https://github.com/jackyzha0/quartz>.
