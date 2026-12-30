import { GEM_ITEMS, GEM_PACK_GEMS } from "../../sim/content/platformDarkPatterns";
import { gemPackPrice } from "../../sim/platform";
import { hasFlag } from "../../sim/state";
import { formatMoney } from "../format";
import { CommandButton } from "../shared/CommandButton";
import { Flavor } from "../shared/Flavor";
import { NewTag } from "../shared/NewTag";
import type { PanelProps } from "../types";

// Nothing costs a round number of packs. There are always a few gems left over.
export function GemShopPanel({ state, game, derived }: PanelProps) {
  const price = gemPackPrice(state, derived);
  return (
    <section class="panel gem-shop">
      <h2>
        <span>
          Gem shop
          <NewTag state={state} since="gemShopOn" />
        </span>
        <span class="heading-note">best value!</span>
      </h2>
      <CommandButton state={state} game={game} command={{ type: "buyGems" }} class="gem-pack split">
        <span>
          <span class="gem" aria-hidden="true" /> {GEM_PACK_GEMS} gems
        </span>
        <small>
          <s>{formatMoney(state, price * 5)}</s> {formatMoney(state, price)}
        </small>
      </CommandButton>
      <ul class="gem-items">
        {GEM_ITEMS.map(({ id, name, description, flavor, gems }) => {
          const useless = id === "energyDrink" && !hasFlag(state, "energy");
          return (
            <li key={id}>
              <CommandButton
                state={state}
                game={game}
                command={{ type: "buyGemItem", id }}
                class="gem-item"
              >
                <b>{name}</b>
                <span class="gem-price">
                  <span class="gem" aria-hidden="true" /> {gems}
                  <span class="visually-hidden"> gems</span>
                </span>
                <small>
                  {useless ? "You do not have energy yet. It is coming." : description}
                  {!useless && <Flavor text={flavor} />}
                </small>
              </CommandButton>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
