import { describe, expect, it } from "vitest";
import { facebookReviewsUrl, FACEBOOK_PAGE } from "@/components/site/reviews-section";
import { buildSchema } from "@/lib/admin/schema";
import { RESOURCES } from "@/lib/admin/resources";
import { formatMonthYear } from "@/lib/format";

describe("facebookReviewsUrl", () => {
  it("falls back to the bar's page and adds /reviews", () => {
    expect(facebookReviewsUrl("")).toBe(`${FACEBOOK_PAGE}/reviews`);
  });
  it("cleans a saved page link", () => {
    expect(facebookReviewsUrl("https://www.facebook.com/malcihmel/?ref=x")).toBe("https://www.facebook.com/malcihmel/reviews");
    expect(facebookReviewsUrl("https://www.facebook.com/malcihmel/reviews")).toBe("https://www.facebook.com/malcihmel/reviews");
  });
});

describe("review form schema", () => {
  const schema = buildSchema(RESOURCES.reviews.fields);
  const base = { author: "Гост", source: "facebook", body: "Супер!", tags: "Live music, Craft beer", review_date: "2024-12-29", sort: "10", published: "on" };

  it("accepts a review and splits tags", () => {
    const r = schema.parse(base);
    expect(r.tags).toEqual(["Live music", "Craft beer"]);
    expect(r.review_date).toBe("2024-12-29");
    expect(r.published).toBe(true);
  });
  it("allows an empty date and rejects a broken one", () => {
    expect(schema.parse({ ...base, review_date: "" }).review_date).toBeNull();
    expect(schema.safeParse({ ...base, review_date: "29.12.2024" }).success).toBe(false);
  });
  it("requires the author and text", () => {
    expect(schema.safeParse({ ...base, author: "" }).success).toBe(false);
    expect(schema.safeParse({ ...base, body: " " }).success).toBe(false);
  });
});

it("formats the review month in Bulgarian", () => {
  expect(formatMonthYear("2024-12-29")).toMatch(/декември 2024/);
});
