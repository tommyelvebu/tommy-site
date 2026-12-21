# Tommy's Hall: subjects, rooms and content

The game at `/game/` is a vanilla JS canvas game. It uses ES modules and has no build step. You spawn in a **lobby** with one big double door per subject. Each door leads to one bigger themed room split into **zones**. The **Holy Grail visitors book** (the guest book) sits at the far right end of the lobby. You build everything from JSON, so you add content by editing data files, not code.

```
data/hub.json                 the lobby: one entry per subject door (left to right)
data/rooms/<room>.json        one file per subject room (gym, workshop, study-work, personal)
data/projects.json            the data science projects (boards in the workshop)
media/<room>/                 photos (and videos) for that room
```

The default subjects:

| door | room | zones |
|---|---|---|
| GYM (`#gym`) | `gym.json` | TV lounge (two worn black leather couches facing the TV with PR channels, trophy) · Meet day (TV, photos, clue scroll) · Fuel station (dinner tracker greenboard) · Program vault (treasure chest with the gym programs) |
| PROJECTS (`#workshop`) | `workshop.json` | Four project boards (board view + retro notebook computer) and a workbench PC |
| STUDY & WORK (`#study-work`) | `study-work.json` | Lecture hall (diploma, 2022 photos, the Boot.dev progress greenboard, a clue scroll) · The office (ghoul Tommy on a walking pad at the sit/stand desk, Intility plaque) · Server corner (the Raspberry Pi that hosts the site) |
| HOME (`#personal`) | `personal.json` | Kitchen (chess board) · Living room (photos, about-me scroll, Favorites bookshelf, the **max cape stand**) · Our corner (the engagement trophy on a pedestal under a big gold-framed photo, heart rug, roses, candles, fairy lights) |

Deep links: `/game/#<door id>` starts inside that room (`#gym`, `#workshop`, `#study-work`, `#personal`), and `/game/#guestbook` starts at the grail. A door's `aliases` keep old links working (`#gym-prs`, `#first-meet`, `#2022-studies`, `#graduation`, `#home`, `#runescape`, `#max-cape`, ...). Add `?debug` to the URL to get `window.__game` in the console.

## Add a subject (a new door)

1. Add a door to `data/hub.json`. Doors appear left to right in file order, and the grail always comes last.

```json
{
  "id": "music",
  "title": "The Music Room",
  "subtitle": "Records and gigs",
  "sign": "MUSIC",
  "style": "academy",
  "room": "music",
  "aliases": ["records"]
}
```

| field | meaning |
|---|---|
| `id` | Unique. Also the deep link (`/game/#music`). |
| `title`, `subtitle` | The "press E" prompt and the banner when you enter. |
| `sign` | Short text on the hanging sign above the door and on the directory board (max ~12 characters). Defaults to `title`. |
| `style` | Door look: `iron` (gym), `workshop` (planks + gear), `academy` (purple + mortarboard), `home` (green + wreath), `gold`, `office`, `steel` or `wood`. It also picks the room's default theme. |
| `room` | File name in `data/rooms/` without `.json`. Without a room, the door gets a small generated room with a clue scroll showing `blurb`. |
| `aliases` | Other hash names that should open this room. |
| `blurb` | Text for the clue scroll in a generated room. |

2. Create `data/rooms/music.json` (see below) and a `media/music/` folder for photos.
3. Reload. JSON is served with `no-cache`.

## Add or edit a room

```json
{
  "title": "The Music Room",
  "subtitle": "Records and gigs",
  "theme": "home",
  "zones": [
    { "name": "Record shelf", "x": 1, "w": 10 },
    { "name": "Stage", "x": 11, "w": 12, "theme": "lecture" }
  ],
  "map": [
    "########################",
    "#WWWWWWWWWWWWWWWWWWWWWW#",
    "#WWwWWWWWWkWWWWWWpWWWWW#",
    "#WWWWWWWWWWWWWWWWWWWWWW#",
    "#P........B|..........L#",
    "#....~~~~..|...~~~~~...#",
    "#....~TT~..|...~~~~~...#",
    "#..........|...........#",
    "##########DD############"
  ],
  "props": [
    { "type": "photo", "x": 5, "y": 1, "w": 2, "h": 2, "src": "gig.jpg", "caption": "First gig", "date": "2024" },
    { "type": "scroll", "x": 6, "y": 6, "tier": "easy", "text": "Hello, adventurer." }
  ]
}
```

