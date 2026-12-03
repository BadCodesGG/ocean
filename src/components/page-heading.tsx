import type { PageHeading as Heading } from "@/lib/site";

/**
 * The page's one heading and a short intro, in the server-rendered HTML for crawlers and screen
 * readers, visually hidden so the scene stays the whole picture. It sits outside the overlay's
 * `<main>`, so the smoke test's reads of the on-screen label never see it.
 */
export function PageHeading({ heading }: { heading: Heading }) {
  return (
    <header className="sr-only">
      <h1>{heading.title}</h1>
      <p>{heading.intro}</p>
    </header>
  );
}
