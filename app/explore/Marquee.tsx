"use client";

import Image from "next/image";
import { useState } from "react";
import ExploreLink from "@/components/ExploreLink";
import streetcar from "./art/streetcar.webp";
import race from "./art/grand-prix.webp";
import pit from "./art/pit-wall.webp";

const choices = [
  { slug: "tour", title: "Portfolio Tour", image: streetcar, text: "Play four chapters" },
  { slug: "grand-prix", title: "Grand Prix", image: race, text: "Race in 3D" },
  { slug: "pit-wall", title: "Pit Wall", image: pit, text: "Call the strategy" },
];

export default function Marquee({ compact = false, cinema=false }: { compact?: boolean;cinema?:boolean }) {
  const [active, setActive] = useState(0);
  const [loaded, setLoaded] = useState([0]);

  function preview(index: number) {
    if (!loaded.includes(index)) setLoaded([...loaded, index]);
    setActive(index);
  }

  return (
    <nav className="choices" aria-label="Experiences">
      {choices.map(({ slug, title, text, image }, i) => (
        <div key={slug} data-scene={slug} data-active={active === i}
          onFocus={() => preview(i)}
          onPointerEnter={event => { if (event.pointerType !== "touch") preview(i); }}>
          {!compact && loaded.includes(i) && (
            <Image className="vista" src={image} alt="" fill placeholder="blur"
              fetchPriority={i === 0 ? "high" : "auto"} loading="eager"
              sizes="(max-width: 700px) 95vh, 100vw" />
          )}
          <ExploreLink id={cinema?undefined:slug} href={`/explore/${slug}`}>
            <span className="still"><Image src={image} alt="" fill sizes={compact?"96px":"144px"} /></span>
            <span className="caption">
              <h2>{title}</h2>
              <span>{text}</span>
            </span>
            <span className="arrow" aria-hidden="true" />
          </ExploreLink>
        </div>
      ))}
    </nav>
  );
}