Rooms wider than the screen scroll: the camera follows the player. 30-47 tiles wide and 12 tall works well for a subject room.

### Zones

`zones` splits a room into vertical bands. Each zone shows a name tag (bottom left) when you walk into it, and can have its own look:

| field | meaning |
|---|---|
| `name` | Shown in the zone tag. |
| `x`, `w` | First column and width in tiles. |
| `y`, `h` | Optional, to limit the zone to some rows (default: the full height). |
| `theme` | Optional theme for this zone (floor, wall, rugs, furniture colours). A pilaster is drawn where the wall theme changes. |
| `colors` | Optional colour overrides for the zone, same keys as the room `colors`. |
| `light` | Optional tint for the zone, e.g. `"rgba(255,170,80,0.05)"`. |

Separate zones with furniture, rugs or a `|` partition in the map.

### Room fields

| field | meaning |
|---|---|
| `title`, `subtitle` | Banner shown on entry. Defaults to the door's title and subtitle. |
| `theme` | One of `study`, `gym`, `office`, `server`, `lecture`, `trophy`, `storage`, `workshop`, `home`, `kitchen`, `romance`, `castle`. Defaults to the door style: wood → study, iron → gym, office → office, steel → server, academy/grad → lecture, workshop → workshop, home → home, gold → castle. |
| `zones` | Optional vertical bands with their own name and theme, see above. |
| `colors` | Overrides theme colours. Each key takes an array of hex colours: `floor`, `floorLine`, `wall`, `wallLine`, `base`, `beam`, `rug`, `mat`, `banner`. Example: `"colors": { "rug": ["#2a4a7a", "#d9a62e"] }` |
| `light` | Room tint as a CSS colour, e.g. `"rgba(255,170,80,0.05)"`. |
| `map` | ASCII layout, see below. |
| `props` | Interactive things, see below. |
| `_note` | Ignored. Use it for comments. |

### ASCII map legend

Each character is one 16x16 px tile. Rows may differ in length; short rows are padded with void.

| char | tile | | char | floor decor (solid) |
|---|---|---|---|---|
| `#` | outer wall / ceiling (solid) | | `P` | plant |
| `W` | back wall face (solid; wall props hang here) | | `B` | bookshelf |
| `.` | floor | | `T` | table (joins neighbours) |
| `~` | rug / carpet (walkable) | | `c` | chair |
| `D` | exit doorway, in the bottom row. Use `DD` for a centred 2-wide door. | | `L` | floor lamp (glows) |
| space | void (solid black) | | `K` | crates |
| | | | `R` / `Q` / `=` / `o` | dumbbell rack / squat rack / bench / plates |
| | | | `S` / `I` | server rack / pillar |
| | | | `\|` | partition wall (joins in all directions) |
| | | | `U` / `O` / `F` | kitchen counter (joins) / stove / fridge |
| | | | `C` | sofa (joins) |
| | | | `V` / `Y` | vase of roses on a plinth / small round table with a lit candle (glows) |

Wall decor goes on `W` rows: `w` window, `t` torch, `f` banner, `m` mirror, `k` clock (shows the real time), `h` chalkboard, `s` shelf, `a` painting, `p` poster, `b` pegboard with tools, `l` fairy lights. Mirrors, chalkboards, pegboards and fairy lights join when placed side by side (`hhhh`).

If the bottom row has no `D`, the game adds one. The player spawns just inside the door. To leave, step onto the door mat, or face the door and press E. You come back out in front of the room's door in the lobby.

### The engagement photo

The big gold frame above the engagement trophy in Our corner (`personal.json`, `"src": "engagement.jpg"`) shows a "PHOTO COMING SOON" placeholder until the file exists. To add the photo, save it as `frontend/game/media/personal/engagement.jpg` (landscape, roughly 3:2, works best). It has `"sharp": true`, so the examine view shows it crisp instead of pixelated. If you replace it later, rename the file or add `?v=2` to `src` (media is cached for a day).

