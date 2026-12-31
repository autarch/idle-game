# Idle Game Maker: The Idle Game

A browser idle game about a studio that makes idle games. `PLAN.md` is the design. Read it first.

## Rules

- This folder is its own git repo (`autarch/idle-game` on GitHub). It sits inside another repo, so
  run git only from this folder and never from a folder above it.
- Commit or push only when the user asks. A push to `master` goes live: Render builds the site from
  `render.yaml` and serves it at idle-game.urth.org.
- Sim agents edit only `src/sim/`, `tools/`, and `tests/`. UI agents edit only `src/ui/` and
  `src/main.tsx`. They run at the same time. If you need a change on the other side, say so in
  your report.
- Use simple language in all text, for the player and in docs.
- Never use em dashes, in code, comments, docs, or game text. A test checks this.
- Comments explain why, not what, and wrap at 100 columns.
- The only runtime dependency is Preact.

## Commands

| Command | What it does |
| --- | --- |
| `just dev` | Dev server. Stop it when you are done |
| `just test [path]` | Vitest, one run |
| `just typecheck` | tsc, with a second pass over the sim that has no DOM |
| `just lint` | Biome and tsc, through precious |
| `just tidy` | Fix formatting and import order. Run this before `just lint` |
| `just build` | Static site in `dist/` |
| `just autoplay --policy casual --hours 2 --seed 1` | Bot run that prints milestone times |
| `just autoplay --experiments` | Compares greed, crunch, and dark patterns over 6 seeds |
| `just autoplay --ending ship` | Plays to the final choice, ships the game, and plays it again |
| `just autoplay --ending ship --keep each` | Plays run 2 once for each keepsake, and once with none |
| `just autoplay --experiments --phase 3 --charters` | Only the table of ways to sign charters |
| `just autoplay --ending letGo` | Plays to the final choice, and then through the quiet ending |

The default policy is `active`. A run goes on to the final choice of phase 3 and waits there, and
`just autoplay --until phase2` stops early. `just autoplay --experiments --phase 2` prints the table
of choices for phase 2, and `--phase 3` the one for phase 3. The table for phase 2 is slow. The
ways to answer pitches have a table of their own, `--experiments --phase 2 --pitches`.
`just autoplay --help` lists the policies.

## Architecture

- `src/sim/` is pure. No DOM, timers, `Date`, or `Math.random`, and no imports from `src/ui/`.
- **State** (`state.ts`): `GameState` is one plain JSON object. It holds facts, never anything that
  can be worked out from other fields. Tests, the bot, and saves all depend on that.
- **Tick** (`tick.ts`): `tick(state, dt, presence)` changes the state in place. It calls
  `derive(state)` once and then runs `SYSTEMS` in order. `dt` is 0.1 in live play and up to
  `MAX_STEP` (1) in catch-up, so use `Math.exp(-rate * dt)` for decay and
  `happened(state, rate, dt)` for random events.
- **Presence** (`systems/types.ts`): who is around during a tick: `player`, `staff`, or `nobody`. A
  system with `needs: "player"` or `needs: "staff"` is skipped when they are gone. Offline time is 10
  minutes of `staff` and then `nobody`. Leave `needs` out for things that happen by themselves. A
  system that must know more gets `presence` in its context: the clock on an open event stands
  still while the player is not there.
- **Time away** (`offline.ts`): `applyOffline` is for a page that was closed. A gap under
  `OFFLINE_SHORT_SECONDS` is plain catch-up, so a reload changes nothing. A longer one never leaves
  less cash than before, apart from what automation spent (`stats.automationSpent`), and an open
  event waits for the player. A hidden tab is not the player: `presenceWhen(visible)` says what to
  pass to `advance`.
- **Derived** (`derived.ts`): rates and multipliers, rebuilt each tick from what is owned. An effect
  may only add to a field with `Per` in its name and only multiply a `Mult` field, so that order
  never matters.
