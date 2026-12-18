import ExploreLink from "@/components/ExploreLink";
import ThemeToggle from "@/components/ThemeToggle";
import { pageMetadata } from "@/lib/seo";
import { siteConfig } from "@/lib/config";
import { makeGuide } from "../../city/guide";
import Marquee from "./Marquee";
import Launcher from "./_city/Launch";
import smallWebp from "./art/port-800.webp";
import fallback from "./art/port-1440.webp";
import "./guide.css";

const {author}=siteConfig;
export const metadata = pageMetadata({
  title: "Port 510 · Explore | "+author.name,
  description: "Explore "+author.name+"’s frontend work across a playable Canadian waterfront. Catch the 510, drive the circuits, or go straight to a case study.",
  path: "/explore",
  image: {url:"/explore/opengraph-image.jpg",width:1200,height:630,alt:"Port 510 at golden hour, with a red streetcar, a suspension bridge and a harbour wheel."},
});

export default function Explore() {
  // A hosted production rollout is opt-in until the device and rollback gates
  // have been signed off. The guide and the three original links always work.
  const flags={
    enabled:process.env.PORT510_ENTRY==="on" || (process.env.PORT510_ENTRY!=="off" && process.env.VERCEL_ENV!=="production"),
    editor:process.env.NODE_ENV==="development" ? process.env.PORT510_LOCAL_EDIT==="1" :
      process.env.PORT510_HOSTED_EDIT==="1" && process.env.VERCEL_ENV==="production",
    native:process.env.PORT510_NATIVE!=="off",
    effects:process.env.PORT510_EFFECTS!=="off",
  };
  return (
    <Launcher guide={makeGuide()} flags={flags}>
      <picture className="p-poster">
        <source type="image/avif" media="(max-width: 600px)" srcSet="/harbour/port-800-f7a286c84ddca5352d2d.avif"/>
        <source type="image/avif" srcSet="/harbour/port-1440-951282346a859169aa20.avif"/>
        <source type="image/webp" media="(max-width: 600px)" srcSet={smallWebp.src}/>
        {/* Pre-sized offline, with a hard cap on bytes even at high DPR. */}

        <img src={fallback.src} alt="A red 510 streetcar rolls past the harbour at sunset." width="1440" height="810" fetchPriority="high"/>
      </picture>
      <header id="quayside">
        <ExploreLink href="/" className="back">Portfolio</ExploreLink>
        <div className="p-clock">
          <svg aria-hidden viewBox="0 0 28 24" width="26" height="24" fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="2">
            <path d="M7 16a7 7 0 1 1 14 0M2 16h24M6 20h16M10 23h8M14 3V1M3 6l2 2M25 6l-2 2M1 12h2M27 12h-2"/>
          </svg>5:10 PM
        </div>
        <ThemeToggle />
      </header>
      <div className="p-copy">
        <h1><span className="kicker">{author.name}’s</span><span className="p-name">Port <em>510</em></span></h1>
        <svg aria-hidden="true" viewBox="0 0 480 31" fill="currentColor">
          <path d="M2 17 106 9 65 9 234 4 189 1 480 4 320 8 421 9 142 17 0 30 53 20Z" />
        </svg>
        <p>I’m a {author.role.toLowerCase()} in {author.location}. Take the 510 through my projects, from a live streetcar map to a shared photo room.</p>
      </div>
      <Marquee compact/>
    </Launcher>
  );
}
