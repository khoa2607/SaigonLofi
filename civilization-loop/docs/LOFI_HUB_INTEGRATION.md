# Lofi Worlds hub: Civilization Loop card and living cards (2026-11-29)

## Inspection findings
- The hub is the repository root page: `index.html` (which also hosts Saigon) and `js/menu.js`. Each card is a 96x96 procedural pixel postcard drawn by `SCENES[id](g, t)`; live cards are redrawn every 80 ms with a time value `t` while the gallery is open and the tab visible (`menuFrame`).
- Routing: Saigon boots in the same page; Holdfast opens in a kept-alive iframe (`FRAMED` registry); Tây Du Ký navigates to `tayduky/index.html`.
- **Why Holdfast looked static:** its card reused `SCENES.fall`, a scene that ignores `t`, so every redraw was identical.
- Reduced motion was honoured only by the Tây Du Ký card.
- Branches: `feature/civilization-first-prototype` lacked main's 59 commits (Tây Du Ký) and main lacked Civilization Loop; with the owner's approval the Civilization Loop work was committed (`65bbb1d`, civilization-loop paths only) and main was merged in (`6500415`, no rebase, nothing pushed). External backup: `C:\Users\khoak\civloop-backups\pre-merge-20261129-225226` (309 files, sha256 verified).

## Changes
- `js/menu.js`: card `civloop` (Vietnamese/English title and description), opening `civilization-loop/index.html`; scene `SCENES.civloop` (warm Human city with a pagoda and a neon tower on the left, Crested Teal towers with neon edges, a solar sail and an aurora ring on the right; a sky-train easing along a guideway, a circling flock, changing windows, a flying car, an occasional sky-ark launch); `SCENES.holdfast` replaces the alias to `fall`: the same composition, with a flickering, leaning fire and its warm pool, rising embers, a thread of smoke, twinkling and slightly drifting stars, independently changing windows and string-light bulbs; reduced motion now keeps every card on its still frame.
- `tests/tayduky-v3-card.mjs`: the gallery now has 8 cards, so the count check expects 8 and also requires the live Civilization Loop card (the Tây Du Ký checks are unchanged).
- `civilization-loop/tests/lofi-hub-browser.test.mjs`: the hub check (below).
- Not changed: Saigon, Holdfast and Tây Du Ký worlds, their scenes' gameplay, Civilization Loop's camera or progression. An off-screen pause for cards was tried and removed, because the existing Tây Du Ký card test measures that card's animation before scrolling to it.

## Verification (executed)
- `node civilization-loop/tests/lofi-hub-browser.test.mjs [--shots]`: all PASS. Four live worlds once each at 1600x900, 1280x720 and 390x844; equal card size; each card animates in view (pixel changes over 1.5 s: Saigon 178, Holdfast 57, Tây Du Ký 444, Civilization Loop 222); Civilization Loop opens its application and still provides Human and Avian (`?species=human|avian`); Holdfast and Tây Du Ký open their worlds; reduced motion: no card changes; no console or page errors.
- `node tests/tayduky-v3-card.mjs`: 17 PASS. `node tests/holdfast-transition.mjs`: 46 checks PASS. `node tests/holdfast-flow.mjs`: PASS.
- Screenshots: `docs/screenshots/lofi-hub/` (gallery at three sizes, each card, three Holdfast frames).
