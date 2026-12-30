import { CHARTERS } from "../../sim/content/charters";
import { LAYER_FIRST_GAME_AT, LAYER_PHASE3_AT } from "../../sim/content/stackShape";
import type { LayerView } from "../../sim/recursion";
import { formatShare, formatShort } from "../format";
import { decades } from "../phase2/decades";

// The small screen of a studio in the stack is drawn at this size in its own pixels, and then
// scaled. The studio one layer down is drawn inside it, in the place where the games would be.
export const TINY_WIDTH = 480;
export const TINY_HEIGHT = 320;
// How much smaller each layer is than the one around it.
export const TINY_SCALE = 0.7;
// Where the inner screen starts.
const INNER_X = 136;
const INNER_Y = 88;
// Every inner screen sits in the same place in its outer one, so there is one point that all of
// them close in on. Scaling around it puts any layer exactly where the first one was.
export const TINY_CENTER_X = INNER_X / (1 - TINY_SCALE);
export const TINY_CENTER_Y = INNER_Y / (1 - TINY_SCALE);

// The same numbers for the CSS, so that they are written down once.
export const TINY_VARS = {
  "--tiny-width": `${TINY_WIDTH}px`,
  "--tiny-height": `${TINY_HEIGHT}px`,
  "--tiny-scale": String(TINY_SCALE),
  "--inner-x": `${INNER_X}px`,
  "--inner-y": `${INNER_Y}px`,
};

// A studio in the stack grows up the way the player's own page did. Each look arrives when the
// studio is this far on the way to its wall, in the order the player got them.
const FORMAT_AT = 0.06;
const LOOKS: readonly [number, string][] = [
  [FORMAT_AT, "t-format"],
  [0.14, "t-color"],
  [0.2, "t-sheet"],
  [0.24, "t-boxes"],
  [0.3, "t-juice"],
  [0.45, "t-dark"],
];
// The share of the way from its phase 3 to its wall is how many of its games its bots have played.

// The first line of the log of every game of this game. The player has seen it before.
const FIRST_LOG = "You have a computer, a free evening, and an idea for an idle game.";

interface TinyProps {
  // The studios from the outermost one that is drawn, down to the deepest.
  views: readonly LayerView[];
  // Which of them this screen is.
  index: number;
  // From this index on a screen is too small to read, and is drawn as blocks.
  far: number;
  // The screen below the deepest one has been switched off, and is drawn dark.
  off: boolean;
  // The deepest studio began a moment ago, and its screen is still opening.
  young: boolean;
  // The deepest studio is at its wall, and the player has to say how it goes on.
  asks: boolean;
  // What the player's own research does to names, down here as well.
  words: (text: string) => string;
}

function TinyMain({ view, asks, words, show }: Pick<TinyProps, "words"> & TinyMainProps) {
  if (view.phase === 1) {
    return (
      <>
        {view.games > 0 && (
          <div class="tiny-panel">
            <div class="tiny-h">
              <b>{words("Your games")}</b>
              <span>{show(view.players)} playing</span>
            </div>
            <div class="tiny-row tiny-row-head">
              <span>Name</span>
              <span>Players</span>
            </div>
            {view.latest !== "" && view.games > 1 && (
              <div class="tiny-row">
                <span>{view.latest}</span>
                <span>new</span>
              </div>
            )}
            <div class="tiny-row">
              <span>{view.game}</span>
              <span>{show(view.players)}</span>
            </div>
          </div>
        )}
        <div class="tiny-panel">
          <div class="tiny-h">
            <b>{words("Log")}</b>
          </div>
          {view.games > 0 && <p>You ship {view.game}. It is out there now.</p>}
          <p class={view.games > 0 ? "tiny-muted" : ""}>{FIRST_LOG}</p>
        </div>
      </>
    );
  }
  const everyone = view.phase === 3;
  return (
    <>
      <div class="tiny-tabs">
        <span class="tiny-tab-on">{words("Portfolio")}</span>
        <span>{words("Machine")}</span>
        <span>{words("Numbers")}</span>
      </div>
      <div class={`tiny-panel tiny-attention ${everyone ? "tiny-all" : ""}`}>
        <div class="tiny-h">
          <b>{words("Human attention")}</b>
          <b class="tiny-share">{everyone ? "100%" : formatShare(view.attention)}</b>
        </div>
        <div class="tiny-decades">
          {decades(view.attention).map(({ label, fill }) => (
            <i key={label}>
              <i style={{ transform: `scaleX(${fill})` }} />
            </i>
          ))}
        </div>
        <p class="tiny-muted">
          {everyone
            ? "Complete. There is no more of it."
            : `${show(view.players)} of ${show(view.people)} people play.`}
        </p>
      </div>
      {everyone ? (
        <div class="tiny-panel">
          <div class="tiny-h">
            <b>{words("Synthetic players")}</b>
            {!view.atWall && (
              <span>
                {formatShare((view.progress - LAYER_PHASE3_AT) / (1 - LAYER_PHASE3_AT))} played
              </span>
            )}
          </div>
          {view.atWall ? (
            <>
              <p>They have played everything. Its Generator has a proposal.</p>
              <div class="tiny-project">
                <b>Studio simulator</b>
                <span>{asks ? "waiting for you" : "done"}</span>
              </div>
            </>
          ) : (
            <p class="tiny-muted">
              Everyone is playing. Nobody has money. Its Generator made more.
            </p>
          )}
        </div>
      ) : (
        <div class="tiny-panel">
          <div class="tiny-tiles">
            <span>
              Playing <b>{show(view.players)}</b>
            </span>
            <span>
              Games <b>{show(view.games)}</b>
            </span>
            {view.staff > 0 && (
              <span>
                Staff <b>{view.staff}</b>
              </span>
            )}
          </div>
          <p class="tiny-muted tiny-one-line">Just out: {view.latest || view.game}</p>
        </div>
      )}
    </>
  );
}