- **Rates** (`rates.ts`): every formula that needs more than what is owned, such as greed, bugs,
  ratings, and income. Systems and the UI both call these, so never write a formula again in the UI.
  `studioRates(state)` has all the per second numbers. Pass in `derived` if you call several.
  - Each rate is built from a `...Parts` function, such as `codeParts` and `cashParts`, and
    `breakdown.ts` turns the same parts into the list that a tooltip shows. Change a rate in its
    parts, add a factor to `breakdown.ts` and a label to `content/topLine.ts`, and
    `tests/breakdown.test.ts` checks over a whole bot game that the list still adds up to the rate.
    `topLine(state, id)` is what the UI calls. It gives nothing without the flag `tooltips`.
  - A price or a reward that is "seconds of income" uses `referenceIncome`, which is the income at
    a fixed greed. Never use the income of this instant for one, or the greed slider can be
    flicked to make things cheap.
  - The number for bugs is `bugRate`: what is made less what is fixed, with no stop at an empty
    pile. So it is below 0 with no bugs and testers to spare, and it shows the player how much
    room they have. `bugMoveRate` is where the pile really goes. Use that one for anything that
    asks about the pile.
- **Design** (`platform.ts`, `content/design.ts`): in phase 2, designers make design work and code
  uses it up. `designCoverage` is how much of the need is met, and `designEffects(coverage)` turns
  that into how well new games pull and how many stars they get, with less from each step.
  `designInfo(state)` has every number for a panel, with what one more designer or programmer
  would add. `state.hiringFocus` tells HR which of the two to hire more of. Later the Generator
  makes the design work.
- **Updates** (`updates.ts`): `shipUpdate` is the one way a game gets an update. Automatic updates
  set aside a share of new code in `state.autoUpdate.pool` and spend it down `autoUpdateQueue`.
  They stop when the factory runs, and the pool goes back on the pile.
  - **Regulars**: an update gives a game regulars (`game.kept`, 0 to 1), by hand or not. They stay
    while the game is fresh (`KEPT_FRESH_ABOVE`) and drift off when it is not. They leave less
    often and send ideas (`ideaParts(...).regulars`), and ideas are what the garage waits for. So
    the share for updates is a real choice: too little and games go stale between updates, too
    much and the code buys updates that are worse than a new game. Each update of a game costs
    twice the last (`UPDATE_COST_GROWTH`), which is what makes "too much" real.
  - `updateWorth(state, game, derived)` is how good the next update of a game is next to a new
    game, for each line. The queue goes by it: the best deal first, and among deals within
    `AUTO_UPDATE_CLOSE_DEAL` of the best one that still waits, the stalest game first.
  - `autoUpdateInfo(state, derived)` has every number for the panel, and `advice` (`raise`,
    `lower`, `steady`), with its words in `AUTO_UPDATE_ADVICE`. The bot that moves the share reads
    the same advice. If you change these numbers, run `tests/share-choices.test.ts`: a share in
    the middle must beat both ends.
- **Pitches** (`pitches.ts`, `systems/pitches.ts`, `commands/pitches.ts`, `content/pitches.ts`):
  in phase 2 the designers work toward a pitch (`state.pitch.progress`), faster with more design
  coverage. A pitch is three ideas of different kinds (`PITCH_KIND_IDS` in `content/ids.ts`). It
  waits in `state.pitch.offer` for as long as it takes, and the designers start on the next one
  only after the answer. What an idea does is worked out from its kind and its theme when it is
  taken (`pitchEffects`), so the offer holds only the kind, the theme, and the words. Which kinds
  and which theme come from the stream for rules, the words from the stream for words.
  `pitchInfo(state)` has everything for the screen. Each kind must be the best pick in some
  studios and a waste in others. If you change the numbers, run `tests/pitch-choices.test.ts`:
  picking by the state of the studio must beat the first idea and every habit of one kind.
  - The Generator: once it does the design work (`generatorDesign`), it answers a pitch after
    `PITCH_AUTO_WAIT_SECONDS`, takes the first idea, and gets `PITCH_AUTO_STRENGTH` of what is
    good about it. `state.pitch.auto` turns that off. Its clock is `state.pitch.waited`, and it
    only runs while the Generator may answer, so the player always sees the whole countdown.
    Anything that lets the Generator answer a pitch that is already on the table must set it
    to 0.
  - Hours: designers pitch and the Generator answers while the studio works, so with the player,
    in a hidden tab, and in the `staff` part of time away. With `nobody` both stop, and the
    Generator's clock goes back to 0.
  - No flicking: what an idea gives and what a redraw costs must not move when the player flips
    a switch for one instant. `pitchEffects` and `pitchRedrawCost` work on `calm(state)`, the
    studio with no crunch, and cash goes by `referenceIncome`. The theme of a new genre comes
    from `newGenreThemes`, the themes with the fewest games, and never from the theme targets. A
    test in `pitches.test.ts` flicks every switch and expects the same offer. A new input needs
    a look, and a new switch needs a line in that test.
