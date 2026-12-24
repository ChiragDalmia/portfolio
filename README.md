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

Open `/explore` to play Port 510, a small open beach city. `/explore#directory` lists every project, reads without JavaScript, and has links to the three standalone experiences. The game asks for a name first, then the city is yours. Move with WASD or the arrow keys and hold Shift to go faster. E gets into vehicles, goes through doors and picks things up, and hits when there is nothing to use. Space jumps on foot and gets out of any vehicle, moving or not. While driving, hold E to drift, to hop a boat or to climb in a plane. R puts you back on your feet and M opens the map, which also holds the settings. Touch and gamepads work too, and nothing steers, boards or brakes for you. The game saves in this browser.

### The story of Port 510

You step onto Sundial Beach with $0 and a borrowed bike. Duke Palomar owns nearly everything you can see and wants Pelican Pier next. You work your way up from courier runs to a street of your own businesses, then outbid and outdrive him for the pier.

No mission needs a theft or a punch, and nobody in the city can take your money. What you lose, you spend.

| # | Mission | Reason | Main action | Pay | Unlocks |
| --- | --- | --- | --- | --- | --- |
| 1 | First drop | Moxie needs a parcel fetched from Cap Ferro, and the rival courier Skeet Vega wants to get his in first | Borrow the bike, collect the parcel at the marina and race Skeet back to the end of the pier | $60, and $40 more for beating him | Courier runs |
| 2 | Own two wheels | Moxie needs her bike back | Earn the price of a first vehicle and buy it from Nana Bolt | $100 | Taxi fares |
| 3 | The gold car | Duke stopped paying Nana for the gold car, so the papers are hers | Serve the papers at Casa Palomar and bring the car down Sugar Hill while his drivers block the road | $500 | Car recovery |
| 4 | Side B | Mango Records is closing because Duke doubled the rent | Buy the shop, stock it, set a price, hire someone and take $150 at the till | $250 | Four more businesses for sale |
| 5 | Paper round | Duke's face is on every billboard, so nobody knows you exist | Put your own poster on five boards, with 110 seconds from the first one | $600 | Boat trips, and a quarter more customers everywhere |
| 6 | Main Street | The pier committee only listens to established traders | Own three businesses | $500 | An invitation to bid |
| 7 | Small print | Duke moved the pier auction to his yacht so nobody would hear of it | Sail out, copy the notice and bring it home past his jet boats | $900 | Ferro's planes |
| 8 | Night drop | Bids close on the roof of Crown Tower, and Duke has shut the lift | Jump from Ferro's plane, open the parachute and land on the roof | $1,200 | Your bid |
| 9 | One lap | Two bids are left, and Duke wants to settle it on the road | Beat him over one lap of the city, ending on the pier | $2,000 | The deed to the pier |
| 10 | Pelican Pier | The pier is for sale at the opening price | Pay $5,000 and sign | The pier's takings | The party, and the city is yours |

Side jobs pay between missions: courier runs from Moxie, taxi fares from any hotel, car recovery from Nana Bolt and boat trips from the marina. We Know Training, on the boardwalk, has three certificates that unlock better jobs: hazard labels for special loads, the cone course for executive fares, and course building for trained staff.

The businesses are Mango Records, Cup O' Sun, Taco Volcano, Rent-a-Raft and The Sunset 8. Buy one at its counter, then stock it, set the price, hire staff and collect the till. They only earn while you are playing.

### Port 510 development

Use Node 24 and the pinned pnpm version. Run these commands from the repository root.

- The city is made from code when the game starts. `city/plan.ts` lays it out, `city/game.ts` runs it and `app/explore/_city` draws it. Its textures and baked light are drawn on the graphics card once the game is running (`bake.ts`), so they add nothing to the download.
- `pnpm city:build` packs the models in `city/art/glb` and the sound scripts into `public/port510`, and writes the name of the model pack to `city/pack.ts`. Commit that file when it changes. `pnpm dev` and `pnpm build` run this first.
- Install the test browser with `pnpm exec playwright install chromium`. After `pnpm build`, `node tools/qa/local-release.mjs` checks the routes, script sizes, headers and a first visit on port 3521, and `pnpm exec playwright test --project=chromium --project=touch` runs the browser tests on port 3510. They turn the game's frames by hand, so a slow machine gives the same result. Set `PORT510_SQL_FIXTURE=memory` to include a local Guestlog.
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
