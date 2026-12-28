# Roughly

A handwritten diary that runs on your own computer. Every page is a file in `diary/`.

## Open it

```
pnpm install     # the first time
pnpm diary       # builds it and opens the book at http://localhost:4321
```

`pnpm start` skips the build. `pnpm dev` is for changing the design.

## Write in it

Go to **Write**. Saving creates a file such as `diary/2026-12-28-the-day.md`, and photos go in `diary/pictures/`.
Unfinished pages are remembered in the browser. Pages you tear out move to `diary/.bin/`.

You can also put files in `diary/` yourself. They show up when you reload:

- **`.md`**: plain writing with optional details at the top:

  ```
  ---
  title: Rain all day
  date: 2026-12-27
  weather: rain          # sun cloud rain snow wind fog moon
  mood: slow and content
  tags: [home, quiet days]
  picture: window.webp   # a file in diary/pictures
  alt: What the picture shows
  caption: Written under it
  pressed: poppy         # tickseed gentian wild-rose california-poppy baby-blue-eyes columbine fern mushroom
  keepsakes:
    - { type: note, text: Sit on the left next time. }
    - { type: list, title: things that happened, items: [soup, soup again] }
    - { type: receipt, title: Kiosk, lines: [[hot chocolate, "3.20"]], note: thanks }
  ---
  ```

  `==words==` draws a pen circle around them.

- **`.html`**: a whole page of its own. It keeps its look and scripts, but runs sealed off from the rest of the diary.
  Styles and pictures must be inside the file or online. Use `font-family: Caveat` for the diary's handwriting.
  The same details can go in a comment on the first line: `<!-- diary` … `-->`.

To make it yours, change the name and introduction in `src/site.ts`, then delete the sample pages.

## Who can see it

`pnpm diary` only answers on this computer. There is no password, and writing is only allowed from this computer.
To keep a backup, copy the `diary/` folder. To keep it out of a public repository, add `diary/` to `.gitignore`.

## Put it on Vercel

1. Put this folder in a **private** GitHub repository, with `diary/` and `pnpm-lock.yaml` included.
2. On Vercel, choose **Add New → Project** and pick the repository. There is nothing to set.

After that, write here with `pnpm diary`, then commit and push. The new page is online once Vercel has rebuilt.

Writing is switched off online, because Vercel can't keep files that are saved there.
**Anyone with the address can read the diary**, and search engines may list it. Set `searchable: false` in `src/site.ts` to ask them to stay out.
If you use your own domain, put it in `url` in the same file, so links, the sitemap and share pictures point to it.

## The other pages

- **Pictures** is made from the photos in your pages.
- **Music** reads the address in `spotifyApi` (`src/site.ts`). It is refreshed every five minutes or so. If the address doesn't answer, the page says so. The short clip of a live song comes from Spotify's own embedded player.
- **The window** on Diary and Me is live from Discord through [Lanyard](https://github.com/Phineas/lanyard), using `discordId`. It only works while that account is in Lanyard's Discord server.
- **Me** is written in `src/me.ts`.

For search and sharing there are `/sitemap.xml`, `/robots.txt`, `/rss.xml` and a drawn share picture for every page at `/og/<page>.png`.

## Credits

- Pressed plants and butterflies: old botanical plates, public domain or CC0, from the Met (columbine), Rawpixel (California poppy), the Biodiversity Heritage Library on Flickr (fern, mushroom) and Flickr collections (the rest).
- Robin and birds on a branch: Rawpixel, CC0. Shells: *Conus Gloria Maris* plate, Flickr, public domain.
- Paper: ambientCG, CC0. Wood: Poly Haven, CC0.
- The cat: [oneko.js](https://github.com/adryd325/oneko.js) by adryd, MIT. `cat: false` in `src/site.ts` sends it home.
- Line doodles: [Doodle Icons](https://github.com/oreo-design/doodle-icons) by Nicole Tang, MIT.
- Fonts: Caveat, Reenie Beanie and Shadows Into Light, SIL Open Font License.
- Watercolours, ink, torn paper, washi tape, wax seals, lace, cloth, pictures, weather marks and colour stickers were made for this diary.
