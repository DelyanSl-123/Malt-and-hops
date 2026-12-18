import type { Metadata } from "next";
import { getGallery } from "@/lib/data";
import { GalleryGrid } from "@/components/site/gallery-grid";

export const metadata: Metadata = {
  title: "Галерия",
  description: "Снимки и видео от бара: концерти, дегустации, бири и хората, които ги пият.",
  alternates: { canonical: "/gallery" },
};

export default async function GalleryPage() {
  const items = await getGallery();
  return (
    <div className="container-site pb-24 pt-12 md:pt-16">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow mb-3">Снимки и видео</p>
          <h1 className="display-xl">Галерия</h1>
        </div>
      </div>
      <div className="mt-8">
        <GalleryGrid items={items} />
      </div>
    </div>
  );
}
