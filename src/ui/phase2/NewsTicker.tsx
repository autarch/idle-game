import type { PanelProps } from "../types";

export function NewsTicker({ state }: PanelProps) {
  const latest = state.headlines.at(-1);
  return (
    <section class="news-ticker" aria-label="News">
      <b>News</b>
      {/* The key makes a new headline slide in instead of only changing the words. */}
      <p key={latest?.id ?? 0}>{latest?.text ?? "Nothing has happened yet. Stay with us."}</p>
    </section>
  );
}