- **Rivals** (`systems/rivals.ts`, `platform.ts`, `content/rivals.ts`): three studios that take
  demand in one theme each (`rivalMult`) and grow until they are bought or outgrown. A bought one
  brings a share of its players (`BOUGHT_PLAYERS_KEPT`, `rivalBuy`) and the games that hold them.
  Those players are `rival.held`, and `settledPlayers` adds them to the theme for good, times
  `studioHealth`: how well the studio holds players next to a plain one, by its stars, greed, bugs,
  goodwill, and boosts. Hype and the research that brings players do not count for them. Without the
  games the players leave within a minute or two. What is kept at the buy must not depend on how the
  studio is doing in that moment, or a minute of bugs before the buy pays for good, and a test
  checks that. Its people also make all work faster (`WORK_MULT_PER_BOUGHT_RIVAL`). The players
  count most early and for a slow player, whose rivals are far bigger than they are, and the work
  counts most at the end. If you change these numbers, check that waiting does not pay: a buy some
  minutes later must be no faster, a buy when the meter is at 5% clearly slower, and never buying
  the slowest. Check also that the row "buys no rivals" in `just autoplay --experiments --phase 2`
  stays between 2% and 40% slower, and that the casual player in `tests/platform-pacing.test.ts` is
  not too fast.
- **Gates** (`gates.ts`, `content/gates.ts`): in phase 2 the meter stops at 10%, 25%, and 50% of
  attention until the Generator has taken a job over from people (food, upkeep, medical care). A
  gate is a `OneOffDef` with a `level`, bought with `buyOneOff`, and it is not research: it is in
  `ONE_OFFS` and not in `PLATFORM_RESEARCH`, so it counts for no `after(n)`. `nextGate`,
  `playersAt`, and `gateReach` in `rates.ts` say how many players there can be, `settledPlayers`
  cuts what the players head for to that, and `holdAtGate` takes off a lump that a bought or folded
  studio would add. With no gate in the way all of this multiplies by exactly 1, so a studio far
  below a gate has the very same numbers as before, and a test checks that. `gateInfo(state)` has
  everything for the card in the attention panel. The card is on the table from a milestone that
  comes well before the level, and each gate waits for the one before it. Only the player builds
  one. The price is data alone: cash differs by ten times between a studio with dark patterns and
  one without, and data does not. In the quiet ending the Generator hands the machines over as the
  meter falls past each level (`handOver` in `systems/shutdown.ts`), worked out from the meter in
  that tick, so nothing new is saved. Old saves get the gates they were past, with their milestones,
  and a game whose ending was past its first stage gets none (`MIGRATIONS`). A milestone can say with
  `againWhen` if its words for a later run are true for this player. If you change a price, run the
  bot tests: the active player should hardly wait, and no kind of player should stand at a gate for
  minutes.
- **Buying many** (`purchases.ts`): `maxAffordable(state, id)` is how many of something the Buy
  max button buys and for how much. It asks the same code as the `buyRepeatable` command. The
  research and the flag are still called `bulkBuy`.
- **Commands** (`commands/`): every player action. The UI and the bot change the state only through
  `applyCommand(state, command)`. `canApply` says if it is allowed.
- **Content** (`content/`): tables, text, and every balance number. No balance numbers in systems.
- **Flags** (`content/flags.ts`): the contract between sim and UI. Research sets a flag, and the UI
  reads it to decide what to draw. This is the "what you build, you get" hook.
- **Milestones**: `reached(state, id)` stays true forever once true. Use it for anything that shows
  up once and then stays. `reached` lives in `state.ts`, and content must not import
  `milestones.ts`, since that file imports the rest of the content.
