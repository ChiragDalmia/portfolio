# Portfolio

This Next.js App Router site uses Tailwind CSS, NextAuth with GitHub, and Neon Postgres. The home page includes projects, likes and work experience. Visitors can sign the Guestlog and open Explore for a portfolio tour and two games.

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

Open `/explore` and choose **Enter Port 510** to walk the city, or **Explore in 2D** to travel by name. Open Phone for the map, invitations, settings and City Pass. The city stores progress and photos in this browser. Exit to the guide before changing devices. The guide and the three standalone experiences remain available separately.

### Port 510 development

Use Node 24 and the pinned pnpm version. Run these commands from the repository root.

- `pnpm city:build` validates the records in `city/source` and generates the public manifest and hashed packs. Both `pnpm dev` and `pnpm build` run this first.
- `pnpm city:edit` starts the local editor on loopback. Review the resulting JSON diff and rebuild. Keep hosted editing disabled by default.
- `node tools/city/types.mjs --check` checks the generated types. `node tools/qa/check-city.mjs` compiles twice and verifies pack hashes.
- For a local release build use `$env:PORT510_ENTRY="on"` in PowerShell, then run `pnpm build`. Entry defaults to closed in the production hosting environment. Set `PORT510_ENTRY=off` and rebuild for guide-only mode.
- Install the test browser with `pnpm exec playwright install chromium`. Run `node tools/qa/local-release.mjs` on port 3521 for the route, script size, header and movement checks with an isolated Guestlog. Use `pnpm exec playwright test --project=chromium --project=touch` for browser tests on port 3510. Keep these ports free. The CI smoke subset uses `PORT510_SQL_FIXTURE=memory` for sample wall posts. Leave it unset when testing the offline wall.
- See the [release and rollback instructions](PORT510-RELEASE.md) for build switches, retained assets and public verification.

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
- `pnpm test` — run the Node tests for portfolio data, redirects, city simulation, storage, editing, racing and strategy