interface TinyMainProps {
  view: LayerView;
  // This is the one that waits for the player.
  asks: boolean;
  show: (value: number) => string;
}

// One small screen, and inside it all the ones below.
export function TinyStudio({ views, index, far, off, young, asks, words }: TinyProps) {
  const view = views[index];
  if (view === undefined) {
    return off ? <div class="tiny tiny-off" /> : null;
  }
  const looks = LOOKS.filter(([from]) => view.progress >= from).map(([, name]) => name);
  const show = (value: number) =>
    view.progress >= FORMAT_AT ? formatShort(value) : String(Math.floor(value));
  const inner =
    index + 1 < views.length || off ? (
      <div class="tiny-inner">
        <TinyStudio
          views={views}
          index={index + 1}
          far={far}
          off={off}
          young={young}
          asks={asks}
          words={words}
        />
      </div>
    ) : null;
  const waits = asks && index === views.length - 1;
  const opening = young && index === views.length - 1 ? "tiny-young" : "";
  // The button presses itself once in this many seconds.
  const style = { "--tap": `${(1 / view.clicksPerSecond).toFixed(3)}s` };
  if (index >= far) {
    return (
      <div
        class={`tiny tiny-far tiny-kind-${view.kind} ${opening} ${looks.join(" ")}`}
        style={style}
      >
        <div class="tiny-head" />
        <div class="tiny-left">
          <div class="tiny-write" />
        </div>
        {inner}
      </div>
    );
  }
  return (
    <div
      class={`tiny tiny-phase-${view.phase} tiny-kind-${view.kind} ${opening} ${looks.join(" ")} ${waits ? "tiny-asks" : ""}`}
      style={style}
    >
      <div class="tiny-head">
        <b>{words(view.studio)}</b>
        <span>time x{formatShort(view.speed)}</span>
      </div>
      <div class="tiny-res">
        <div class="tiny-cell tiny-code">
          <span>{words("Lines of code")}</span>
          <b>{show(view.code)}</b>
        </div>
        {view.progress >= LAYER_FIRST_GAME_AT && (
          <div class={`tiny-cell tiny-cash ${view.cashDead ? "tiny-dead" : ""}`}>
            <span>{words("Cash")}</span>
            <b>${show(view.cash)}</b>
          </div>
        )}
        {view.phase > 1 && (
          <div class="tiny-cell">
            <span>{words("Games")}</span>
            <b>{show(view.games)}</b>
          </div>
        )}
      </div>
      <div class="tiny-left">
        <div class="tiny-write">
          <b>{words("Write code")}</b>
          <small>+1 line</small>
          <i class="tiny-cursor" />
        </div>
        {view.phase === 1 && <div class="tiny-ship">{words("Ship game")}</div>}
        {view.staff > 0 && (
          <div class="tiny-stat">
            <span>{words("Staff")}</span>
            <b>{view.staff}</b>
          </div>
        )}
        {view.charter !== "" && (
          <div class="tiny-stat">
            <span>Charter</span>
            <b>{CHARTERS[view.charter].name}</b>
          </div>
        )}
        {view.hasGenerator && (
          <div class="tiny-stat tiny-gen">
            <i class="tiny-eye" />
            <span>{words("Generator")}</span>
          </div>
        )}
      </div>
      {inner ?? (
        <div class="tiny-main">
          <TinyMain view={view} asks={waits} words={words} show={show} />
        </div>
      )}
    </div>
  );
}
