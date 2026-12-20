import { ArrowUpRight, Quote, ThumbsUp } from "lucide-react";
import type { Review } from "@/lib/types";
import { formatMonthYear } from "@/lib/format";
import { SectionHeading } from "@/components/ui/section-heading";
import { Reveal } from "@/components/ui/reveal";
import { buttonClass } from "@/components/ui/button";
import { FacebookIcon } from "./icons";

/** The bar's Facebook page, used until a link is saved in the admin settings. */
export const FACEBOOK_PAGE = "https://www.facebook.com/malcihmel";

/** Link to the reviews tab of a Facebook page URL. */
export function facebookReviewsUrl(pageUrl: string): string {
  const base = (pageUrl || FACEBOOK_PAGE).replace(/[?#].*$/, "").replace(/\/+$/, "");
  return /\/reviews$/.test(base) ? base : `${base}/reviews`;
}

const SOURCE_LABEL: Record<Review["source"], string> = { facebook: "Facebook", google: "Google", other: "" };

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");
}

function ReviewCard({ review }: { review: Review }) {
  const source = SOURCE_LABEL[review.source];
  return (
    <figure className="relative flex h-full flex-col rounded-[var(--radius-card)] bg-surface p-6 ring-1 ring-line md:p-7">
      <Quote aria-hidden className="size-8 fill-current text-accent opacity-80" />
      <blockquote className="mt-4 flex-1 whitespace-pre-line text-lg leading-relaxed [overflow-wrap:anywhere]">{review.body}</blockquote>
      {review.tags.length > 0 && (
        <ul className="mt-4 flex flex-wrap gap-1.5" aria-label="Акценти">
          {review.tags.map((t) => (
            <li key={t} className="rounded-full bg-surface-2 px-3 py-1 text-xs font-bold">
              {t}
            </li>
          ))}
        </ul>
      )}
      <figcaption className="mt-6 flex items-center gap-3 border-t border-line pt-5">
        <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-full bg-accent font-display text-sm font-bold text-on-accent">
          {initials(review.author)}
        </span>
        <span className="min-w-0">
          <span className="block truncate font-bold">{review.author}</span>
          <span className="flex items-center gap-1.5 text-xs text-muted">
            <ThumbsUp aria-hidden className="size-3.5 text-accent-text" />
            Препоръчва
            {source && <> · {source}</>}
            {review.review_date && <> · {formatMonthYear(review.review_date)}</>}
          </span>
        </span>
      </figcaption>
    </figure>
  );
}

export function ReviewsSection({ reviews, facebookUrl, limit = 6 }: { reviews: Review[]; facebookUrl: string; limit?: number }) {
  if (!reviews.length) return null;
  const href = facebookReviewsUrl(facebookUrl);
  const allFacebook = reviews.every((r) => r.source === "facebook");
  return (
    <section className="home-band container-site py-16 md:py-24" aria-labelledby="reviews-title">
      <SectionHeading
        id="reviews-title"
        eyebrow="Отзиви"
        title="Какво казват гостите"
        action={
          <a href={href} target="_blank" rel="noopener noreferrer" className={buttonClass("outline")}>
            <FacebookIcon className="size-4" />
            Всички отзиви
            <ArrowUpRight aria-hidden className="size-4" />
            <span className="sr-only">(Facebook, отваря се в нов прозорец)</span>
          </a>
        }
      />
      {allFacebook && (
        <p className="mt-5 inline-flex items-center gap-2 rounded-full bg-surface px-4 py-2 text-sm font-bold ring-1 ring-line">
          <ThumbsUp aria-hidden className="size-4 text-accent-text" />
          100% препоръка във Facebook
        </p>
      )}
      <ul className="relative -mx-5 mt-10 flex snap-x snap-mandatory gap-4 overflow-x-auto overflow-y-hidden px-5 pb-2 md:mx-0 md:block md:columns-2 md:gap-5 md:overflow-visible md:px-0 lg:columns-3">
        {reviews.slice(0, limit).map((r, i) => (
          <li key={r.id} className="w-[85%] shrink-0 snap-start sm:w-[60%] md:mb-5 md:w-auto md:break-inside-avoid">
            <Reveal delay={(i % 3) * 0.06} className="h-full">
              <ReviewCard review={r} />
            </Reveal>
          </li>
        ))}
      </ul>
    </section>
  );
}
