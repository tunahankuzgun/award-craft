/*
 * split-reveal.js: headline lines that rise out of a mask as they enter view.
 *
 * Job in a design: the signature text entrance for hero and section headings.
 * Each line slides up inside an overflow-clipped mask, one after another.
 *
 * When NOT to use: body copy, long paragraphs, or text that must be read
 * aloud in order by a screen reader while it animates. Keep it to short
 * display headings. Do not use back or elastic eases on masked text.
 *
 * Adapt: change duration, stagger and ease to match the DESIGN.md motion
 * tokens (typical: 0.8 to 1.2s duration, 0.05 to 0.12s stagger).
 * Usage: <h1 data-reveal-lines>Headline text</h1>
 *
 * Clipped glyphs: each mask clips its line, so descenders, tall ascenders and
 * italic overhangs can be cut at tight line-height. The module pads every
 * mask by `pad` em top and bottom, then pulls the masks back with negative
 * margins: the first mask up by `pad`, each later mask up by `2 * pad`, and the
 * last mask down by `pad`. The text and the content after the heading do not
 * move, whether or not the margins collapse. In block flow, collapsed margins
 * make the heading's own box start `pad` higher and grow by `2 * pad`; add
 * `display: flow-root` to the heading if that box matters. The glyphs fit from
 * the first frame. The padding is in em of the heading's own font size: the
 * masks are direct children of the heading, so em resolves to its size. If
 * you add a wrapper with a different font-size, the padding shrinks or grows
 * with it.
 * Tune `pad` by eye per face (0.15 is a starting value). Check italics, heavy
 * display faces and lines with descenders at 390px.
 *
 * Each line starts below its own height plus the pad, so nothing peeks out of
 * the taller mask before its turn. `pad: 0` restores the unpadded mask and the
 * yPercent: 105 start.
 *
 * Do not fix clipping by turning the mask off after the reveal. The glyphs
 * stay cut while the line rises, then pop whole at the end. Pad the mask from
 * the first frame.
 *
 * Italic overhangs at the line ends need the same pair on the inline axis
 * (paddingInline and marginInline). More line-height also works, if the
 * design allows it.
 *
 * Accessibility and reduced motion: the element keeps its text and is visible
 * without JS. SplitText uses aria="auto", so the parent gets the full label
 * and the split pieces are hidden from assistive tech. In reduced-motion mode
 * the module does nothing to the text: no split, no opacity change, no tween.
 * The content stays visible exactly as authored.
 * The module rebuilds when the visitor changes the motion setting.
 *
 * Dependencies: gsap (ScrollTrigger, SplitText), ./motion-preference.js
 * Install: npm i gsap
 */
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import { isReducedMotion, onMotionPreferenceChange } from "./motion-preference.js";

gsap.registerPlugin(ScrollTrigger, SplitText);

const REDUCE = "(prefers-reduced-motion: reduce)";
const FULL = "(prefers-reduced-motion: no-preference)";

/**
 * Returns a cleanup function that reverts splits and kills triggers.
 */
export function initLineReveals(
  selector = "[data-reveal-lines]",
  { duration = 1, stagger = 0.08, ease = "expo.out", start = "top 85%", pad = 0.15 } = {}
) {
  const targets = [...document.querySelectorAll(selector)];
  if (targets.length === 0) return () => {};

  let mm = null;
  let disposed = false;
  let fontsReady = false;

  // Shared setup for both matchMedia contexts. Returns the cleanup that gsap
  // runs on revert. isReducedMotion() is the source of truth because it knows
  // about the visitor's override, which the media queries cannot see.
  const setup = () => {
    // Reduced motion: do nothing. The text is not split, styled or tweened, so it
    // stays exactly as authored and visible.
    if (isReducedMotion()) return undefined;

    const splits = [];

    targets.forEach((el) => {
      const split = SplitText.create(el, {
        type: "lines",
        mask: "lines",
        linesClass: "line",
        aria: "auto",
        autoSplit: true, // re-splits on width change; animation is re-synced below
        onSplit(self) {
          // Pad each mask through the instance (autoSplit creates new masks on
          // every re-split, so this runs each time). The margins cancel the pad:
          // the first mask pulls up by pad, each later one by 2 * pad (its own
          // pad plus the one above it), and the last pulls down by pad. Every gap
          // nets to zero, so the margins may collapse or not.
          const padPx = pad * parseFloat(getComputedStyle(el).fontSize);
          if (pad > 0) {
            const last = self.masks.length - 1;
            self.masks.forEach((m, i) => {
              m.style.paddingBlock = `${pad}em`;
              m.style.marginTop = `-${i === 0 ? pad : 2 * pad}em`;
              m.style.marginBottom = i === last ? `-${pad}em` : "0";
            });
          }
          // Start below the line's own height plus the pad, in one unit (px),
          // so no part of the line shows inside the padded mask early.
          const from =
            pad > 0
              ? { y: (i, line) => line.offsetHeight + padPx + 2 }
              : { yPercent: 105 };
          // Returning the tween lets autoSplit revert and rebuild it.
          return gsap.from(self.lines, {
            ...from,
            duration,
            stagger,
            ease,
            scrollTrigger: { trigger: el, start, once: true },
          });
        },
      });
      splits.push(split);
    });

    return () => {
      splits.forEach((s) => s.revert());
    };
  };

  const build = () => {
    mm = gsap.matchMedia();
    // One context per system setting. gsap flips between them when the OS
    // setting changes. Both run setup(), which checks the visitor override.
    mm.add({ reduce: REDUCE }, setup);
    mm.add({ full: FULL }, setup);
  };

  // Font metrics change line breaks, so wait for the faces before splitting.
  document.fonts.ready.then(() => {
    fontsReady = true;
    if (!disposed) build();
  });

  // Visitor changed the setting: tear down and rebuild with the new state.
  const unsubscribe = onMotionPreferenceChange(() => {
    if (disposed || !fontsReady) return; // the first build waits for fonts
    mm?.revert();
    build();
  });

  return () => {
    disposed = true;
    unsubscribe();
    mm?.revert();
  };
}
