# Writing from normal campaign notes

Start at **Campaign Hub → Create a new entry** in Obsidian. The current
campaign has one editable source per wiki subject. The 21 former Campaign
Site notes are pointers. Five explicitly listed navigation and help files
remain in Campaign Site. Their whole contents are public.

## Choose the subject

| Hub and wiki | Campaign folder | Template suffix |
| --- | --- | --- |
| People | NPCs | person |
| Places | Hexes for keyed sites, Places for unkeyed sites, Chasm of Man for existing keys | place or settlement |
| Party Knowledge | Rumors & Hooks or Requests | rumor, knowledge or request |
| Factions | Factions | faction |
| Items | Items | item |
| World | World or Deities | world |

A place can have no hex. Several places can share one. Browse the same sites
through **Places** or **By hex**. A public area belongs to the report and
can span multiple coordinates. Preserve the existing website paths, including
`settlements/`. Directory listings follow public subjects, not private folders.
The Primer, house rules, map drawing and player ledger keep their own workflows.
Session logs and preparation notes remain private.

Choose a type, enter the name and press Enter. The **Campaign Entries**
plugin opens a private draft in a separate tab. It copies the template,
chooses a folder, and sets the initial public title and web path. An optional
four-digit GM hex stays private. Use **Show all properties** to review the
title, path, map and links before sharing. For an existing subject edit its
own section in place. The Hub's **Writing guide** includes a manual fallback
for devices without the plugin.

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

For the initial release of the directory changes use the [scoped release
instructions](publishing.md#first-release-of-the-shared-directories).
Review **Campaign Directory → Player Site** for the selected campaign notes
before releasing. **Drafts** lists prepared entries still held back. The old
`publish` property applies only to the five approved navigation files.
Campaign records use **site_publish**.

## Properties on a migrated note

| Property | Purpose |
| --- | --- |
| `site_publish` | Checkbox selecting the public section for publication. |
| `site_path` | Stable website identity, such as `people/example`; preserve it when renaming a note. |
| `site_title`, `site_kind` | Public title and kind. Choose person, settlement, place, knowledge, faction, item or world. |
| `site_summary` | Public preview sentence for knowledge/map entries. |
| `site_session` | Optional real session date (YYYY-MM-DD) for sorting discoveries. Only the relative rank is shared. Undated discoveries follow dated ones. |
| `site_due` | Optional player-known request deadline (Turn/day, e.g. 5/24). The homepage puts active requests with deadlines first, earliest first. Calendar publication remains separate. |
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

## Directory behavior

Home lists populated subjects. People uses the public summary or opening
description. Places uses the approved summary and only shows coordinates
for confirmed positions. Party Knowledge groups entries by category and
status. Use the private Requests table to manage each outcome in one place.
Restart a running preview after changing configured source roots.

## Asking Codex to polish loose notes

Ask Codex to read a named note/session, preserve the rough material, update the
appropriate Player Knowledge section using established player-known facts, and
flag uncertain facts. Say **preview only** when reviewing. Include **publish**
when you want the checked result sent live. Unmarked session notes and all
other GM material remain private inputs rather than new website pages.

## Recovery

The local `outputs/vault-migration/design-20261224/` folder contains the
ledger, before and after exports and backup of the changed sources and settings.
Use the later hashes in `navigation.json` for the Hub and writing guide.
Compare file hashes to the ledger before any restore. Preserve any newer edits,
restore matching notes and configuration together and verify a fresh import
before retiring any new files. The earlier three-note pilot has its own
historical ledger. Never include either recovery folder in a release.
