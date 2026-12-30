import {
  REVIEW_CROWD,
  REVIEW_MIN_PLAYERS,
  REVIEWS_KEPT,
  REVIEWS_PER_SECOND,
} from "../content/reviews";
import { totalPlayers } from "../rates";
import { type Reviewed, writeReview } from "../reviews";
import { happened, nextRandom, pickText } from "../rng";
import { type GameState, takeId } from "../state";
import type { System } from "./types";

// The words are written in ../reviews.ts. This is here because tests and tools look for it here.
export { reviewTopics } from "../reviews";

// Bigger games get more reviews.
function pickGame(state: GameState): Reviewed | undefined {
  let at = nextRandom(state) * totalPlayers(state);
  const game = state.games.find(({ players }) => {
    at -= players;
    return at < 0;
  });
  const { recent, rating } = state.portfolio;
  if (game !== undefined || recent.length === 0) {
    return game;
  }
  // The factory's games are all one number to the rules. Which of them has its name on the review
  // is only for show, so it comes from the stream for words.
  const { name, theme, time } = pickText(state, recent);
  return { name, theme, rating, freshness: 1, shippedAt: time };
}

export const reviewsSystem: System = {
  id: "reviews",
  needs: "player",
  run: (state, { dt, derived }) => {
    // Nobody stops playing to write one any more.
    if (state.phase > 2) {
      return;
    }
    const players = totalPlayers(state);
    const rate = REVIEWS_PER_SECOND * Math.min(1, players / REVIEW_CROWD);
    if (players < REVIEW_MIN_PLAYERS || !happened(state, rate, dt)) {
      return;
    }
    const game = pickGame(state);
    if (game === undefined) {
      return;
    }
    // People are not all alike, so the stars are up to one away from the rating.
    const stars = Math.min(5, Math.max(1, Math.round(game.rating + nextRandom(state) * 2 - 1)));
    const { author, text } = writeReview(state, game, stars, derived);
    state.reviews.push({
      id: takeId(state),
      time: state.time,
      gameName: game.name,
      author,
      stars,
      text,
    });
    if (state.reviews.length > REVIEWS_KEPT) {
      state.reviews.shift();
    }
    state.stats.reviews += 1;
    state.stats.oneStarReviews += stars === 1 ? 1 : 0;
    state.stats.fiveStarReviews += stars === 5 ? 1 : 0;
  },
};
