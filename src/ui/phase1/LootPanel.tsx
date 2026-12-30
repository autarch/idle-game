import { CRATE_GEM_PRICE, CRATES_MAX } from "../../sim/content/darkPatterns";
import { formatClock, formatNumber } from "../format";
import { CommandButton } from "../shared/CommandButton";
import { NewTag } from "../shared/NewTag";
import type { PanelProps } from "../types";

const SALE_SECONDS = 60;

export function LootPanel({ state, game }: PanelProps) {
  const { crates, junk, lastDrop } = state.loot;
  const shelf = Object.entries(junk);
  return (
    <section class="panel loot-panel">
      <h2>
        <span>
          Crates
          <NewTag state={state} since="firstCrate" />
        </span>
        <span class="heading-note">
          {crates} of {CRATES_MAX}
        </span>
      </h2>
      <div class="drop" role="status">
        {lastDrop === null ? (
          <p class="muted">
            {crates > 0 ? "It could be anything. It could be a spoon." : "One is on its way."}
          </p>
        ) : (
          // The key starts the reveal again for each drop, even two of the same thing.
          <div key={lastDrop.id} class={`drop-card drop-${lastDrop.rarity}`}>
            <small>{lastDrop.rarity}</small>
            <b>{lastDrop.name}</b>
            <span>{lastDrop.text}</span>
          </div>
        )}
      </div>
      <div class="loot-buttons">
        <CommandButton
          state={state}
          game={game}
          command={{ type: "openCrate" }}
          class="open-crate"
          hotkey="O"
        >
          Open a crate
          <small>{crates === 0 ? "none left" : `${crates} waiting`}</small>
        </CommandButton>
        <CommandButton state={state} game={game} command={{ type: "buyCrate" }} class="buy-crate">
          Buy a crate
          <small>{CRATE_GEM_PRICE} gems</small>
        </CommandButton>
      </div>
      {/* The sale never ends. The clock just starts again. */}
      <p class="sale">
        SALE! 0% off! Ends in {formatClock(SALE_SECONDS - (state.time % SALE_SECONDS))}
      </p>
      {shelf.length > 0 && (
        <details class="shelf" open>
          <summary>The junk shelf</summary>
          <ul>
            {shelf.map(([name, count]) => (
              <li key={name}>
                {name} {count > 1 && <b>x{formatNumber(state, count)}</b>}
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}
