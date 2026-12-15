import "./globals.css";
import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { Analytics } from "@vercel/analytics/react";

import Footer from "@/components/Footer";
import SiteFrame from "@/components/SiteFrame";
import { siteConfig } from "@/lib/config";

const inter = Inter({ subsets: ["latin"] });

// The canonical URL is set per page (see app/page.tsx); putting it here
// would mark every page as a duplicate of the homepage.
export const metadata: Metadata = {
  metadataBase: new URL(siteConfig.site.url),
  title: {
    default: siteConfig.seo.title,
    template: siteConfig.seo.titleTemplate,
  },
  description: siteConfig.seo.description,
  // og:image comes from the app/opengraph-image.jpg file convention.
  openGraph: {
    siteName: siteConfig.seo.ogSiteName,
    url: siteConfig.site.url,
    type: "website",
    title: siteConfig.seo.title,
    description: siteConfig.seo.description,
  },
  twitter: {
    card: "summary_large_image",
    site: siteConfig.seo.twitterHandle,
    creator: siteConfig.seo.twitterHandle,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${inter.className} scrollbar-gutter-stable antialiased tracking-tight`}
    >
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem('theme');if(t==='light'){document.documentElement.classList.remove('dark')}else{document.documentElement.classList.add('dark')}}catch(e){document.documentElement.classList.add('dark')}})()`,
          }}
        />
      </head>
      <body className="min-h-screen flex flex-col">
        <SiteFrame nav={siteConfig.nav} footer={<Footer />}>
          {children}
        </SiteFrame>
        {process.env.VERCEL && <Analytics />}
      </body>
    </html>
  );
}