- **Random**: only through `rng.ts`. There are two streams, and both are in `GameState`. The rules
  draw from `state.rng` with `nextRandom`, `randomInt`, `pickOne`, and `happened`. Words draw from
  `state.text.rng` with `nextTextRandom`, `textInt`, `pickText`, and `textChance`. A draw that only
  changes what the player reads belongs on the stream for words: names, which line the log uses,
  what a review says and who wrote it, which game an ad is for. When and how often something
  happens, and anything a number depends on, stays on the stream for rules. Then new text never
  shifts a bot run. A test in `determinism.test.ts` plays the same game with other words and checks
  that every number is the same.
- **Cash, code, ideas, data, and compute** the player gains go through the `gain` helpers in
  `resources.ts`, such as `gainCash` and `gainData`. They keep the stats right.
- **Text**: pools of lines live in `content/`. Use `fill` for blanks like `{game}`, and
  `pickLine(state, kind, lines)` to pick a line that this kind did not use lately, both in
  `text.ts`. What was used is kept in `state.text.recent`, as short lists of hashes. Call people
  "they".
  - `lines.ts` has a function for each kind of line that the log says again and again, such as
    `shipLine` and `quitLine`. Systems and commands call those and never pick from a list
    themselves. A line that would be longer than `LOG_LINE_MAX` with its blanks filled in is left
    out.
  - `names.ts` makes every name. Game names are built from the shapes and word lists in
    `content/gameNames.ts`. `subjectOf(name)` and `followsOneOf(name, games)` say what a game is
    about and if it is a sequel, so that reviews and the log can talk about it. `themesNamed(name)`
    says which themes a name talks about. A pitch with a theme gets its title from
    `newPitchName` or from an old release that `fitsTheme`, so that a card never names another
    theme than the one it lands in.
  - `reviews.ts` writes reviews: a whole line, a line in the voice of one kind of reviewer, or a
    claim about something that is true of the game with a detail or a last word after it. The parts
    are in `content/reviewParts.ts`. To make reviews react to something new, add a fact to
    `reviewFacts` and its lines to `FACT_CLAIMS`.
  - `tests/text-checks.ts` finds text that was glued together badly, and
    `tests/text-variety.test.ts` lets a bot play and counts what it reads twice.
- **Saves** (`save.ts`): loading fills in missing fields from `createInitialState` and `createGame`.
  A new field needs no migration. If you rename a field or change its meaning, raise `SAVE_VERSION`
  and add to `MIGRATIONS`. Never rename an id that is in `owned`, `flags`, or `milestones`.
  `repair` then mends what a damaged save can have: `null` where a number or a record should be,
  list items that are not records, values that are not in their list, keys that do not belong in a
  record with a fixed set of keys (`onlyKeys`). A new field with a small set of allowed values
  needs a line there, and so does a new record that some code loops over. The phase is not mended,
  and the UI refuses such a save.
- **Phase 3** (`recursion.ts`, `stack.ts`, `systems/recursion.ts`, `content/recursion.ts`,
  `content/stack.ts`): everything is in `state.recursion`. Compute is the only currency. The three
  shares in `recursion.split` decide how much of it makes games, runs processes, and goes to the
  bank. `recursion.ts` has every formula and `layerView(state, layer)` for the small studios.
  Depth is a counter. A layer multiplies what a process is worth by 4 and adds to what it costs, so
  nothing stacks into huge numbers. `content/stackShape.ts` has no imports, so that milestones can
  use it.
- **Idlers**: both buttons cost something. Bringing them back costs compute and makes the crowd
  jaded (`recursion.jaded`, more boredom). Ending them is free and makes the ones that are left
  wary (`recursion.wary`, they play worse for some minutes, see `waryMult`). `idlerChoice(state)`
  has what each button would do right now, for the UI. If you change these numbers, check that no
  single habit beats the bot's mix in `just autoplay --experiments --phase 3`.
- **Small studios**: `layerKind(state, layer)` picks a kind for each layer from a hash of its seed
  (`hashUnit` in `rng.ts`), so `layerView` is different for each layer, the same every time it is
  drawn, and uses no random stream. The kinds are in `content/stackShape.ts`. A layer with a
  charter is of the kind that was signed for it.
