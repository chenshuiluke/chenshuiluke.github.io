# lukecs.com

Luke Chen Shui's personal site: a pixel-art space scene with a small blog. It lives at <https://lukecs.com>.

It is built with [Next.js](https://nextjs.org) into plain files and served by GitHub Pages. There is no server and no database.

This README is written for someone who has not seen the code before. If a word is unfamiliar, look in the [glossary](#glossary) at the end.

## Start here

You need [Node.js](https://nodejs.org) version 24, which comes with `npm`. Use `npm`, not `pnpm` or `yarn`: the deploy uses `npm`, and mixing them causes trouble.

```bash
npm install
npm run dev
```

Then open <http://localhost:3000>.

| Command | What it does |
|---|---|
| `npm install` | Downloads the packages the site needs. Run it once, and again after pulling changes. |
| `npm run dev` | Checks the blog posts, then runs the site on your computer. Changes to code show up at once. |
| `npm run dev:content` | Run this in a second terminal while writing a post. It re-reads posts as you save them. |
| `npm run lint` | Checks the code against the [house rules](#the-house-rules). |
| `npm run build` | Checks the posts, then builds the finished site into the `out/` folder. |
| `npm run preview` | Serves the `out/` folder, so you can see exactly what will go live. Run `npm run build` first. |
| `npm run assets` | Remakes the pictures in `public/` from the originals in `assets/`. See [Pictures](#pictures). |

## Where things live

```
content/blog/         the blog posts, one file each
assets/               original artwork, too big to put on the web
public/               pictures and other files served as they are
scripts/              makes the pictures in public/ from the ones in assets/
src/app/              one folder per page of the site, plus styles shared by every page
src/components/       the pieces pages are built from, one folder each
src/lib/              code that draws things and works things out, used by the components
src/fonts/            the site's fonts
```

Every file starts with a comment that says what it is for. These are the ones to open first:

| To understand... | Open |
|---|---|
| the home page | `src/app/page.tsx` |
| the frame every page sits in (sky, animation, top strip, ground) | `src/components/SiteChrome/SiteChrome.tsx` |
| everything that moves | `src/components/SpaceSimulation/SpaceSimulation.tsx` |
| the sky | `src/components/Sky/Sky.tsx` |
| the blog | `src/content/index.ts`, then `src/app/blog/page.tsx` |
| shared colours, buttons, boxes, and what is in front of what | `src/app/globals.css` |
| facts like the site's name and email | `src/lib/site.ts` |

## A tour of the space scene

Three things draw the scene, back to front:

1. **`Sky`** draws the nebula clouds and stars on a picture the size of the screen.
2. **`SpaceSimulation`** moves the black hole, planets, comets and UFOs, bends the text, and animates the avatar.
3. **`PixelPlanet`** is one turning planet. The home page has six.

All the artwork except the planets' surface maps and the avatar is drawn by code, one pixel at a time.

### One frame of the animation

About sixty times a second the browser calls `frame()` in `SpaceSimulation.tsx`. It is short, and it lists everything that happens, in order. Each step is in its own file in the same folder:

| Step | File | What happens |
|---|---|---|
| 1 | `move-black-hole.ts` | The hole follows the mouse, or wanders by itself. |
| 2 | `step-physics.ts` | Gravity moves the planets, comets and UFOs. The hole swallows what falls in. UFOs steer and fire. |
| 3 | `sparks.ts` | Sparks fly off whatever the hole is stretching. |
| 4 | `bend-text.ts` | Words lean toward the hole. |
| 5 | `avatar-camera.ts` | The avatar's eyes follow the hole, and he photographs things. |
| 6 | `planets.ts` | Each planet's element is slid to where gravity has put it. |
| 7 | `draw-space.ts` | Comets, UFOs, missiles, sparks and torn planets are drawn. |
| 8 | `draw-black-hole.ts` | The hole is drawn. |

Everything that changes from one frame to the next is kept in one object, the **world**, described field by field in `world.ts`. Every function is handed the world. Nothing is remembered anywhere else.

The rules each thing follows, and the code that draws it, are in `src/lib/`:

| File | What is in it |
|---|---|
| `gravity.ts` | How bodies pull on one another. |
| `black-hole.ts` | What the hole pulls, swallows and stretches, and how it bends light. |
| `black-hole-art.ts` | Drawing the hole. |
| `torn-planet.ts` | A planet being pulled apart. |
| `comets.ts` | Comets and their embers. |
| `ufos.ts`, `missiles.ts`, `ufo-art.ts` | How UFOs behave, what they fire, and how they are drawn. |
| `nebula.ts` | The clouds in the sky. |
| `pixel-planets.ts`, `planet.worker.ts` | Drawing a turning planet, and the worker that keeps them all turning. |
| `constellations.ts` | The four constellations on the home page. |
| `pixel-art.ts`, `screen.ts` | Small tools the files above share. |

The numbers in the simulation are chosen to look good. Only one formula is real physics: how the hole bends the light of the sky behind it (`whereLightCameFrom` in `black-hole.ts`).

Visitors who have asked their device for less motion get a still sky and no simulation.

### How the simulation finds things on the page

The planets, the words and the avatar are ordinary page elements. The simulation finds them by labels in the HTML that start with `data-`. Each label is explained where it is set:

| Label | Set in | Used for |
|---|---|---|
| `data-space-scene` | `Scene.tsx` | The element wrapping the whole page. |
| `data-planet`, `data-planet-picture` | `PixelPlanet.tsx` | A planet to move, and its picture. |
| `data-hole-text` | `GravityText.tsx` and a few others | A word that leans toward the hole. |
| `data-space-avatar`, `data-avatar-…`, `data-aim-…` | `Avatar.tsx` | The avatar's parts. |
| `data-hero-sky` | `HeroSky.tsx` | The top section of the home page, measured by the sky. |

Two labels go the other way: the simulation sets them and the CSS reacts. `data-hole-mood` (on the avatar) draws his worried face, and `data-black-hole-active` (on the scene) hides the mouse pointer while the mouse is steering the hole.

## A tour of the blog

A post travels like this:

1. You write `content/blog/2026-04-24-hello-world.mdx`.
2. **Velite** (`velite.config.ts`) reads every post, checks its header, and writes the results into the `.velite/` folder. It also writes the RSS feed, `public/rss.xml`.
3. **`src/content/index.ts`** reads that folder and applies the rules every page shares: drafts are hidden, and lists are newest first.
4. The pages in `src/app/blog/` show the posts: the front page (`page.tsx`), one post (`[slug]/page.tsx`) and one tag (`tags/[tag]/page.tsx`).

`.velite/`, `out/`, `public/rss.xml` and `public/static/` are made by tools every time. Never edit them, and they are not kept in git.

## The house rules

The code is written so that someone who has done one beginner JavaScript course can read it. New code should keep to the same rules:

1. Every file opens by saying, in plain words, what it is for and what is in it.
2. Every function has a plain sentence above it saying what it does.
3. Every number has a name and a unit: `const PANIC_STARTS = 220; // pixels`.
4. One idea per line. No `a ? b : c ? d : e`, no two statements on one line, no tricks.
5. Names are whole words: `speedX`, not `vx`. Only `x`, `y`, `i` and `t` are short.
6. Everything that changes lives in one labelled place. A function named "draw" only draws.
7. Functions are short (about 50 lines) and so are files (about 300).
8. Each rule and each number is written once.
9. Hard words are explained where they appear, and listed in the glossary below.
10. `npm run lint` checks rules 4, 5 and 7. Its settings are in `eslint.config.mjs`.

## How do I...

**Move a planet on the home page, or change its size?**
Edit its box in `src/app/page.module.css`.

**Add another planet to the home page?**
Add a line to `src/app/page.tsx` like the six already there, and a box for it in `page.module.css`.

**Add a new kind of planet?**
Put its surface map in `assets/space/`, add its name to `PLANET_MAPS` in `scripts/prepare-assets.mjs`, and run `npm run assets`. Then add it to `planetMaps` and `LOOKS` in `src/lib/pixel-planets.ts`, and to `SPARK_COLORS` in `src/components/SpaceSimulation/planets.ts`.

**Change a colour used across the site?**
The named colours are at the top of `src/app/globals.css`.

**Add a constellation, or reshape one?**
`src/lib/constellations.ts`. Each is a list of points joined by lines.

**Make the black hole stronger, or reach further?**
`PULL_STRENGTH` and `PULL_REACH` in `src/lib/black-hole.ts`.

**Have more or fewer comets, or different colours?**
`COMETS` in `SpaceSimulation.tsx`, and `COMET_HUES` in `src/lib/comets.ts`.

**Change how the avatar aims his camera?**
When and how far he leans is in `src/components/SpaceSimulation/avatar-camera.ts`. The pictures of him aiming are made by `scripts/avatar-aim.mjs`; after changing it, run `npm run assets`.

**Change the site's name, description or email?**
`src/lib/site.ts`.

**Change what is in front of what?**
Every layer is listed at the top of `src/app/globals.css`.

## Writing a blog post

1. Make a file in `content/blog/` named `YYYY-MM-DD-some-words.mdx`. The words become the post's address: `2026-04-24-hello-world.mdx` is shown at `/blog/hello-world`.

2. Start it with a header between two `---` lines, then write the post in Markdown:

   ````mdx
   ---
   title: Hello, world
   date: 2026-04-24
   tags: [meta, intro]
   summary: First post on the new blog.
   ---

   Posts are **Markdown**. Code samples are coloured for you:

   ```ts
   function greet(name: string) {
     return `hi, ${name}`;
   }
   ```
   ````

3. For pictures, make a folder `public/blog/hello-world/`, put them in it, and write `![a description](/blog/hello-world/cover.jpg)`.

4. Run `npm run dev` and open <http://localhost:3000/blog>. For the post to update as you save, also run `npm run dev:content` in a second terminal.

5. Commit the post and push. The site rebuilds by itself (see [Putting changes live](#putting-changes-live)).

### The header

| Field | Needed? | What it is |
|---|---|---|
| `title` | yes | The post's title, 120 letters at most. |
| `date` | yes | The day it was published, as `2026-04-24`. |
| `summary` | yes | One or two sentences, 280 letters at most. Shown on cards and in the feed. |
| `tags` | no | A list like `[phone, battery]`. Each tag gets a page at `/blog/tags/<tag>`. |
| `updated` | no | The day it was last changed. |
| `cover` | no | A picture shown above the post. The path is from the post's own file, for example `./cover.jpg`. |
| `draft` | no | `true` keeps the post off the live site. |
| `slug` | no | Sets the post's address yourself, instead of taking it from the file name. |

A mistake in a header stops `npm run dev` and `npm run build` with a message saying which post and which field. That is on purpose: otherwise the post would silently go missing.

### Drafts

A post with `draft: true` never appears on the live site, in the feed or in any list. While you run `npm run dev` it does have a page, so you can read it by typing its address (`/blog/hello-world`), but nothing links to it.

## Pictures

Original artwork is in `assets/`. It is not served: the files are too large. `npm run assets` (`scripts/prepare-assets.mjs`) writes web-sized copies into `public/`. The copies are kept in git, because the deploy does not run that script. So after changing anything in `assets/`, run `npm run assets` and commit what it writes.

| Files in `public/` | How they are made |
|---|---|
| `space/*.webp` (planet surface maps) | `npm run assets` |
| `luke-avatar-pixel.webp`, `luke-avatar.webp` | `npm run assets` |
| `avatar-aim/*.webp` (the avatar aiming up and down) | `npm run assets` (`scripts/avatar-aim.mjs` explains how) |
| `avatar-head-32.png`, `-180.png`, `-192.png` (browser tab icons) | By hand |
| `og.jpg` (the picture shown when a link is shared) | By hand: a 1200 by 630 screenshot of the home page |
| `rss.xml`, `static/` | By the build, every time. Not kept in git. |

The fonts are in `src/fonts/`, which has its own README.

## Putting changes live

Pushing to the `master` branch is all it takes. GitHub then runs `.github/workflows/deploy.yml`, which installs the packages, runs the linter, builds the site and publishes the `out/` folder. It takes a couple of minutes.

- To watch it, open the **Actions** tab of the repository on github.com.
- If a step fails, the live site is left as it was. Open the failed run and read the step with the red cross.
- To run it again without pushing, open the workflow in the Actions tab and press **Run workflow**, or press **Re-run jobs** on a failed run.
- The address `lukecs.com` is set in the repository's settings on github.com (Settings, then Pages), not in a file here. The same page must have "Source" set to "GitHub Actions".

To check before pushing, run `npm run lint` and `npm run build`. If both pass, the deploy will too.

## When something goes wrong

| What you see | What to do |
|---|---|
| "Schema validation failed" | A post's header has a mistake. The lines above the message name the post and the field. |
| "Cannot find module '../../.velite'" | The posts have not been read yet. Run `npm run dev` or `npm run build` once. |
| The linter complains | It names the file, the line and the rule. The rules are explained in `eslint.config.mjs`. |
| A planet is a plain grey ball | Its map did not load. Check that `public/space/` has its file, or run `npm run assets`. |
| A picture is missing on the live site but fine locally | It was not committed. Run `git status`. |

## Loose ends

`npm run build` passes `--webpack` to Next.js, which makes it build with its older bundler. The newer one (the default, and what `npm run dev` uses) also works, but it copies the source file of the planet worker into the finished site, where it does not belong and where the type-checker then trips over it on the next build. Try removing the flag again after upgrading Next.js.

Two packages in `package.json`, `@mdx-js/mdx` and `@mdx-js/react`, are not used and can be removed with `npm uninstall @mdx-js/mdx @mdx-js/react`. The `sharp` package, which `scripts/prepare-assets.mjs` uses, is installed only because Next.js needs it; `npm install -D sharp` would list it properly. The `shiki` package looks unused but is needed by `rehype-pretty-code`, which colours code samples: leave it.

There are no automated tests. The linter, the type-checker (part of `npm run build`) and the post header check catch most mistakes; the rest is looking at the site.

## Glossary

**body**: Anything gravity moves: a position, a speed and a mass. See `src/lib/gravity.ts`.

**canvas**: A blank picture on the page that code can draw on. Its **context** is the object holding the drawing commands.

**client component**: A component that runs in the visitor's browser, so it can react to clicks, scrolling and time. Its file starts with `"use client"`. Most components here run only while the site is being built.

**component**: One reusable piece of a page, written as a function that returns HTML. Each has a folder in `src/components/`.

**CSS module**: A `.module.css` file. Its styles apply only to the component that imports it.

**dither**: Faking an in-between colour by mixing dots of two colours in a pattern. See `ditherThreshold` in `src/lib/pixel-art.ts`.

**disk**: The glowing, tilted ring of hot gas circling the black hole. Astronomers call it an accretion disk.

**effect (`useEffect`)**: React's way of running code once a component is on the page, and tidying up when it leaves.

**frame**: One redraw of the screen. Browsers do about sixty a second.

**frontmatter**: The header at the top of a post, between two `---` lines.

**layer (`z-index`)**: Which things are drawn in front of others. Listed at the top of `src/app/globals.css`.

**mass**: How heavy a body is. Heavier bodies pull harder.

**MDX**: Markdown that can also contain components. The format of the posts.

**pixel art**: Pictures made of large, visible square pixels, drawn at a small size and shown bigger.

**radians**: Another way to measure angles, used by the maths functions. Half a turn is `Math.PI` radians, which is 180 degrees.

**RSS**: A file (`/rss.xml`) that feed-reader apps check to learn about new posts.

**seed**: The starting number for a source of "random" numbers that gives the same numbers every time. See `randomNumbers` in `src/lib/pixel-art.ts`.

**sheet**: One big picture holding many small ones side by side, so drawing one is just copying a rectangle. Used for the UFOs.

**slug**: The short name in a post's address: `hello-world` in `/blog/hello-world`.

**static export**: Building every page into a plain file ahead of time, so no server program is needed.

**step**: One small move forward in time for the simulation: 1/120 of a second.

**Velite**: The tool that reads the posts and turns them into data. Its settings are in `velite.config.ts`.

**worker**: A second program the browser runs alongside the page. The planets are painted in one, so painting never slows the page.

**world**: The one object holding everything in the simulation that changes. See `src/components/SpaceSimulation/world.ts`.
