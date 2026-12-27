# Portfolio

This Next.js App Router site uses Tailwind CSS, NextAuth with GitHub, and Neon Postgres. The home page includes projects, likes and work experience. Visitors can sign the Guestlog and open Explore for a beach city, a portfolio tour and two racing games.

## Make it yours

Edit [`lib/config.ts`](lib/config.ts) for personal details, navigation, projects, case studies and metadata. The illustrated tour, game rules and artwork live in [`app/explore`](app/explore).

Then replace two images with your own (keep the filenames):

- `app/opengraph-image.jpg` — the social-share preview image
- `app/favicon.ico` — the browser tab icon

## Content in `lib/config.ts`

| Section | Controls |
| --- | --- |
| `author` | Your name, role, GitHub username (the guestbook admin who can delete any comment), employer, bio, skills and extra profiles for structured data |
| `site` | Your production URL (used for canonical links, sitemap, robots, Open Graph) |
| `seo` | Page/share title, title template, description, Open Graph site name, X/Twitter handle |
| `nav` | Header navigation links (also builds the sitemap) |
| `social` | Footer social links |
| `home` | Intro heading + bio, project section headings, and the Experience list |
| `projectsPage` | `/projects` page title, meta description, and headings |
| `guestlog` | `/guestlog` page title + description |
| `projects` | Your `personal` and `hackathon` project lists (shown on both pages). Set `caseStudy` to link a project to its write-up |
| `caseStudies` | Project write-ups served at `/projects/<key>` and listed in the sitemap. Bump `updated` when you edit one |
| `caseStudyPage` | Labels on the case study pages |
| `guestbook` | Guestbook UI labels (Comments heading, empty state, input, buttons, sign in/out) |
| `errorPage` / `notFound` | Copy for the error and 404 pages |

The file is fully typed and commented — the `RichText`, `Project`, and `ExperienceItem` types at the top explain the less-obvious fields (like inline links in the bio).

## Local setup

Use Node 24 and the pnpm version pinned in `package.json`. Keep the existing NextAuth v5 beta for Guestlog session compatibility.

