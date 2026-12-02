# Requests: edit once, update related pages

Write each request as one knowledge note. The runoff request now uses its normal
campaign note; other current requests still use Campaign Site during the pilot.
See [current authoring sources](vault-section-authoring.md) before editing.
The website generates its appearances on associated pages at build time.

## Create a request

Duplicate the knowledge template, move it to Party Knowledge and set its title,
summary and `category: request`. Add the public person and settlement note paths
to its `people` and `places` lists. Enter these associations on the request only:

```yaml
kind: knowledge
category: request
status: active
resolution: ""
people:
  - "People/xochiya"
  - "People/elmar"
places:
  - "Settlements/chasm-base-camp"
```

Quoted Obsidian links such as `"[[People/xochiya]]"` work too. All targets must
be public, non-draft notes; `people` targets have `kind: person`, and `places`
targets currently have `kind: settlement`. A broken/private association stops
the import and retains the previous public snapshot. Empty lists are allowed.
Set `publish: true` when the entry is ready for players.

## Resolve or reopen

1. Open the original request note and change **status** to `resolved`.
2. Optionally add the outcome to **resolution**. No date or extra form required.
3. Save, wait for the preview to rebuild, and refresh. Publish normally for live.

Change status back to `active` to reopen. The outcome is hidden while active;
clear or update it if it is no longer appropriate. Old `open` means active,
`closed` means resolved, and `archived` stays archived. Invalid statuses fail
validation. Do not delete/unpublish a request simply to complete it.

The original account and URL remain available as history. Active previews show
the summary; resolved previews show the outcome, or a brief resolved message
when no outcome was supplied.

## Generated sections

- **Party Knowledge:** active categories followed by collapsed Resolved history.
- **Person/settlement pages:** Outstanding requests, collapsed Past requests,
  and Related knowledge for associated non-request entries. Empty groups hide.
- **Settlement directories:** status and optional outcome in request references.
- **Map panels:** the same current request statuses and outcomes for the mapped
  location, with collapsed history. Resolving does not change known hexes.

New person and settlement pages get their sections automatically. Templates
include `<!-- campaign:related -->` to place them; keep that comment where the
sections should go. Without it, the sections are appended. For a directory cell
use `<!-- campaign:requests People/xochiya -->`: it lists requests associated
with both that settlement and person. A person being mentioned in a paragraph
does not automatically associate a request with them.

These generated sections appear in the website/local preview, not as computed
lists inside Obsidian. The source note contains the positioning comment. Keep
ordinary biographies and map summaries to stable facts; put changing request
details in the canonical entry. General prose and Hex Kit field notes are not
automatically rewritten. Edit services and biographies normally.

The three existing camp requests and their related NPC pages have been migrated.
Their actual status remains active. The resolved Elmar example used for checks
is an isolated fixture, not a campaign event. Original edited source notes were
backed up under ignored `outputs/request-resolution/source-before-*`.
