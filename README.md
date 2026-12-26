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

Open `/explore` to play Port 510, an open beach city with a playable film in it. `/explore#directory` lists every project, reads without JavaScript, and has links to the three standalone experiences. The game asks for a name first, then the film starts. E skips a film. Move with WASD or the arrow keys and hold Shift to go faster. E gets into vehicles, goes through doors and picks things up, and hits when there is nothing to use. Space jumps on foot and gets out of any vehicle, moving or not. While driving, hold E to drift, to hop a boat or to climb in a plane. R puts you back on your feet and M opens the map, which also holds the settings. Touch and gamepads work too, and nothing steers, boards or brakes for you. The game saves in this browser.

### The story of Port 510: One More Take

Max is new in town, has just lost a room to somebody else and pushes supermarket carts for a living. A cash job on a rainy film set puts him at the wheel when Khan, the city's biggest film star, climbs in at the wrong moment and says "Drive." Khan's producer, Vale, has been faking car wrecks on film and stealing the real cars, one of them the yellow taxi that belonged to Khan's father. The name you give is used everywhere, and Max is only the default.

Every scene has an honest way through. Nobody steers for you, robs you, fines you or hits you, and a scene that goes wrong starts again from its last mark in a couple of seconds.

| # | Scene | What happens | What you play | Opens |
| --- | --- | --- | --- | --- |
| 1 | Drive | Khan gets in, and so does somebody driving the same car | A chase past the crowds, the beach patrol and a long jump off the car park roof | Courier runs |
| 2 | Call Sheet | Khan explains, and stunt drivers need clearance | The label test on the film's effects drums, then the cone course at Safe Enough | |
| 3 | Fake Wrecks | Skeet knows where the cars are kept, if you can beat him | Bowling, following a stolen car, and a sprint down the strip to Nana's closing door | Car recovery |
| 4 | One Bolt | Invoice walks into the freight yard with a bolt in his hand | Sneaking past the mechanics, or signing the visitors' book and staying in the light | |
| 5 | Side B | Mrs. Gupta has evidence, and Vale's list is hidden in a record shop | A round on the boxing pads, then a shift behind the counter | Mango Records is for sale |
| 6 | Slow Boat | The ferry sails early | A tour of the bay with the wrong guests, the buoys, and the harbour lamps | Boat trips |
| 7 | Above the Weather | The footage that proves it is on a roof with one door | Flying through the rings, following Vale above the clouds, and a parachute | Ferro's planes |
| 8 | Second Unit | Vale turns the city against you | Posters, a class for the convoy drivers, Khan's first lesson and a night at the drive-in | |
| 9 | One More Take | The Port 510 Grand Prix, live on every screen | Tires, rain, a pit call and a podium | |
| 10 | Driver Wanted | Three weeks later | Your own garage, and a clapperboard that opens to a real contact form | The city |

Between scenes the city is yours. Courier runs, taxi fares, car recovery and boat trips pay cash, Safe Enough has three tests that open better jobs, and five businesses can be bought, stocked and run. There are a few things to find that no map shows. When the story is over, a scene can be shot again at the garage.

### Capturing a trailer

Finish the story once, or open `/explore?qa` and run `port510.story.replay(n)` in the console with the scene number minus one. Play in full screen at 1920 by 1080 with graphics on High, and turn off captions in the map if the cut has its own.

| Scene | Moment |
| --- | --- |
| 1 | The red coupe leaves the car park roof, with the strip and the rain below |
| 1 | Khan folds his umbrella and gets in |
| 2 | Seven number plates pour out of a drum, and the yellow one stops at Khan's shoe |
| 3 | The blue car slides under Nana's door as it comes down |
| 4 | Invoice alone in the floodlight, with the bolt above his head |
| 5 | The glove lands on Khan's paper face in slow motion |
| 6 | Crossing the bow of the ferry at full speed |
| 7 | Out of the top of the cloud into sunlight |
| 8 | Headlights come on along the back row of the drive-in |
| 9 | Wheel to wheel in the rain, then one slow pair of headlights rolls into the live shot |
| 10 | "Driver wanted. Experience optional." |

### Port 510 development

Use Node 24 and the pinned pnpm version. Run these commands from the repository root.

- The city is made from code when the game starts. `city/plan.ts` lays it out, `city/game.ts` runs it and `app/explore/_city` draws it. Its textures and baked light are drawn on the graphics card once the game is running (`bake.ts`), so they add nothing to the download.
- `pnpm city:build` packs the models in `city/art/glb`, the recordings and the sound scripts into `public/port510`, and writes the name of the model pack to `city/pack.ts`. Commit that file when it changes. `pnpm dev` and `pnpm build` run this first.
- Install the test browser with `pnpm exec playwright install chromium`. After `pnpm build`, `node tools/qa/local-release.mjs` checks the routes, script sizes, headers and a first visit on port 3521, and `pnpm exec playwright test --project=chromium --project=touch` runs the browser tests on port 3510. They turn the game's frames by hand, so a slow machine gives the same result. Set `PORT510_SQL_FIXTURE=memory` to include a local Guestlog.
- The story lives in `city/reels`, one file for each scene, with its words in `city/words` and its sets in `city/sets.ts`. `node --test tests/reels/*.test.mjs` plays every scene from start to end with the buttons a visitor has.
- Recorded sound lives in `city/audio`, with the place of every cut in `marks.json` and every source in `city/art/licences.txt`. Everything else is drawn by `app/explore/_sound`. After a change, `node tools/sound/hear.mjs <folder>` plays seven scenes with the real mixer, saves them as WAV files and prints loudness, peaks, clicks and tone.
- The contact form sends mail through [Resend](https://resend.com). Set `RESEND_API_KEY` and `CONTACT_TO`, and `CONTACT_FROM` once a sending domain is verified. Without them the form says so and offers the message to copy.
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
