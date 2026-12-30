import { useEffect } from "preact/hooks";
import type { Ad } from "../../sim/state";
import { CommandButton } from "../shared/CommandButton";
import { useModal } from "../shared/useModal";
import type { AppProps } from "../types";

const CALLS: readonly string[] = ["PLAY NOW", "YES, MORE", "I WANT IT", "INSTALL IT AGAIN"];
const BRAGS: readonly string[] = [
  "Rated 5 stars by us",
  "0 people are looking at this right now",
  "As seen on this screen",
  "Free, like the wind, and about as useful",
];
const LOOKS = 4;

export function AdOverlay({ state, game, ad }: AppProps & { ad: Ad }) {
  const box = useModal();
  const secondsLeft = Math.ceil(ad.closableAt - state.time);

  useEffect(() => {
    // On the document, because a click next to the ad takes the focus out of it.
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        // The browser would close the dialog by itself, even while the sim still refuses.
        event.preventDefault();
        game.dispatch({ type: "dismissAd" });
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [game]);

  return (
    <dialog
      ref={box}
      class={`ad ad-look-${ad.id % LOOKS}`}
      aria-label={`Fake ad for ${ad.gameName}`}
      tabIndex={-1}
      onCancel={(event) => {
        // This is the back gesture on a phone.
        event.preventDefault();
        game.dispatch({ type: "dismissAd" });
      }}
      onClose={(event) => {
        // Browsers let a second back gesture through whatever the page says.
        const dialog = event.currentTarget;
        if (dialog.isConnected && !dialog.open) {
          dialog.showModal();
        }
      }}
    >
      <div class="ad-top">
        <span>Advertisement</span>
        <CommandButton
          state={state}
          game={game}
          command={{ type: "dismissAd" }}
          class="ad-close"
          label={secondsLeft > 0 ? `You can close this in ${secondsLeft}` : "Close the ad"}
        >
          {secondsLeft > 0 ? secondsLeft : "×"}
        </CommandButton>
      </div>
      <div class="ad-art">
        <p class="ad-name">{ad.gameName}</p>
        <p class="ad-brag">{BRAGS[ad.id % BRAGS.length]}</p>
      </div>
      <p class="ad-text">{ad.text}</p>
      <CommandButton state={state} game={game} command={{ type: "clickAd" }} class="ad-call">
        {CALLS[Math.floor(ad.id / LOOKS) % CALLS.length]}
      </CommandButton>
      <p class="ad-small-print">
        This is your own ad. Clicking it pays you a little cash and hype.
      </p>
    </dialog>
  );
}