1. Run `pnpm install --frozen-lockfile --strict-peer-dependencies`.
2. Copy `.env.example` to `.env.local` and set the following variables.
   - `AUTH_SECRET` — any random string (`openssl rand -base64 32`)
   - `POSTGRES_URL` — a Neon (or any Postgres) connection string
   - `AUTH_GITHUB_ID` / `AUTH_GITHUB_SECRET` — from a [GitHub OAuth app](https://github.com/settings/developers)
3. Create the database tables by running [`db/schema.sql`](db/schema.sql) against your `POSTGRES_URL`.
4. Run `pnpm dev` and open [localhost](http://localhost:3000).

## Explore

Open `/explore` to play Port 510, an open beach city. `/explore#directory` lists every project, reads without JavaScript, and has links to the three standalone experiences. The game starts on the beach with the controls in your hands. Move with WASD or the arrow keys and hold Shift to go faster. E or F gets into vehicles and out of them again, moving or not, goes through doors and picks things up, and E hits when there is nothing to use. Space jumps on foot. While driving, hold Space to drift or to hop a boat. In a plane Space jumps out. J reads the mission marker at the side of the screen and shows the way there, R puts you back on your feet and M opens the map, which also holds the settings. Touch and gamepads work too, and nothing steers, boards or brakes for you. The game saves in this browser.

### Things to do in Port 510

The whole city is open from the first minute. Courier runs, taxi fares, car recovery and boat trips pay cash, the driving school has a course of twenty cones, and five businesses can be bought and earn while you play. A day lasts about 24 minutes and it rains now and then.

Eight people have something to ask. Their missions are optional, and nobody ever takes the controls away: they talk while you play. A mission that goes wrong says why in a few words, and the action button starts it again on the spot. Nobody robs you, fines you or hits you, and every mission has an honest way through.

| Mission | From | What you play |
| --- | --- | --- |
| The getaway | Khan | Drive him to the pier with three polite drivers trying to box you in |
| Flat out | Skeet | A sprint from one end of Flamingo Drive to the other |
| Wrong keys | Mrs. Gupta | Follow her purple car without being noticed, then bring it home in one piece |
| Off the roof | Moxie | A long jump on a motorbike from the roof of the car park |
| Eight buoys | Cap Ferro | Knock over eight buoys against the clock |
| Six rings and a beach | Cap Ferro | Fly through the rings, jump out and land on the sand |
| Once round the Kink | Duke | One lap of the town against three rivals |
| Catch that van | Nana Bolt | Chase a van through the rain at night |

### Port 510 development

Use Node 24 and the pinned pnpm version. Run these commands from the repository root.

- The city is made from code when the game starts. `city/plan.ts` lays it out, `city/game.ts` runs it and `app/explore/_city` draws it. Its textures and baked light are drawn on the graphics card once the game is running (`bake.ts`), so they add nothing to the download.
- `pnpm city:build` packs the vehicles, the people, the recordings and the sound scripts into `public/port510`, and writes the names the game asks for to `city/pack.ts`. Commit that file when it changes. `pnpm dev` and `pnpm build` run this first.
- The vehicles are built by the Python scripts in `tools/art`, run in Blender 5.2, and the scans and bodies are prepared by the `.mjs` scripts beside them. What they write is in `city/art`, so nobody needs Blender to build the site.
- Install the test browser with `pnpm exec playwright install chromium`. After `pnpm build`, `node tools/qa/local-release.mjs` checks the routes, script sizes, headers and a first visit on port 3521, and `pnpm exec playwright test --project=chromium --project=touch` runs the browser tests on port 3510. They turn the game's frames by hand, so a slow machine gives the same result. Set `PORT510_SQL_FIXTURE=memory` to include a local Guestlog.
- The missions are in `city/gigs.ts` and the rules they run on in `city/missions.ts`. `node --test tests/missions.test.mjs` plays each one from start to end with the buttons a visitor has.
- `town.status` in `city/town.ts` holds everything the screen has to show as plain values.
- Recorded sound lives in `city/audio`, with the place of every cut in `marks.json` and every source in `city/art/licences.txt`. Everything else is drawn by `app/explore/_sound`. After a change, `node tools/sound/hear.mjs <folder>` plays seven scenes with the real mixer, saves them as WAV files and prints loudness, peaks, clicks and tone.
- Add `?qa` to `/explore` to reach the running game as `window.port510` in the console.
- See the [release and rollback instructions](PORT510-RELEASE.md).

### Standalone experiences

- `/explore/tour` loads four scenes into one canvas. Track the 510 in FleetView, send its photo in Quicture, guide the HackCanada sled and try four examples of my work at We Know Training. Drag or use the HTML controls. Arrow keys move sliders and steer the sled, Enter activates a control, and Skip moves to the next chapter. The photo and sample signup stay in the browser.
- `/explore/grand-prix` loads Three.js on the first drive. Use the arrow keys or WASD, Space for boost and P to pause. Touch controls support simultaneous steering and throttle. Brake before the tighter bends, then accelerate out. The race needs WebGL 2.
- `/explore/pit-wall` pauses for a call before each lap. Choose a pace and check the forecast in Timing. The yellow marker predicts your position at pit exit. After a stop, the race compares the stint with keeping your previous tires at the same pace. Tab between control groups and use the arrow keys to change a selection.

Both games save progress on the device. Grand Prix records completed sessions and Pit Wall records completed laps. With storage disabled the games work until you leave. The site, tour and Pit Wall work without WebGL. Reduced motion turns the tour into untimed steps, skips animated laps in Pit Wall and steadies the Grand Prix camera.

## Scripts

- `pnpm dev` — start the dev server
- `pnpm build` — production build
- `pnpm start` — run the production build
- `pnpm lint` — lint with ESLint
- `pnpm typecheck` — generate route types and check TypeScript
- `pnpm test` — run the Node tests for portfolio data, redirects, the city, saves, sound, racing and strategy
