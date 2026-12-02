# Writing from normal campaign notes

The section-only publisher is working locally with a **three-note pilot**.
The remainder of the migration is still pending. Nothing has been deployed.

## Where to edit during the pilot

| Content | Current authoritative note |
| --- | --- |
| Base Camp | The normal campaign hex note, **2217 Chasm Base Camp** |
| Odo Falk | The normal campaign NPC note, **Odo Falk** |
| Runoff-channel request | The normal campaign Requests note, **Scout and clear the runoff channel** |
| Other people, knowledge entries and index/help pages | Their existing Campaign Site notes until migrated |

The three old Campaign Site entries are pointers/embeds. Follow their link to
the maintained note. Don't recreate an editable copy inside those pointers.
Campaign Tools option 5 now opens the normal campaign writing folder. The
private **Campaign Requests** Base there lists all three camp requests and
allows editing status/outcome on their actual notes. Tenochatl stays resolved.

## Write and publish

1. Edit **Player Knowledge** on the maintained note. Use `###` subheadings inside
   it; the next `##` or `#` heading ends the exported section.
2. Keep private plans, mechanics, session preparation and rough GM notes outside
   that section, for example under **GM Notes**. Missing or duplicate public
   headings stop the import; the last successful preview/export is retained.
3. Obsidian saves automatically. A running Campaign Tools preview watches the
   configured campaign folders. Wait for **Wiki refreshed**, then refresh the
   browser. A GM-only edit may trigger a rebuild but does not add private text.
4. Publish separately through Campaign Tools or an explicit Codex publishing
   request. Saving never sends the site live.

The existing `publish` checkbox is for the remaining public-only Campaign Site
notes. Migrated mixed notes use **site_publish**. Only the public section and
approved public Properties can be exported; the full note and its other
Properties stay private.

## Properties on a migrated note

| Property | Purpose |
| --- | --- |
| `site_publish` | Checkbox selecting the public section for publication. |
| `site_path` | Stable website identity, such as `people/example`; preserve it when renaming a note. |
| `site_title`, `site_kind` | Public title and person/settlement/knowledge page type. |
| `site_summary` | Public preview sentence for knowledge/map entries. |
| `site_map`, `site_location`, `site_hexes` | Optional public map association and the area players know. Never assume the GM `hex` field is public. |
| `status`, `resolution`, `people`, `places` | Shared knowledge/request state, public outcome and public associations. |

Request completion still uses `status: resolved`, optionally with a public
outcome in `resolution`. Set status back to `active` to reopen. A completion
checkbox has not been substituted yet. The same fields drive website lists
and the Obsidian Requests table. Do not put secret outcomes in `resolution`.

Use real Obsidian links in association lists so vault link updates can follow
renames. Links to selected canonical notes become ordinary stable website links
on export. References to private/unselected notes or non-exported sections fail
clearly. Public embeds are checked for cycles. Referenced public attachments
are copied with generated public names; private/hidden paths and symlinks are
rejected. Raw HTML and reference-style Markdown definitions are not supported
in public sections; use Markdown and wiki links. Hidden comments are removed.

## New notes and remaining migration

Canonical person, settlement and request templates are installed in the normal
campaign Templates folder. They start with publication off and a blank website
identity. When selecting a new note, fill the public title/type/summary, choose
a unique stable website path and write the public section. The configured roots
currently cover campaign NPCs, Hexes and Requests. A new source folder needs a
deliberate source-selection update; source configuration changes require a
preview restart. Do not silently move an unmigrated Campaign Site note into a
normal folder before registering its replacement identity.

For the remaining 22 pages, follow [the migration plan](vault-publication-migration.md).
The four utility/index pages can retain their public-only source. The other 18
campaign entries still need their canonical authoring migration.

## Asking Codex to polish loose notes

Ask Codex to read a named note/session, preserve the rough material, update the
appropriate Player Knowledge section using established player-known facts, and
flag uncertain facts. Say **preview only** when reviewing. Include **publish**
when you want the checked result sent live. Unmarked session notes and all
other GM material remain private inputs rather than new website pages.

## Recovery

The ignored `outputs/vault-migration/pilot-ledger.json` records the affected
paths, source hashes, previous config and backup location. It includes a
private source map for all 25 pages. To roll back, compare current files with
the recorded post-migration hashes first; preserve any newer edits. Restore
the backed-up three public sources and two prior GM notes, previous source
configuration and corresponding snapshot. Remove only the newly created pilot
request/dashboard/templates if still unchanged and no longer wanted. Restart
the preview and verify import. Restoring config alone is insufficient because
the old authoring notes are now pointers. Ask Codex to perform the reconciliation
instead of copying old files over newer work blindly.
