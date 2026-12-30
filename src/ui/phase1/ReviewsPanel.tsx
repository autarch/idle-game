import { NewTag } from "../shared/NewTag";
import { Stars } from "../shared/Stars";
import type { PanelProps } from "../types";

export function ReviewsPanel({ state }: PanelProps) {
  return (
    <section class="panel reviews-panel">
      <h2>
        <span>
          Reviews
          <NewTag state={state} since="firstReview" />
        </span>
      </h2>
      <div class="reviews scroll">
        {state.reviews.toReversed().map(({ id, stars, text, author, gameName }) => (
          <figure key={id} class={`review review-${stars}`}>
            <Stars count={stars} />
            <blockquote>{text}</blockquote>
            <figcaption>
              {author}, on {gameName}
            </figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}
