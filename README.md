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

- `/explore/tour` follows FleetView, Quicture and HackCanada with native scrolling and chapter links.
- `/explore/grand-prix` loads Three.js on the first drive. Use the arrow keys or WASD, Space for boost and P to pause. Touch controls support simultaneous steering and throttle. The race needs WebGL 2.
- `/explore/pit-wall` uses Canvas and SVG. Pick a tire and pace, check the forecast and run the lap. Keyboard users can Tab between control groups and use the arrow keys to change a selection.

Both games save progress on the device. Grand Prix records completed sessions and Pit Wall records completed laps. With storage disabled the games work until you leave. The site, tour and Pit Wall work without WebGL.

## Scripts

- `pnpm dev` — start the dev server
- `pnpm build` — production build
- `pnpm start` — run the production build
- `pnpm lint` — lint with ESLint
- `pnpm typecheck` — generate route types and check TypeScript
- `pnpm test` — run the Node tests for portfolio data, redirects, racing and strategy
