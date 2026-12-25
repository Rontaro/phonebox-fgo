# PhoneBox FGO

A **Fate/Grand Order** page (NA or JP server) and Home tile for [PhoneBox](https://github.com/ersinkoc/phonebox), with nothing to
run on the PC or a server: two Custom HTML widgets that read the public [Atlas Academy](https://atlasacademy.io) API
straight from the phone.

- **the page** (full page): the main event running now with its banner, time left and event servants; the summon
  banners (rate-ups) open now and the ones announced, with a **gallery** of each banner's featured servants (Noble
  Phantasm card, target, name, rank and effect; attribute, max ATK / HP); the
  other running events; the campaigns (AP cost, bond up, success rates, …); what starts in the next 14 days; the
  **daily reset** countdown and the **weekly master missions**. Tap anything for its details.
- **the Home tile** (3 × 2): the rate-ups open now, cross-fading every 6 s, with the featured servants' faces and the
  time left. A tap opens the page, on that banner's gallery.

- **guaranteed summons (GSSR)** open or announced, with every pool; **expected on NA** (NA only): events, rate-ups and
  GSSR of the next 12 months, estimated from the JP server; the **servants you follow** (`--follow`), with their next
  rate-up, on the page and on the tile. A countdown turns red in its last 24 hours.

Text in English or Italian.

**JP**: servant names are in English (Atlas Academy's translations), and so are most events and campaigns. Summon
banner names exist only in Japanese, so the page titles them "Rate-up: <servants>"; the master missions and a Noble
Phantasm's type and effect are left in Japanese or out. The daily reset follows JP time (04:00 JST).

## How it works

The widgets fetch from `api.atlasacademy.io`, which allows any origin (CORS `*`), so nothing in between is needed:

| What | When | Size (gzip) |
|---|---|---|
| events list (`export/NA/basic_event.json`) | every 6 h | ~30 KB |
| summon banners (`export/NA/nice_gacha.json`) | every 6 h | ~110 KB |
| servants: names, classes, stats, faces (`export/NA/basic_servant.json`) | once a week | ~45 KB |
| one event's details (`nice/NA/event/<id>`) | once per event | ~2–20 KB |
| a featured servant's Noble Phantasm (`nice/NA/NP/<id>`), page only | once per servant | < 1 KB |
| JP's events, banners and servants, for the estimates (page; tile only with `--follow`) | once a day | ~235 KB |
| master missions (`export/NA/nice_master_mission.json`) | once a week | ~135 KB |

With `--region JP` the same files come from `JP` (the exports with English names, `*_lang_en.json`).

PhoneBox runs a Custom HTML widget in a sandboxed frame with no storage, so all of it is kept in memory only, for as
long as the widget lives (until the panel rebuilds its layout, e.g. after a settings change). The tile loads only
the banners and the servants. A failed load is tried again 10 minutes later.

Everything from Atlas Academy is escaped before it is put on the page.

## Install

On the PC where PhoneBox runs (Python 3.8+, nothing else):

```sh
python add_page.py              # English
python add_page.py --lang it    # Italian
python add_page.py --follow "Morgan, Oberon"  # servants to follow; repeat it at every run
python add_page.py --region JP  # the JP server (default NA); combine with --lang
```

It saves the current settings to `settings-backup-<time>.json` first, then adds:

- a page **FGO** (id `fgo`) before your last page, with the full-page widget
- the tile on your **Home** page, at the bottom right (`--no-tile` to skip it; move it in the settings if that spot is
  taken: a later run keeps where you put it)
- a shortcut **FGO rate-up** (`fgo-open`), used by the tile to open the gallery on the banner it shows

Run it again after an update; `python add_page.py --remove` takes all three away.

By hand instead: a new page with one **Custom HTML** widget, 12 × 6, *transparent*, with the content of
`fgo-page.html`, and a 3 × 2 transparent Custom HTML widget on Home with `fgo-widget.html`. Without the shortcut a tap
on the tile still opens the page, at the top. For a sideways swipe to turn the page, fill `NAV` at the top of the
page's script with the ids of the pages before and after it; `LANG` sets the language and `REGION` the server
(`'NA'` or `'JP'`), in both widgets.

### Settings changes

`add_page.py` changes only these, through `PUT /api/settings` on `127.0.0.1:8765`: the page `fgo`, the widget
`fgo-rateup` on the page `home`, the shortcut `fgo-open`. The shortcut runs `curl` (on Windows through `conhost
--headless`, so no window flashes) to `POST http://127.0.0.1:8765/api/push/fgo-open` with the banner number.

## What it sends outside the PC

- the phone asks `api.atlasacademy.io` for the data above, and `static.atlasacademy.io` for the pictures (banners,
  servant art and faces). No account, key or personal data is involved: the requests are the same for everyone.
- banners and summon pictures shown small are loaded through **wsrv.nl**, a public image resizer, so the phone loads
  a few KB instead of full-size PNGs; its URL holds the Atlas Academy picture address. `python add_page.py
  --no-proxy` turns it off (or set `IMG_PROXY = false` at the top of the script).

Atlas Academy is a free, community-run project: the widgets refresh every 6 hours at most, please keep it that way.

## Files

- `fgo-page.html`, `fgo-widget.html`: the two widgets, ready to paste. Built from `src/` by `python build.py`: edit
  `src/`, then build.
- `add_page.py`: adds / updates / removes them on the local agent.

## Credits

All the game data and pictures come from **[Atlas Academy](https://atlasacademy.io)**, the community project that
extracts and documents FGO's data: their [API](https://api.atlasacademy.io/docs) and their
[database](https://apps.atlasacademy.io/db/NA/) (the place to look for everything this page leaves out, e.g. an event's
full shop). This add-on would not exist without their work; if you find it useful, consider supporting them.

## Maintainer

[Rontaro](https://github.com/Rontaro). Not affiliated with Aniplex, Lasengle, TYPE-MOON or Atlas Academy; Fate/Grand
Order and its pictures belong to their owners.

MIT license.