## Props

Every prop has `type`, `x`, `y` (tile column and row, counting from 0 at the top-left of the map), and an optional `label`, which overrides the "Look: ..." prompt. Props on floor tiles block that tile. You interact with a prop by facing it. Wall props (on a `W` tile) are used from the floor row below the wall.

### Photo

```json
{ "type": "photo", "x": 3, "y": 5, "src": "first-day.jpg", "caption": "First day on campus", "date": "Aug 2022" }
```

Drop the file in `media/<room-id>/` and put the file name in `src`. Absolute paths (`/img/x.jpg`) and full URLs also work. Photos are shown pixelated and dithered to fit the world. If a photo is missing or `src` is empty, a generated placeholder shows the expected path.

| field | meaning |
|---|---|
| `src` | file name, absolute path, or URL |
| `caption`, `date` | Shown on the museum card in examine mode. |
| `frame` | `wood`, `gold`, `black` or `white`. Defaults to the theme's frame. |
| `w`, `h` | Size in tiles, for wall photos only (w 1-4, h 1-3). |
| `mount` | Floor photos only: `easel` (default), `pedestal` or `table`. Photos on a `T` tile get `table` automatically. |
| `sharp` | `true` shows the full-resolution photo in examine mode instead of the retro version. |

In examine mode, the left/right arrows browse every photo in the room.

### Diploma

Same as `photo` (`src`, `w`, `h`, `frame`, `caption`, `date`, `sharp`). Without `src`, the game draws a certificate from these fields:

```json
{ "type": "diploma", "x": 3, "y": 1, "w": 2, "h": 2,
  "heading": "University", "text": "This is to certify that", "name": "Tommy Elvebu",
  "title": "has been awarded the degree of ...", "details": ["Grade average: 4.2 / 5", "180 ECTS credits"],
  "date": "June 2026" }
```

`details` is an optional list of extra lines printed under the degree title.

### Clue scroll

```json
{ "type": "scroll", "x": 8, "y": 7, "tier": "easy", "subtitle": "Aug 2022",
  "pages": ["Page one text.", "Page two text."] }
```

`tier` sets the wax seal and glow: `beginner`, `easy`, `medium`, `hard`, `elite` or `master`. The default title is "Clue scroll (<tier>)"; set `title` to override it.

Use `text` for a single string, or `pages` to control the page breaks yourself. Long text is also split into pages automatically. Set `align: "left"` for left-aligned text (the default is centred). The scroll sits on a pedestal, or on the table if it is on a `T` tile. Controls: E/Space shows the next page (or skips the typing), left/right flip pages, ESC closes.

### TV / video

```json
{ "type": "tv", "x": 9, "y": 4, "src": "/videos/squat.mp4", "title": "Squat - 242.5 kg", "caption": "Squat PR" }
{ "type": "tv", "x": 6, "y": 4, "label": "Watch: PR videos", "channels": [
  { "src": "/videos/benchpress.mp4", "title": "Bench press - 180 kg", "caption": "Bench PR" },
  { "src": "/videos/squat.mp4", "title": "Squat - 242.5 kg", "caption": "Squat PR" } ] }
```

With `channels`, up/down flips the channel while watching. A TV is 2 tiles wide (`x` and `x+1`). The video plays inside the pixel CRT. Walk up and press E to zoom in. Controls: E/Space play or pause, left/right seek ±3 s, M mute, ESC walk away (pauses). Only one TV plays at a time, and a TV switches off when you walk away. A broken or missing `src` shows NO SIGNAL. Set `sharp: true` to show the video in full resolution when zoomed in.

Use MP4 (H.264/AAC) with the index at the front, so playback can start before the whole file downloads:

```
ffmpeg -i in.mov -c:v libx264 -crf 23 -preset slow -c:a aac -movflags +faststart out.mp4
```

### Look props

