import { cn } from "@/lib/utils";

/*
 * The Souty mark: a raised hand of five rounded strokes fanned from the palm,
 * read at once as fingers and as a sound wave. The tallest stroke, the middle
 * finger, is harissa; the others take the text colour (plum on the light page).
 *
 * Paths are the brand's master symbols, drawn inline so the logo needs no
 * file and so shows offline. The view box keeps one stroke width of air on
 * every side, as the brand guidelines ask.
 *
 * Under 48 px the mark loses its thumb (the handoff's "symbol-small"): four
 * thicker strokes that stay readable at 16 px.
 */
const MARKS = {
  full: {
    viewBox: "-10.7 2 123.7 94.2",
    fingers:
      "M76.481 22.34C79.776 22.686 82.167 25.638 81.821 28.934L76.594 78.66C76.248 81.956 73.296 84.346 70 84C66.704 83.654 64.314 80.701 64.66 77.406L69.886 27.68C70.233 24.384 73.185 21.993 76.481 22.34ZM28.932 26.432C32.221 26.028 35.214 28.367 35.618 31.656L41.224 77.314C41.628 80.603 39.289 83.596 36 84C32.711 84.404 29.717 82.065 29.314 78.776L23.708 33.119C23.304 29.83 25.643 26.836 28.932 26.432ZM96.348 39.179C99.577 39.924 101.59 43.146 100.844 46.375L93.196 79.503C92.451 82.732 89.229 84.745 86 84C82.771 83.255 80.758 80.033 81.503 76.804L89.152 43.675C89.897 40.447 93.119 38.434 96.348 39.179ZM3.294 58.11C5.756 55.892 9.55 56.091 11.768 58.554L25.15 73.417C27.367 75.879 27.169 79.673 24.706 81.89C22.244 84.108 18.45 83.909 16.232 81.446L2.85 66.583C0.633 64.121 0.831 60.327 3.294 58.11Z",
    middle:
      "M53 14C56.314 14 59 16.686 59 20L59 78C59 81.314 56.314 84 53 84C49.686 84 47 81.314 47 78L47 20C47 16.686 49.686 14 53 14Z",
  },
  small: {
    viewBox: "-3.9 2 121.3 94.5",
    fingers:
      "M75.312 24.447C79.698 24.986 82.816 28.977 82.278 33.363L76.915 77.035C76.377 81.42 72.385 84.538 68 84C63.615 83.462 60.496 79.47 61.035 75.085L66.397 31.413C66.935 27.027 70.927 23.909 75.312 24.447ZM15.175 28.417C19.561 27.879 23.552 30.997 24.091 35.383L28.965 75.085C29.504 79.47 26.385 83.462 22 84C17.615 84.538 13.623 81.42 13.085 77.035L8.21 37.333C7.671 32.947 10.79 28.956 15.175 28.417ZM99.161 43.248L100.131 43.49C103.882 44.425 106.165 48.224 105.23 51.975L98.456 79.143C97.521 82.894 93.721 85.177 89.97 84.242L89 84C85.249 83.065 82.966 79.266 83.901 75.514L90.675 48.346C91.61 44.595 95.41 42.312 99.161 43.248Z",
    middle:
      "M46 14C50.418 14 54 17.582 54 22L54 76C54 80.418 50.418 84 46 84C41.582 84 38 80.418 38 76L38 22C38 17.582 41.582 14 46 14Z",
  },
} as const;

/**
 * The mark alone. The app shows no text besides the signed words, so there
 * is no wordmark; `ariaLabel` names the mark for screen readers. Pass
 * `small` when it is drawn under 48 px high.
 */
export function LogoMark({ className, ariaLabel, small = false }: { className?: string; ariaLabel?: string; small?: boolean }) {
  const mark = small ? MARKS.small : MARKS.full;
  return (
    <svg
      viewBox={mark.viewBox}
      role={ariaLabel ? "img" : undefined}
      aria-label={ariaLabel}
      aria-hidden={ariaLabel ? undefined : true}
      className={cn("block w-auto shrink-0 text-foreground", className)}
    >
      <path d={mark.fingers} fill="currentColor" />
      <path d={mark.middle} fill="var(--harissa)" />
    </svg>
  );
}
