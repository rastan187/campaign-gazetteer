---
title: Editing this reference
publish: true
---

## Create a new entry

The writing source is **Campaign Site** in your existing Obsidian vault. A blank note does not inherit Properties from its folder.

1. In **Campaign Site/Templates**, right-click **person**, **settlement**, or **knowledge** and choose **Duplicate**.
2. Move the copy into **People**, **Settlements**, or **Party Knowledge** and rename it. Leave the original in Templates.
3. Set its **title** property to the name you want players to see. Write the note and add ordinary Obsidian links to other public notes.
4. For a knowledge entry, fill **summary** with one short preview sentence. Set **category** to `rumor`, `request`, or `knowledge`. Set **status** to `active`, or later to `resolved` or `archived`.
5. Check **publish** when ready. Save, wait for **Wiki refreshed** in the preview window, then refresh the browser.

The templates include the Properties box and an unchecked publish property. If you insert templates using Obsidian's core Templates command instead, first set its template folder to **Campaign Site/Templates** in Settings → Templates. Duplicating works without that setup.

New public notes appear in website search and the folder browser. Party Knowledge automatically lists public `kind: knowledge` notes under Rumors, Requests, or Known information. Resolved and archived entries move into a separate section. The People folder lists public people; add links on the relevant settlement page to show who belongs there. Likewise, add a new settlement to the Settlements index if you want it on that curated list.

## Requests: update once, show everywhere

Each request has one knowledge note. Set **category** to `request`, **status** to `active`, and fill its **people** and **places** Properties lists with the public note paths (or Obsidian links). For example:

```yaml
status: active
resolution: ""
people:
  - "People/xochiya"
  - "People/elmar"
places:
  - "Settlements/chasm-base-camp"
```

To finish a request, change **status** to `resolved`. Optionally write the outcome in **resolution**, such as “Brought word of Elmar back to Xochiya.” Save for preview; publish when ready. Change back to `active` to reopen. Old `open`, `closed` and `archived` values remain supported. Do not delete or unpublish the request to mark it complete.

Person and settlement pages automatically show **Outstanding requests**, a collapsed **Past requests**, and **Related knowledge** when applicable. The Party Knowledge overview, settlement directory references and map request lists use the same status/outcome. No duplicate lists need editing. Blank sections are hidden.

The templates contain `<!-- campaign:related -->` to position these sections; leave it in the note. Pages without the marker get their sections at the end. For a settlement directory cell, `<!-- campaign:requests People/xochiya -->` shows requests associated with both that settlement and Xochiya. Keep this marker when editing the table.

Keep biographies and location summaries to stable background facts. Changing request details belong in the request note; ordinary prose and Hex Kit field notes cannot automatically rewrite themselves. The historical account stays available after resolution. Only link public people/places; an invalid association stops the update and preserves the previous snapshot.

## Preview and live publication

**publish** means “include this note in the next site build.” It does not send the note to GitHub immediately. The running preview picks up changes automatically. To update the live site, open **Campaign Tools.cmd** in the campaign dashboard project folder and choose **2 - Publish site notes**. It imports the approved notes, builds and checks the release, publishes it, and waits for GitHub Pages to finish. Keep its window open until it reports **Live:** or explains an error. You can also ask Codex to make an edit and publish it for you.

Unchecking publish excludes the note from the next successful import. Remove links to it from other public notes too: a broken or unpublished link stops the import and keeps the previous successful snapshot.

The complete note body is included. Keep private GM text in separate notes outside this publishing collection. Templates, Private, hidden folders, unmarked notes, and drafts are excluded.

## Connect an entry to the map

Leave **hexes** empty for an entry with no established location. For a mapped entry, enter one or several four-digit coordinates in that list, set **map** to `region-i`, and provide a short **summary**. Use **location** `known` for an established place, or `approximate` for a reported area.

```yaml
publish: true
map: region-i
location: approximate
hexes:
  - "1418"
  - "1518"
  - "1519"
summary: Chucha remembers a prison somewhere beneath the river hills.
```

In Properties, **hexes** should be a List, **publish** a Checkbox, and **summary** Text. If a property appears with the wrong type, click its type icon to change it. Keep leading zeroes in hex coordinates.

The website adds a map link automatically. A multi-hex list outlines every listed hex equally. Do not add a concealed precise location to public Properties.

**Hide outlines** changes only the map markings. It keeps the selected location and its text in the panel. **Show outlines** restores them; **Fit location** restores the markings and frames the whole location. Clicking an unnamed hex inside a reported area keeps the area context. Clicking another named location or a hex outside the area replaces the rumor panel. Choosing a location from **Find a location or hex** also switches to that location. Returning through the site's **Map** navigation opens the full map without the previous rumor selection; browser Back can still return to a previous selection.

## Keep large pages readable

Use one note per person, place, or lead. Keep a settlement's front page to short descriptions and links under Overview, Places and services, People and factions, and Requests and leads. A large settlement can link to district pages using the same pattern.

The Party Knowledge overview uses the summary property as its compact preview. Expand a row to read the full account without leaving the page, or follow **Read full entry** for its source and other connections.

[[Party Knowledge/index|Party Knowledge]] · [[Settlements/chasm-base-camp|Chasm Base Camp]]