```json
{ "type": "plaque",    "x": 6, "y": 2, "name": "Plaque", "text": "Awarded ..." }
{ "type": "trophy",    "x": 18, "y": 4, "name": "Trophy", "text": "..." }
{ "type": "bookshelf", "x": 1, "y": 4, "text": "..." }
{ "type": "sign",      "x": 1, "y": 4, "name": "Gym page", "text": "...", "link": { "href": "/gym.html", "label": "Gym page" } }
```

Each one opens a text box. A trophy with `"display": "pedestal"` stands on a white marble plinth with a soft spotlight, a slow glow and sparkles (the engagement trophy in Our corner). `"variant": "love"` gives a heart trophy with a ring and floating hearts. With a `link`, the text box offers "E: open ...". External links open in a new tab. A plaque, or any look prop placed on a `W` tile, hangs on the wall.

### Max cape stand

```json
{ "type": "cape", "x": 22, "y": 4, "variant": "max", "name": "Max cape", "text": "...",
  "facts": ["Total level: 2277", "Last 99: Runecraft"] }
```

On a floor tile: a wooden mannequin wearing the cape on a lit display stand. On a `W` tile: the cape hangs from a rod. E opens a close-up with the cape blown up, the `text` and up to four `facts`. `variant`: `max` (the red one the player wears), `quest` or `diary`.

### Couch

```json
{ "type": "couch", "x": 3, "y": 7, "facing": "up", "w": 3, "name": "The PR couch", "text": "...", "color": "black", "wear": 3 }
```

Worn leather couch, solid on its footprint, with look text on E. `facing` is the way someone sitting on it looks: `up` (seen from behind, facing the wall or TV), `down` (seat towards the camera), `left` / `right` (side view). `up`/`down` couches are `w` tiles wide (2-5). Side couches are 1 tile wide and `h` tiles tall (2-4), and `x`,`y` is the bottom tile. `color`: `black`, `brown` or `oxblood`. `wear` 0-3 adds cracks, scuffs, a patched seam, a faded armrest, a stain and duct tape. (For a plain fabric sofa without look text, use the `C` map tile.)

### Desk and Raspberry Pi

```json
{ "type": "desk", "x": 21, "y": 4, "name": "My desk", "text": "...", "screen": "code" }
{ "type": "pi",   "x": 39, "y": 6, "name": "The Raspberry Pi", "text": "...", "link": { "href": "...", "label": "..." } }
```

A desk is 2 tiles wide, with a live monitor (`screen`: `code`, `dash` or `burrito`), keyboard and a steaming mug. With `"screen": "burrito"` the monitor shows a tiny flipping burrito, and E opens a close-up of the screen: a retro browser (made-up address) with a pixel burrito spinning on a bright page, and the desk's `text` typed out as a caption below (E finishes the caption or closes, ESC closes). The Pi sits in its case on a side table with blinking LEDs. Both open a text box.

### Walking-pad workstation and office chair

```json
{ "type": "workstation", "x": 20, "y": 6, "name": "My desk", "text": "...", "bubbles": ["git push", "zzz"] }
{ "type": "officechair", "x": 23, "y": 7, "turn": "right", "name": "Office chair", "text": "..." }
{ "type": "chessboard", "x": 4, "y": 7, "name": "Chess board", "text": "...", "link": { "href": "https://www.chess.com/member/you", "label": "chess.com" } }
```

The workstation is 3 tiles wide and 2 tall, and `x`,`y` is its bottom-left tile. It has a sit/stand desk (white frame, teak top) with a curved ultrawide monitor showing live code and a dashboard, a small Mac desktop, a keyboard and mouse. A see-through (50% opacity) ghost of Tommy, in his normal colours, walks in place on a walking pad in front of the desk with a moving belt, under a green monitor glow. Now and then a speech bubble pops up with a line from `bubbles` (there are defaults). The office chair is an empty black swivel chair, 1 tile; `turn` mirrors it. Both are solid. The chair opens a text box on E; the workstation does too if it has a `text`, otherwise it is just scenery (no prompt).

The chess board is a game in progress; put it on a `T` (table) tile. E shows the text and offers to open the link. A `trophy` can also take `"variant": "love"` for a heart-and-ring trophy with floating hearts.

### Dinner tracker (greenboard)