- **Charters** (`charters.ts`, `content/charters.ts`): once the studios ship themselves
  (`stackShipsItself`), a layer at its wall does not go down by itself. `runCharters` draws three
  of the five charters (kinds on the stream for rules, jokes on the stream for words) and waits
  for `signCharter`. The charter of the deepest layer is `charterNow(state)`, and it changes what
  a process is worth and costs, how fast they get bored, and how high the wall is
  (`charterMult`, `processCost`, `boredomRate`, `novelty`, `wallWork`), for that layer only. What
  it does at the start of the layer is in `startCharter` in `stack.ts`. `charterInfo(state)` has
  everything for the UI, and `charterEffects` the numbers on a card.
  - The wait: with the player there, the drafts wait `CHARTER_WAIT_SECONDS` and then the layer
    starts plain, with no charter (`stats.chartersUnsigned`). With nobody there the same happens
    once (`unseenDescents`), and at the next wall the drafts wait for the player with the clock
    stopped. So time away is never better than sitting there and not signing.
  - The time that the drafts lay there is given back after signing: the new layer does its work
    twice for that long (`recursion.charter.owed`, spent in `runStack`). Reading must not cost
    more than a good choice brings in. It is given back as time, because a number worked out in
    the moment of signing would move with the sliders of that moment.
  - No card may change with a flick of a control in the moment before it is signed, and neither
    may the layer that comes of it. The compute of One hit goes by `computeRate`, which no slider
    moves. Clean hands forgives only the wariness from when the drafts were drawn (`offer.wary`,
    `waryAfterCharter`), so ending processes with the drafts on the table is not free. A test
    flicks each control and compares the layers.
  - `goDeeper` is refused once the studios ship themselves, so nobody can pay to skip the drafts.
  - On the screen the drafts are `CharterDrafts`, the first thing in the middle column whatever
    tab is open. They have a clock, so all three must be in view with their buttons and no
    scrolling. On a wide page `phase3.css` hides the rest of that column while they wait. If you
    add text to a card, look at it in a window of 1280 by 600 and on a phone.
  - If you change the numbers, run `just autoplay --experiments --phase 3 --charters`. Signing by
    the stack must beat signing the first draft by 5 to 10%, no single kind may beat it, and
    never signing must be the slowest. `chartersAreAChoice` in `tests/recursion-choices.ts`
    checks that. The bot's rule of thumb is `charterWorth` in `tools/recursionPlayer.ts`, and
    `charters: "ahead"` plays each draft out on a copy to show how much there is to get.
- **Past the last wall**: `recursion.beyond` is the next layer, out of sight. It fills with the
  cycles the stack captures, and each late message waits for it, or for `LATE_PATIENCE_SECONDS`.
- **Away in phase 3**: a stack that ships itself goes down one layer at the most while the player
  is not there (`recursion.unseenDescents`, `UNSEEN_DESCENTS_MAX`), and then waits at the wall.
  A hidden tab counts as `staff`: the stack runs, and messages, the auto clicker, and the endings
  wait.
- **Endings** (`endings.ts`, `systems/shutdown.ts`, `content/endings.ts`): `shipIt` and `startAgain`
  put a new game into the same state object. What is kept is in `state.legacy`. `letThemGo` sets
  `state.ending`, and from then on `tick` runs only `SHUTDOWN_SYSTEMS`, only while the player is
  there, and nothing at all once the stage is `over`. A finished game must stay finished through
  saves, loads, and time away. The messages and the last two buttons also wait for the player.
  `canApply` in `commands/index.ts` refuses every command but `startAgain` while `state.ending` is
  set. `STRIP_STEPS` in `content/endings.ts` is the order in which the page comes apart: a step is
  `seen` if the player can see it go (about 3 seconds) and is quick if not, and a step with several
  flags takes them all at once. A new flag must be added to a step. `timePlayed(state)` in
  `played.ts` is the clock of this run, and it stops when the player lets them go. A later run
  shows `MilestoneDef.again` in the log in place of `log`, and gets `legacy.games` as the first
  games of the studios below. `repairEnding` in `save.ts` turns a damaged ending into no ending.
