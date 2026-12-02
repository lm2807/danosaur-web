# DanOS

A pixel-art "desktop OS" redesign of danosaur.com. Plain HTML/CSS/JS with no build step.

## Run it

```sh
cd ~/git/danosaur && python3 -m http.server 8765
open http://127.0.0.1:8765
```

Serve it over HTTP rather than opening `index.html` as a file. Over `file://` the pixel portrait stays smooth instead of posterized.

Useful URLs:
- `?boot=0` skips the boot and login sequence.
- `#resume`, `#photos`, `#telescope`, `#music`, `#mail`, `#terminal`, `#values` and `#dinorun` open straight into one app. These work as shareable deep links.

## Layout

| File | What it holds |
|---|---|
| `js/content.js` | **All of Dan's words**: bio, jobs, values, photo list, dad jokes |
| `js/sprites.js` | Pixel art as character grids. Outlines are added automatically |
| `js/os.js` | Window manager, menu bar, dock, boot/login, wallpaper |
| `js/apps.js` | About, Résumé, Values, Lightbox, Telescope, Tapedeck, Mail, Terminal, Trash, Welcome note, DanOS HD |
| `js/music.js` | Web Audio chiptune player and boot chime |
| `js/dinorun.js` | Dino Run game |
| `assets/` | Photos (480px copies from the current site) and portrait |

## TODO

- [ ] Fastly dates: the live site says Feb 2022 – Oct 2023, the same as Marqeta. The prototype uses Mar 2021 – Feb 2022 (inferred). Confirm.
- [ ] Full-resolution photos. Google only serves 480px copies.
- [ ] Photo captions (`photos` in `content.js`), including the unidentified Telescope target.
- [ ] Real music for the Tapedeck, or keep the chiptunes.
- [ ] Contact form backend (Cloudflare Worker) to replace the Google Form.
- [ ] Hosting: Cloudflare Pages on danosaur.com, plus a DNS cutover from Google Sites.