```json
{ "type": "menuboard", "x": 29, "y": 1, "w": 4, "name": "Dinner tracker 2026",
  "fallback": [ { "dish": "Taco Friday (sample)", "count": 14 } ] }
```

A chalk greenboard on the wall (`w` 3-6 tiles). It loads `GET /api/dinners` (`[{ "count", "dish" }]`, the Google Sheet behind the old food page) when you enter the room. The small board shows the top three; E opens the big board with the top ten as chalk rows with tally marks. If the API cannot be reached, the board says "THE CHEF IS AWAY" and shows the `fallback` dishes as a sample menu. Dish names are drawn with the pixel font, never as HTML.

### Progress greenboard (Boot.dev)

```json
{ "type": "progressboard", "x": 7, "y": 1, "w": 6, "name": "Boot.dev", "level": 63, "status": "Arcanist",
  "path": { "name": "Back-end developer path", "done": 11, "total": 25 },
  "courses": [], "link": { "href": "https://www.boot.dev", "label": "boot.dev" } }
```

A chalk greenboard on the wall (`w` 5-8 tiles, on `W` tiles, used from the floor row below). The left half has chalk formulas. The right half shows `name`, `LVL <level>`, the `status` (rank) and a small progress bar with `done/total`. Walk up and the progress half glows. E opens the big board: a level badge, the rank, the path name, a bar with one cell per course/project, `done/total (percent)` and how many are left. A menu offers "Open <link label>" (new tab) and "Back". `courses` is optional: list names (`"Learn Go"` or `{ "name": "Learn Go", "done": false }`) to get a checklist on the big board. When it is empty, only the path progress is shown. `link` defaults to https://www.boot.dev. Text only, no logos. To update your progress, change `level`, `status` and `path.done` in `study-work.json`.

### Treasure chest (gym programs)

```json
{ "type": "chest", "x": 38, "y": 6, "name": "The Program Vault", "intro": "Pick one ...",
  "programs": [
    { "title": "Powerlifting Program", "summary": "...", "pages": ["How to run it: ..."],
      "link": { "href": "https://docs.google.com/...", "label": "Google Sheet" } } ] }
```

E at the chest: the lid opens with sparkles and a fanfare, then a menu lets you pick a program. The program is shown on a clipboard in handwriting, with pages and a button that opens `link` in a new tab. Controls: up/down choose, E pick, ESC back to the menu, ESC again closes the chest.

### Project boards (the workshop)


Projects live in `data/projects.json`. A `board` prop hangs one on a room's back wall:

```json
{ "type": "board", "x": 3, "y": 1, "project": "kmeans" }
```

`project` is an id from `projects.json` (you can also put the project fields inline in the prop). A board is 3 tiles wide (`w` 3-5) and uses the wall rows below `y`. Walk close and a board glows and bounces a "!". Stand in front of it and a name plate appears; press E to examine it. The camera leans in and the board is redrawn large: the title, a doodle that sketches itself, the description written out like marker (or chalk), the tags as sticky notes, a "CONTENTS" checklist of the notebooks, and "PROJECT 2/4". A menu in the corner offers:

- **Open notebook**: a retro computer slides up, boots (BIOS text, memory test, `C:\> NOTEBOOK.EXE`) and opens the notebook HTML page in a `notebook.exe` window on the CRT. The page is a real iframe placed over the monitor's screen, so it scrolls, clicks and selects text like normal.
- **GitHub**: opens the repo in a new tab.
- **Back**: closes the board.

```json
{
  "id": "gas",
  "title": "Gas Welfare Analysis",
  "label": "GAS & NOK",
  "style": "greenboard",
  "doodle": "curve",
  "tags": ["Python", "Economics", "Welfare"],
  "description": "Welfare analysis of Norway's gas economy ...",
  "github": "https://github.com/you/repo",
  "notebooks": [
    { "label": "1. Research Question", "src": "/projects/gas-welfare-analysis/notebook.html#Research-Question" },
    { "label": "2. Background", "src": "/projects/gas-welfare-analysis/notebook.html#2.-Background" }
  ]
}
```

