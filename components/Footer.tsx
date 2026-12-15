import LikeButton from "@/components/LikeButton";
import { siteConfig } from "@/lib/config";

const links = siteConfig.social;

export default function Footer() {
  return (
    <footer className="site-footer mt-auto py-4 px-4">
      <div className="relative flex justify-center items-center max-w-[70ch] mx-auto text-sm text-gray-600 dark:text-gray-400">
        <nav aria-label="Social media links">
          <ul className="flex gap-4 list-none m-0 p-0">
            {links.map((link) => (
              <li key={link.name} className="m-0">
                <a
                  href={link.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`${siteConfig.author.name} on ${link.name}`}
                >
                  {link.name}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <LikeButton slug="site" className="absolute right-0" />
      </div>
    </footer>
  );
}
