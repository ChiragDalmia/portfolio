import Image from "next/image";
import Link from "next/link";
import type { Viewport } from "next";
import ExploreLink from "@/components/ExploreLink";
import ThemeToggle from "@/components/ThemeToggle";
import { pageMetadata } from "@/lib/seo";
import { siteConfig } from "@/lib/config";
import { rows } from "../../city/guide";
import { cars,first,mason } from "../../city/pack";
import { address } from "../../city/transport";
import Launch from "./_city/Launch";
import tour from "./art/streetcar.webp";
import race from "./art/grand-prix.webp";
import pit from "./art/pit-wall.webp";
import tall from "./art/poster-tall.avif";
import wide from "./art/poster-wide.avif";
import "./guide.css";

const {author}=siteConfig;
const link=(name:string)=>siteConfig.social.find(s=>s.name===name)?.url;
export const metadata=pageMetadata({
  title:"Port 510, a beach city you can play | "+author.name,
  description:"An open beach city by "+author.name+": drive, sail, fly and take odd jobs, with a real project in every beach hut.",
  path:"/explore",
  image:{url:"/explore/opengraph-image.jpg",width:1200,height:630,alt:"A man in a denim jacket stands on a wide beach at golden hour. Cars wait on the sand in front of him, with a big wheel on the pier behind and hotel towers on the right."},
});
export const viewport:Viewport={viewportFit:"cover",themeColor:"#9db9c9"};

const more=[
  {href:"/explore/tour",title:"Portfolio Tour",text:"Play four chapters",image:tour},
  {href:"/explore/grand-prix",title:"Grand Prix",text:"Race in 3D",image:race},
  {href:"/explore/pit-wall",title:"Pit Wall",text:"Call the strategy",image:pit},
];
// The parcels are named in the page itself, so they travel beside the scripts instead of after them. Whoever only came to read is sent none.
const early="if(/^(#place\\/|#?$)/.test(location.hash))for(const h of "+JSON.stringify([mason,cars.first,...Object.values(first)].map(address))+")document.head.append(Object.assign(document.createElement('link'),{rel:'preload',as:'fetch',crossOrigin:'anonymous',href:h}))";
const works=rows.flatMap(r=>r.huts);
const slug=(name:string)=>name.toLowerCase().replaceAll(" ","-");

export default function Explore(){
  return <><script dangerouslySetInnerHTML={{__html:early}}/><Launch works={works}
    poster={<>
      <picture>
        <source media="(max-aspect-ratio: 4/5)" srcSet={tall.src}/>
        <img src={wide.src} alt="" width={wide.width} height={wide.height} fetchPriority="high"/>
      </picture>
    </>}
    bar={<><ExploreLink href="/" className="back">Portfolio</ExploreLink><ThemeToggle/></>}>
    <div className="p-top" data-github={link("github")} data-linkedin={link("linkedin")}>
      <h1 id="directory" tabIndex={-1}>A project in every hut</h1>
    </div>
    <div className="p-shore">
      <p className="p-intro">I’m a {author.role.toLowerCase()} in {author.location}, and Port 510 is a beach city I made to play in. Every hut on its boardwalk holds something I built or somewhere I worked. Here they all are, to read in your own time.</p>
      <noscript><p className="p-intro">The game needs JavaScript. Everything on this page works without it.</p></noscript>
      <nav className="p-index" aria-label="Projects">
        {rows.map(row=><div key={row.name}><p id={slug(row.name)+"-list"}>{row.name}</p><ul aria-labelledby={slug(row.name)+"-list"}>{row.huts.map(h=><li key={h.id}><a href={"#"+h.id}>{h.title}</a></li>)}</ul></div>)}
      </nav>
      <div className="p-huts">
        {rows.map(row=><section key={row.name} aria-labelledby={slug(row.name)}>
          <h2 id={slug(row.name)}>{row.name}</h2>
          {row.huts.map(h=>{const i=works.findIndex(w=>w.id===h.id);return <article key={h.id} id={h.id} tabIndex={-1} aria-labelledby={h.id+"-name"}>
            <div className="p-hut" style={{backgroundPosition:`${i%4/3*100}% ${Math.floor(i/4)/3*100}%`}}/>
            <div>
              <h3 id={h.id+"-name"}>{h.title}</h3>
              <p>{h.text}</p>
              {h.points&&<ul>{h.points.map(p=><li key={p}>{p}</li>)}</ul>}
              {(h.facts.length>0||h.stack)&&<dl>{[...h.facts,...h.stack?[["Stack",h.stack.join(", ")]]:[]].map(([key,value])=><div key={key}><dt>{key}</dt><dd>{value}</dd></div>)}</dl>}
              <p className="p-links">{h.links.map(({text,href})=>href.startsWith("/")?
                <Link key={href} href={href} prefetch={false}>{text}<span className="sr-only"> on {h.title}</span></Link>:
                <a key={href} href={href}>{text}<span className="sr-only"> for {h.title}</span></a>)}</p>
            </div>
          </article>})}
        </section>)}
        <section aria-labelledby="more">
          <h2 id="more">More to play</h2>
          <ul className="p-more">{more.map(m=><li key={m.href}><ExploreLink href={m.href}>
            <Image src={m.image} alt="" sizes="(max-width: 700px) 92vw, 300px"/><strong>{m.title}</strong><span>{m.text}</span>
          </ExploreLink></li>)}</ul>
        </section>
        <footer><Link href="/" prefetch={false}>Portfolio</Link><Link href="/projects" prefetch={false}>All projects</Link><Link href="/guestlog" prefetch={false}>Guestlog</Link></footer>
      </div>
    </div>
  </Launch></>;
}
