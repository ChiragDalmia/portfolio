import Image from "next/image";
import ExploreLink from "@/components/ExploreLink";
import ThemeToggle from "@/components/ThemeToggle";
import { pageMetadata } from "@/lib/seo";
import streetcar from "./art/streetcar.webp";
import race from "./art/grand-prix.webp";
import pit from "./art/pit-wall.webp";

export const metadata = pageMetadata({
  title: "Explore | Chirag Dalmia",
  description: "Take an illustrated tour through three of my projects, race in Grand Prix or call the strategy in Pit Wall.",
  path: "/explore",
});

const choices = [
  { slug: "tour", title: "Portfolio tour", image: streetcar, text: "Three stories behind my work." },
  { slug: "grand-prix", title: "Grand Prix", image: race, text: "Take the wheel in a 3D championship." },
  { slug: "pit-wall", title: "Pit Wall", image: pit, text: "Read the rain and call the pit stops." },
];

export default function Explore() {
  return (
    <main className="lobby">
      <header>
        <ExploreLink href="/" className="back">Portfolio</ExploreLink>
        <ThemeToggle />
      </header>
      <h1>Explore</h1>
      <nav aria-label="Experiences" className="panels">
        {choices.map(({ slug, title, text, image }) => (
          <ExploreLink key={slug} id={slug} href={`/explore/${slug}`}>
            <Image src={image} alt="" fill sizes="(max-width: 750px) 105vw, (orientation: portrait) 115vh, 75vw" loading="eager" />
            <div className="caption">
              <h2>{title}</h2>
              <p>{text}</p>
            </div>
          </ExploreLink>
        ))}
      </nav>
    </main>
  );
}
