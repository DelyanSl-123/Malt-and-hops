import { Play } from "lucide-react";
import { getInstagramPosts, getSettings } from "@/lib/data";
import { InstagramIcon } from "./icons";
import { withBasePath } from "@/lib/base-path";

export async function InstagramFeed() {
  const [posts, s] = await Promise.all([getInstagramPosts(6), getSettings()]);
  if (!posts.length) return null;
  return (
    <section aria-labelledby="ig-title" className="home-band container-site py-16 md:py-24">
      <h2 id="ig-title" className="flex items-center gap-3">
        <InstagramIcon className="size-7 text-accent md:size-8" />
        <a
          href={`https://www.instagram.com/${s.instagram}/`}
          target="_blank"
          rel="noopener noreferrer"
          className="font-display text-2xl font-black uppercase hover:text-accent-text md:text-4xl"
        >
          @{s.instagram}
        </a>
      </h2>
      <ul className="mt-6 grid grid-cols-3 gap-2 md:grid-cols-6 md:gap-3">
        {posts.map((p) => (
          <li key={p.id}>
            <a
              href={p.permalink}
              target="_blank"
              rel="noopener noreferrer"
              className="group relative block aspect-square overflow-hidden rounded-xl bg-surface"
              aria-label={p.caption ? `Instagram: ${p.caption.slice(0, 80)}` : "Публикация в Instagram"}
            >
              {/* Instagram CDN URLs expire, so they are not passed through the image optimizer. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={withBasePath(p.image)}
                alt=""
                loading="lazy"
                className="size-full object-cover transition duration-500 group-hover:scale-110"
              />
              {p.isVideo && <Play className="absolute right-2 top-2 size-5 fill-white text-white" aria-hidden />}
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
