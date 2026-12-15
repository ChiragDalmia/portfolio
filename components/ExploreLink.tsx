"use client";

import Link from "next/link";
import { useLayoutEffect, useRef, type ReactNode } from "react";

type Place = { id: string; top: number };
const places = new Map<string, Place>();

// Keep an in-memory fallback for visitors who block web storage.
function remember(path: string, spot: Place | null) {
  if (spot) places.set(path, spot);
  else places.delete(path);
  try {
    if (spot) sessionStorage.setItem("place:" + path, JSON.stringify(spot));
    else sessionStorage.removeItem("place:" + path);
  } catch {}
}

function findPlace(path: string): Place | undefined {
  try {
    const json = sessionStorage.getItem("place:" + path);
    if (json) return JSON.parse(json);
  } catch {}
  return places.get(path);
}

type Props = { href: string; id?: string; className?: string; children: ReactNode };

export default function ExploreLink({ href, id, className, children }: Props) {
  const link = useRef<HTMLAnchorElement>(null);

  useLayoutEffect(() => {
    if (!id) return;
    const path = location.pathname;
    const spot = findPlace(path);
    if (spot?.id !== id || !Number.isFinite(spot.top)) return;
    const frame = requestAnimationFrame(() => {
      remember(path, null);
      link.current?.focus({ preventScroll: true });
      window.scrollTo({ top: spot.top, behavior: "instant" });
    });
    return () => cancelAnimationFrame(frame);
  }, [id]);

  return (
    <Link
      ref={link}
      id={id}
      href={href}
      className={className}
      prefetch={false}
      replace={!id}
      onNavigate={() => {
        if (id) remember(location.pathname, { id, top: scrollY });
      }}
    >
      {children}
    </Link>
  );
}
