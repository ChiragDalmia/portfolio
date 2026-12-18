import Link from "next/link";
import { pageMetadata } from "@/lib/seo";
import { siteConfig } from "@/lib/config";
import Chapters from "./Chapters";
import "./tour.css";

export const metadata = pageMetadata({
  title: "Playable Portfolio Tour | Chirag Dalmia",
  description: "Track a Toronto streetcar, send a photo and ride through the northern lights. Then try my frontend, motion, analytics and SEO work at We Know Training.",
  path: "/explore/tour",
});

const stories = [
  {
    slug: "fleetview",
    lead: "I wanted to know how a fleet dashboard knows when a vehicle crosses a boundary. So I put Toronto’s streetcars on a map.",
    title: "A ping every ten seconds.",
    detail: "My FastAPI service sends each new position to the browser over a WebSocket. I remember which side of the boundary the streetcar was on, so a crossing triggers just one alert.",
  },
  {
    slug: "quicture",
    lead: "At 3 a.m. at GDSC Hacks, the first photo landed on another device. Every pixel was still there.",
    title: "A shared room for the originals.",
    detail: "My teammates built the peer-to-peer transfer. I built the room where friends could browse the photos together, pick the ones they wanted and download them at full quality.",
  },
  {
    slug: "hackcanada",
    lead: "For HackCanada, our student organising team needed a site that felt like a Canadian winter.",
    title: "Snowfall on a budget.",
    detail: "I built the aurora, sled and snowy hills. To keep the site quick, I swapped heavy graphics dependencies for small SVGs and let Astro load JavaScript only where we needed it.",
  },
] as const;

function Sketch({ slug }: { slug: typeof stories[number]["slug"] }) {
  return (
    <svg className="sketch" aria-hidden="true" viewBox="0 0 360 132" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      {slug === "fleetview" ? (
        <>
          <path opacity=".28" d="M20 34h318M15 85h325M51 10v104M118 10v104M223 10v102M300 9v102M20 114 189 8" />
          <path d="M188 8 170 50l28 30-8 40" strokeDasharray="4 7" />
          <path className="trace" pathLength="1" d="M24 90h64q10 0 18-8l35-36q8-8 21-8h90q8 0 14 6l45 46h34" />
          {[35, 96, 144, 191, 249, 294, 337].map((x, i) => (
            <circle key={x} cx={x} cy={[90, 89, 43, 38, 38, 73, 90][i]} r={i === 3 ? 8 : 4} fill="currentColor" />
          ))}
        </>
      ) : slug === "quicture" ? (
        <>
          <rect x="20" y="18" width="128" height="90" rx="6" />
          <path d="M10 111h148l-10 7H20zM30 30h108v67H30zM30 88l28-24 25 15 18-12 37 24" />
          <circle cx="95" cy="49" r="8" />
          <path className="trace" pathLength="1" d="M161 65q33-45 63 0t42-4m-13 3 14-4 1 14" />
          <rect x="281" y="9" width="59" height="112" rx="9" />
          <path d="M301 16h19m-15 97h10m-34-67h59m-59 35h59m-59-4 15-12 15 8 8-6 21 12" />
          <circle cx="317" cy="57" r="4" />
        </>
      ) : (
        <>
          <path opacity=".45" d="M6 92 58 36l34 36 56-58 82 68 33-26 85 52M127 37l14 4 8-10 8 17 11-15" />
          <path className="trace" pathLength="1" d="M4 120Q65 64 167 98t189-43" />
          <path d="M194 105q-10-39 41-39t60 28m-86 13V90m14 16V86m-23-2h40l-5-14m-18 37 29-1q18 0 18-11M68 88V53L50 79h36L68 53M309 87V37l-18 25h36l-18-25" />
          <path d="M273 21v20m-10-10h20M103 23v12m-6-6h12" />
        </>
      )}
    </svg>
  );
}

function Details({index}:{index:number}){
  const {slug,title,lead,detail}=stories[index];
  return <section id={"detail-"+slug} aria-labelledby={"detail-h-"+slug}>
    <span className="kicker">{siteConfig.caseStudies[slug].name} · Behind the scenes</span>
    <h2 id={"detail-h-"+slug}>{title}</h2>
    <p>{lead}</p>
    <Sketch slug={slug}/>
    <p>{detail}</p>
    {slug==="hackcanada"&&<p>The current HackCanada site has since been redesigned for later events.</p>}
    <Link href={"/projects/"+slug} prefetch={false}>Read the case study <i className="arrow"/></Link>
  </section>;
}

export default function Tour() {
  const { author,caseStudies } = siteConfig;
  const projects = [caseStudies.fleetview.name,caseStudies.quicture.name,"HackCanada"];
  return (
    <>
      <Chapters names={projects} employer={author.worksFor} role={author.role} details={stories.map(({slug},index)=><Details key={slug} index={index}/>)} />
      <noscript>
        <nav aria-label="Portfolio tour links">
          <Link prefetch={false} href="/projects/fleetview">FleetView</Link>
          <Link prefetch={false} href="/projects/quicture">Quicture</Link>
          <Link prefetch={false} href="/projects/hackcanada">HackCanada</Link>
          <a href={author.worksFor.url}>{author.worksFor.name}</a>
        </nav>
      </noscript>
    </>
  );
}
