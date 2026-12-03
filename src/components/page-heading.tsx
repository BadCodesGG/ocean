import type { HeadingCopy } from "@/lib/page-copy";

/**
 * The page's one heading and a short intro, in the server-rendered HTML for crawlers and screen
 * readers, visually hidden so the scene stays the whole picture. It sits outside the overlay's
 * `<main>`, so the smoke test's reads of the on-screen label never see it. A plain `<div>`, not
 * `<header>`, so it adds no banner landmark.
 */
export function PageHeading({ heading }: { heading: HeadingCopy }) {
  return (
    <div className="sr-only">
      <h1>{heading.title}</h1>
      <p>{heading.intro}</p>
    </div>
  );
}
