"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import ThemeToggle from "./ThemeToggle";

type Props = {
  nav: readonly { href: string; name: string }[];
  children: ReactNode;
  footer: ReactNode;
};

export default function SiteFrame({ nav, children, footer }: Props) {
  const path = usePathname();
  if (path === "/explore" || path.startsWith("/explore/")) return children;

  return (
    <>
      <div className="grow flex flex-col p-4">
        <header className="max-w-[70ch] mx-auto w-full relative flex items-center justify-between">
          <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-10 focus:bg-background focus:p-2">
            Skip to content
          </a>
          <nav aria-label="Main navigation">
            <ul className="flex gap-4 text-sm list-none m-0 p-0">
              {nav.map(({ href, name }) => (
                <li key={href} className="m-0">
                  <Link href={href} prefetch={false} aria-current={path === href ? "page" : undefined}>
                    {name}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <ThemeToggle />
        </header>
        <main id="main" tabIndex={-1} className="max-w-[70ch] mx-auto w-full space-y-6 grow pt-4 md:pt-8">
          {children}
        </main>
      </div>
      {footer}
    </>
  );
}