| field | meaning |
|---|---|
| `id` | Unique id. It also seeds the random bits of the art. |
| `title` | Full title, shown big on the board and in the window title bar. |
| `label` | Short name written on the small wall board and on the name plate. Max ~10 characters from A-Z 0-9 `- . ! ? ' : / &`. |
| `style` | `whiteboard` (markers), `greenboard` (chalk) or `corkboard` (pinned paper notes and red string). Defaults to `whiteboard`. The old `board` field still works. |
| `doodle` | The sketch: `scatter` (clusters), `tree` (decision tree), `network` (neural net), `curve` (supply/demand) or `bars` (bar chart). |
| `tags` | Optional. A few short strings shown as sticky notes. Up to two rows fit. |
| `description` | One or two sentences. Long text gets pages (E shows the next page). |
| `github` | Optional repo URL. Without it, the menu has no GitHub entry. |
| `notebooks` | The pages to show on the computer: `label` + `src`. Each one is a chapter. `src` can point at different files or at `#anchors` in one file. Same-origin pages work best, because ESC can only be forwarded out of a same-origin iframe. |

**Board controls:** left/right browse the boards in the room (the camera pans along the wall, and when you close you are standing in front of the board you were viewing), up/down move the menu, E chooses (or finishes the writing), and ESC goes back. On touch screens, tap the menu or the side arrows, or use the d-pad with A/B.

**Computer controls:** left/right switch chapter (or click the chapter list), hold up/down to scroll, E/Space page down, PageUp/PageDown/Home/End, and F or the title-bar button for full screen. ESC leaves full screen first, then powers the monitor off (CRT shrink) and returns to the board. The close button and the power button on the bezel do the same. ESC also works while the notebook has keyboard focus.

## The Holy Grail visitors book

The grail at the far right of the lobby is the guest book. It uses the same API as the old guest book page:

- `GET /api/guestbook` gives the entries (newest first). They are written into a big book in a handwriting font. Left/right turn the pages.
- **Sign the book** (E, the wax seal button, or the last page) switches to a form on the right page: name and message. Type straight into the book. Hidden text inputs sit over the fields, so phone keyboards work too. Tab/Enter goes to the next field, Enter on SIGN sends, ESC goes back.
- `POST /api/guestbook` with `{ name, message }`. The backend requires a name of max 100 characters and a message of max 100 words; the form checks the same rules first. A quill animation plays while it sends. On success the entry appears at the front of the book. Server errors (such as a 422 message) are shown in the book.
- Spam protection: length limits, the form is disabled while sending, and a 60 second cooldown per browser (`localStorage`).
- Offline (no backend): the book shows a few sample entries, and signing says the server is offline.
- Everything is drawn as plain text on the canvas, never as HTML.

## Controls

| | keyboard | touch |
|---|---|---|
| move | arrows or WASD (hold Shift to run) | d-pad |
| use, next page, play/pause, enter a door | E, Enter or Space | A |
| back / close / walk away | ESC | B |
| jump (when nothing is open) | Space | B |
| mute | M, or the Sound button | Sound button |

## Notes

- **Caching:** Media files (jpg/png/mp4...) are cached for 1 day by nginx. When you replace a file, rename it or add `?v=2` to `src`. JSON, JS and CSS are `no-cache`.
- **Video seeking locally:** Seeking needs HTTP Range support. `dev_server.py` now has it, but restart the server after pulling the change.
- **Sizes:** The camera follows the player, so rooms can be wide (the default subject rooms are 30-47 tiles). 12 rows tall is the standard.
- **New prop types:** Add a factory in a small module (see `cape.js`, `workprops.js`, `menuboard.js`) that returns a prop built with `base()` from `propkit.js`, and spread it into `FACTORIES` in `props.js`. A prop can define `draw`, `drawFx`, `update`, `dispose`, and `createMode(game)` to open its own overlay.
- **Code map:** `main.js` (boot + input routing), `scene.js` (doors, iris transitions, deep links), `lobby.js` + `doors.js` + `grail.js` (the lobby), `room.js` + `decor.js` + `themes.js` (rooms), `props.js` + `propkit.js` (props), `api.js` (dinners + guest book), `guestbook.js` + `textfield.js` (the book).
