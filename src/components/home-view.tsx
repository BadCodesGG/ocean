import { OceanView } from "@/components/ocean-view";
import { ABOUT, FAQ, HOW_IT_WORKS } from "@/lib/home-content";
import { HOME_JSON_LD } from "@/lib/json-ld";
import { HOME_HEADING } from "@/lib/page-copy";
import { JsonLd, ROOT_URL } from "@/lib/seo-kit";
import { DEFAULT_STATION } from "@/lib/stations";

const LINK = "rounded-sm underline decoration-white/30 underline-offset-4 transition hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-white/70";

/**
 * The home page: the scene first, filling the screen but for one thin bar that leads down to the
 * About, How it works and FAQ copy, all server-rendered so crawlers and readers without JavaScript
 * get the same text. The page scrolls inside this box, since the body never does (the station pages
 * are the scene alone). The scene takes the wheel and touch for its camera, so the bar is the way
 * down by mouse or finger, and a link at the foot of the copy is the way back. The copy takes focus
 * when the bar is followed or the copy is clicked, so the keys scroll it; while the scene has focus
 * they fly the camera instead (camera.ts holdsPageScroll). Kept apart from page.tsx so tests can
 * render it.
 */
export function HomeView() {
  return (
    // No scrollbar: it would run down the side of the scene; the bar below the scene is the cue.
    <div className="h-full overflow-y-auto overscroll-none [scrollbar-width:none]">
      <JsonLd data={HOME_JSON_LD} />
      <div id="scene" className="h-[calc(100%-2.75rem)]">
        <OceanView station={DEFAULT_STATION} />
      </div>
      <a
        href="#about"
        className="flex h-11 items-center justify-center gap-2 border-t border-white/10 text-[13px] text-white/65 transition hover:bg-white/5 hover:text-white focus-visible:outline focus-visible:-outline-offset-2 focus-visible:outline-2 focus-visible:outline-white/70"
      >
        About Ocean, how it works and FAQ <span aria-hidden="true">↓</span>
      </a>

      <section id="about" aria-labelledby="home-title" tabIndex={-1} className="border-t border-white/10 outline-none">
        <div className="mx-auto max-w-3xl space-y-12 px-6 py-14 text-[15px] leading-relaxed text-white/70">
          <div className="space-y-3">
            <h1 id="home-title" className="text-2xl font-semibold tracking-tight text-white/95 sm:text-3xl">{HOME_HEADING.title}</h1>
            <p>{HOME_HEADING.intro}</p>
          </div>

          <section aria-labelledby="about-heading" className="space-y-3">
            <h2 id="about-heading" className="text-[11px] uppercase tracking-[0.14em] text-white/55">
              About Ocean
            </h2>
            {ABOUT.map((p) => (
              <p key={p.slice(0, 32)}>{p}</p>
            ))}
          </section>

          <section aria-labelledby="how-it-works" className="space-y-4">
            <h2 id="how-it-works" className="text-[11px] uppercase tracking-[0.14em] text-white/55">
              How it works
            </h2>
            <ol className="grid gap-3 sm:grid-cols-2">
              {HOW_IT_WORKS.map((step, i) => (
                <li key={step.title} className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                  <h3 className="mb-1 font-medium text-white/90">
                    <span className="mr-1 font-mono text-white/45">{i + 1}.</span> {step.title}
                  </h3>
                  <p>{step.body}</p>
                </li>
              ))}
            </ol>
          </section>

          <section aria-labelledby="faq" className="space-y-4">
            <h2 id="faq" className="text-[11px] uppercase tracking-[0.14em] text-white/55">
              Frequently asked questions
            </h2>
            <dl className="space-y-5">
              {FAQ.map((item) => (
                <div key={item.question} className="space-y-1">
                  <dt className="font-medium text-white/90">{item.question}</dt>
                  <dd>{item.answer}</dd>
                </div>
              ))}
            </dl>
          </section>
        </div>

        <footer className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 border-t border-white/10 py-6 text-xs text-white/55">
          <a href="#scene" className={`inline-flex min-h-6 items-center px-1 touch:min-h-11 ${LINK}`}>
            Back to the scene <span aria-hidden="true">↑</span>
          </a>
          <a href={ROOT_URL} className={`inline-flex min-h-6 items-center px-1 touch:min-h-11 ${LINK}`}>
            Part of badcodes.dev
          </a>
        </footer>
      </section>
    </div>
  );
}
