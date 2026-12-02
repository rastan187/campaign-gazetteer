# Everyday campaign workflow

Double-click **Campaign Tools.cmd** in the project folder. This replaces the
three separate launchers. For easier access, create a Windows shortcut to this
file on your desktop; keep the actual file in the project folder.

## Writing and session preparation

**Migration pilot:** Base Camp, Odo Falk and the runoff-channel request now use
their normal campaign notes and a Player Knowledge section. Their old entries
point to those notes. Other entries still use Campaign Site. See
[the current authoring guide](vault-section-authoring.md) for exact ownership,
the private Requests table and publication Properties. Obsidian saves automatically.

1. Write in Obsidian's **Campaign Site** folder. Duplicate a person, settlement,
   or knowledge template when making a new entry.
2. Leave `publish` unchecked while drafting. Check it when the note is suitable
   for players. All checked, non-draft notes are included in the next publication,
   not just the note you most recently edited. Saving alone never publishes.
3. Use menu **1 - Preview site** when you want to review formatting and links.
   The first build takes time. Wait for the separate preview window to report
   ready, then refresh the browser if it opened before the build finished.
   Leave that window open while writing: saved note changes rebuild the wiki;
   refresh the browser after the rebuild finishes. Close the preview window
   when finished. The menu can be closed independently.
4. Use **2 - Publish site notes** when ready. Keep the menu window open until
   the publisher reports **Live:**. It builds, checks, pushes, and verifies the
   matching deployment. Publishing can take several minutes.

Unchecking `publish` removes a note on the next successful publication. Remove
public links to it too; the importer rejects links to unpublished notes.
Unpublishing does not erase previously public content from Git history.

## Maps

- For the website: save your Hex Kit map, then choose **3 - Update website map**
  and select that saved map. This generates/checks the player map and uses the
  same release pipeline as note publication. **It also publishes all opted-in
  notes.** No branch switching is needed. Cancellation publishes nothing.
- For Owlbear: choose **4 - Export player map image** and use the exporter.
  Exporting an image does not update the website; upload that image to Owlbear.
- Hex Kit labels and information on revealed hexes must be player-safe. Keep
  GM secrets out of those fields. Wiki descriptions and linked entries are
  written in Obsidian; the map image exporter does not embed wiki pages.

## Working with Codex

For requests, change status on the request note once; associated people,
settlements and map lists update in the rebuilt website. See
[request editing](request-workflow.md) for resolving, reopening and associations.

Open this campaign project and say, for example, "Add this rumor, link it to
hexes 1418, 1518 and 1519, and publish it." Codex should edit the source notes,
check the result, and use the publisher. You do not also need to run the menu.
Say "preview only" if you want to review before going live. Site layout/code
changes should go through Codex so all required source files are included.

## Other menu choices

- **5:** open the configured writing folder in Explorer.
- **6:** open the live website.
- **7:** rehearse a note publication, including build/checks, without pushing.
  This is optional; normal publication already performs these checks.
- **8:** open this guide.
- **0:** close the menu.

If a check fails, the menu stays open with the error. Give that error to Codex.
Do not assume a push means the website deployed; look for **Live:**. Keep
`outputs/site-publish/published-state.json`, which records previous releases.
See [publishing details](publishing.md) for recovery and command-line usage.