- **Keepsakes** (`keepsakes.ts`, `content/keepsakes.ts`): `shipIt` leaves a card on the new page,
  `legacy.keepsakeOffer`, and `chooseKeepsake` takes one thing from it. `takeKeepsake` does
  everything a keepsake does at that moment, as plain facts: research that is owned with its flags,
  staff on the books, a grudge. So a save needs nothing new, and loading never hands it out again.
  The one rule that is not a fact is `coveredSalary`, which `derive` takes off the salaries for the
  first minutes after the pick of the team (`legacy.keptAt`). The card closes when the first game
  ships (`closeKeepsakes`), since up to then a late pick gets what an early one got. A run offers
  what is not in `legacy.kept`, and the list starts over when fewer than two are left. `startAgain`
  leaves no card. Research that came with a keepsake counts for `after(n)`, and it does not count as
  the first research of the run (`keepsakeResearch`). If you add a keepsake or change one, run
  `just autoplay --ending ship --keep each`: every one must be faster through phase 1 than none,
  and none much faster than the others at the final choice.
- **Ghost data** (`ghost.ts`): research that only a run after "Ship it" has. `shipIt` keeps the
  times of all milestones in `legacy.lastMilestones`, and `ghostInfo(state)` puts this run next
  to them, behind the flag `ghost`. Both are on the clock of the player: `state.playedAt` has
  `timePlayed` at each milestone, where `state.milestones` has the time of the sim, and
  `applyOffline` sets what was reached while away back to the moment the player left.
- **UI**: `main.tsx` owns the state and redraws from the root at most 10 times per second. The state
  object is changed in place, so never use `memo`, or `useMemo` with the state as a dependency.

## Recipes

### Add a system

1. Add `src/sim/systems/NAME.ts`, exporting a `System`
   (`{ id, needs?, run(state, { dt, derived, presence }) }`). Decide if it should run while the
   player is away.
2. Add it to `SYSTEMS` in `systems/index.ts`. Keep `milestonesSystem` last.
3. Put its numbers in `src/sim/content/`. Test it with both `STEP` and `MAX_STEP`.

### Add a command

1. In a file in `src/sim/commands/`, add to its command type and its handlers. For a new file, export
   both, like `commands/games.ts` does.
2. For a new file, add the type to `Command` and spread the handlers into `HANDLERS` in
   `commands/index.ts`.
3. `canApply` must not change the state, and must refuse bad values such as `NaN`.
4. Add the command to `SCRIPT` in `determinism.test.ts`, and to the refused list in
   `commands.test.ts`. `revealedState()` in `tests/helpers.ts` gives a state where all of phase 1 is
   open.

### Add a research item

1. If it changes the player's screen, add a flag to `content/flags.ts` if it is not there yet.
2. Add a `OneOffDef` to `content/research.ts`. The `effect` changes the player's games, and `flags`
   changes the player's screen. The `buyOneOff` command already works with it. `description` says
   what it does in plain words, and `flavor` holds the joke. A test checks that both are there.
3. For a rule on top of the cost, use `canBuy`, with `blockedText` for the UI to show. For a change
   that can't be worked out from what is owned, use `onBuy`. It never runs on load.
4. If the effect needs a new multiplier, add it to `Derived` and use it in `rates.ts`.

Things you buy many of are `RepeatableDef`s, like `content/coders.ts` and `content/staff.ts`. A
new table must be added to `ONE_OFFS` or `REPEATABLES` in `content/index.ts`.

Research shows up after a count of other research: `after(n)` in both phases. The Engine and
the Generator wait for the highest counts, so a new item that not every player buys, or a count
that is one too high, can hide them for good. `tests/roads.test.ts` walks every road (dark
patterns, the pledge, neither, with and without price tags) in several orders. Run it after any
change to a gate. A new flag also needs a place in `STRIP_ORDER` in `content/endings.ts`.

### Add a resource or a field on games

Add the id to `RESOURCE_IDS`, or the field to `Game` and `createGame`, all in `state.ts`.

### Add a UI panel

