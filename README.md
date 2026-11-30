# USA Tour Guide

**https://suryarao.in/usa-tour-guide/**

Short, friendly stories about towns, rivers, museums and sights across the USA, to read or hear, in English or Telugu.
It starts with the places visited on road trips planned with [Roadtrip LiveRoad](https://suryarao.in/roadtrip-liveroad/),
and grows with every trip.

- **Home:** a map of the US. States in green have at least one place with a story. Tap a state, or pick it from the list.
- **A state:** its places on a map and in a list, A to Z or in the order you meet them along a road trip.
  Filter by towns and cities, rivers, history, museums, nature and more. A dot marks places with a story.
- **A place:** the same tile as the driving app: highlight icons, the story, and **Play** for the recorded voice
  (the phone's voice when there is no recording). Each place has its own link, for example `#/MO/n1856296860`.

## Shared with Roadtrip LiveRoad

Both sites are served from suryarao.in, so nothing is copied:

| What | Where it comes from |
|---|---|
| Look (stylesheet, icons) | `roadtrip-liveroad/style.css`, `icons.js`; `guide.css` here adds only the map and list extras |
| Voice, languages, stop tiles | `roadtrip-liveroad/guide.js`, `i18n.js`, `tiles.js`, `common.js` |
| Stories, Telugu stories, highlights, recordings | `roadtrip-liveroad/notes-en.json`, `notes-te.json`, `highlights.json`, `audio/` (read live, every 5 minutes) |
| The list of places, by state | `places.json` here, rebuilt from the trip sheet every 15 minutes |

A story enriched or re-recorded in Roadtrip LiveRoad appears here as soon as that site is pushed.
A **new trip's places** appear when `places.json` is rebuilt by `.github/workflows/catalog.yml`. It needs two repository
secrets: `ROADTRIP_SHEET_URL` (the sheet's Apps Script `/exec` URL) and, if the script has one, `ROADTRIP_ACCESS_KEY`.
Only public facts go into `places.json`: name, kind, position, population, Wikipedia title and summary, and the
sheet's note. Trip names, addresses, played times and live positions are left out. Routes are named after their
first and last towns.

Changing a shared file in Roadtrip LiveRoad changes this site too, so check both after editing `tiles.js`,
`i18n.js` (the `loadTeluguNotes`, `noteFor`, `setLang` and `T` functions and the `STR` table) or `style.css`.

## Files

```
index.html, app.js, guide.css   the page
places.json                     places by state, and each trip's road order (tools/build-catalog.py)
us-map.json                     state outlines as SVG paths, Albers USA (tools/build-map.py, run once)
tools/build-catalog.py          sheet data -> places.json; states from US Census outlines (us-atlas)
```

By hand: `python tools/build-catalog.py sheet.json`, where `sheet.json` is the sheet script's
`?action=getData` reply.