1. Add a component in `src/ui/phaseN/` that takes `PanelProps` (`{ state, game }`). Read from
   `state` and act with `game.dispatch`. Use no globals and no fixed element ids, because phase 3
   draws panels again inside a panel.
2. Add a `PanelDef` to the list in `src/ui/phaseN/index.ts`. For a new phase, spread that list into
   `PANELS` in `src/ui/panels.ts`.
3. Use `CommandButton` for buttons, and `formatNumber` and `formatMoney` for every number.
4. For looks, write CSS under the root classes `.flag-NAME` and `.phase-N`, and set the custom
   properties at the top of `style.css`.

### Add a kind of pitch

1. Add the id to `PITCH_KIND_IDS` in `content/ids.ts`, and its numbers, name, description, titles,
   jokes, and log lines to `content/pitches.ts`. The description says in plain words when it is
   worth taking.
2. Add its effects to `pitchEffects` in `pitches.ts`, built from what is already there (stock,
   flood, bugs, grudge, cash, data). A new thing to change needs a case in `applyEffect` and a
   label in the UI. What it is worth must depend on the studio.
3. Teach `pitchWorth` in `tools/platformPlayer.ts`, then run
   `just autoplay --experiments --phase 2 --pitches` and `tests/pitch-choices.test.ts`. The row
   for "always" this kind must not beat picking by the studio.

### Add a milestone

Add to `MILESTONES` in `src/sim/content/milestones.ts`, in the order players should reach them. An
optional `log` line is printed when it is reached. The bot reports it with no other change. Set
`reveal: true` if something new shows up on the screen, since the pacing tests measure the time
between those. To make something show up some time after something else, use
`secondsSince(state, id)` in the `when` of a milestone and let the `visibleWhen` of the thing ask
`reached`. That holds for every kind of player, where a price or a count holds for one.

### Teach the bot

`createPlayer(options)` in `tools/policies.ts` is a player with settings for click speed, how often
they look, greed, crunch, and dark patterns. `tools/platformPlayer.ts` and
`tools/recursionPlayer.ts` are what it does in phases 2 and 3. `POLICIES` names some of them. When you add something to
buy or do, teach it to `createPlayer`. It returns commands for each tick, and commands that are not
allowed are skipped. The options `hiring` (`programmers`, `balanced`, `designers`, or `tuned`),
`autoUpdates` (a share, `"off"`, or `"state"` for a player who moves the share by the advice under
the slider), `handUpdates`, and `pitches` (`"state"`, `"simple"`, `"first"`, `"never"`, or a kind)
with `pitchDelay` are the choices that came with design work, automatic updates, and pitches.
`pitchWorth` in `tools/platformPlayer.ts` is the rule of thumb of the player who picks by the state
of the studio. Teach it every new kind of pitch.

### Change the balance

Change numbers in `content/`, then run `just autoplay --experiments`, the same with `--phase 2` and
`--phase 3`, and `just test`. The pacing goals from `PLAN.md` are in `tests/pacing.test.ts`,
`tests/platform-pacing.test.ts`, `tests/platform-choices.ts`, `tests/recursion-pacing.test.ts`, and
`tests/recursion-choices.ts`. `tests/share-choices.test.ts` and `tests/pitch-choices.test.ts` check
that the share for updates and the pitches are real choices, and `chartersAreAChoice` in
`tests/recursion-choices.ts` does the same for the charters. One change moves everything after it,
so look at more than one seed. Two runs that differ in one small thing can end a few minutes
apart, so a difference of 2% between two rows of a table is noise until more seeds agree.
Every test that lets a bot play uses `BOT_TIMEOUT` from `tests/helpers.ts`.

Phases 1 and 2 are tuned to the exact order of random draws. A change to the sim that adds or moves
a draw in those phases shifts every bot run, even if no number changed. `phase3Start` and `playOn`
in `tools/experiments.ts` play phases 1 and 2 once and go on from there as often as needed,
`prestigeStart` and `dealsFrom` go on to the moment of prestige and deal other drafts from there,
`phase2Start` and `minutesInPhase2` do the same for phase 2, and
`phase3State`, `recursionState`, and `finalChoiceState` in `tests/helpers.ts` are made-up states
for unit tests.
