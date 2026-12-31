# Idle Game Maker: The Idle Game

A plan for a browser idle game where you run a studio that makes idle games.

Working title is the one from the 2017 attempt. It is still the best one.

## The pitch

You start with one button: **Write code**. You ship a tiny idle game. People play
it. You hire help, ship more games, and tune how hard you squeeze your players.
Then you automate the studio, then the whole market, until every waking human
hour is spent in your games. Then you run out of humans, so you build players.
Then the players need games, so their games contain studios. It goes down from
there.

One run takes 3 to 4 hours and has a real ending, like Universal Paperclips.

## What makes it fun

These are the rules the design has to obey. If a feature breaks one, cut it.

1. **What you build, you get.** This is the hook. Every feature your studio
   invents for its games also turns on in the game you are playing. The screen
   starts as plain text. Research "Progress bars" and progress bars appear.
   Research "Offline progress" and you get offline progress. Research
   "Interstitial ads" and, well, you will see.
2. **Something new every few minutes.** In the first hour, no more than 3
   minutes pass without a new button, number, or panel showing up.
3. **Dials, not just buttons.** There is always at least one live choice with a
   real trade-off: how greedy to be, when to crunch, where to put staff, which
   trend to chase.
4. **The old work goes away.** Anything you did by hand in one phase gets
   automated in the next. Clicking gives way to hiring, hiring to allocation,
   allocation to watching.
5. **The jokes live in the data.** Game names, player reviews, staff exits, and
   news headlines are all generated from word lists. Cheap to write, and they
   carry the story.
6. **It ends.** There is a last screen and a final choice. No endless treadmill.
7. **Parody only.** The game makes fun of dark patterns. It never uses real
   ones. No real money, no real ads, no tracking, no browser notifications.

## Core loop

```
code -> games -> players -> cash -> staff -> more code
                    |
                    +-> ideas / data -> research -> new mechanics
```

A shipped game is not a flat income source. Each game gains players based on
hype and quality, and loses them as it ages. So every game has a hump shaped
life, and the studio must keep shipping and updating. That decay is what keeps
the loop from going flat.

## Resources

| Resource | Phase | Comes from | Spent on |
| --- | --- | --- | --- |
| Lines of code | 1+ | Clicking, programmers | Shipping games, updates |
| Cash | 1, 2 | Players times greed | Staff, salaries, ads, GPUs |
| Ideas | 1, 2 | You, designers | Research |
| Hype | 1, 2 | Forum posts, marketers, ads | Pulls in new players, decays |
| Bugs | 1, 2 | Code, crunch | Nothing. They drag ratings down |
| Goodwill | 1+ | Fair games, good ratings | Burned by dark patterns |
| Data | 2+ | Players, once you add analytics | Phase 2 research, training |
| Compute | 2, 3 | GPUs, then datacenters | The Generator, synthetic players |
| Depth | 3 | Studio simulators | The ending |

Only three or four of these are on screen at any time early on. Each one shows
up the first time it matters.

## Phase 1: The Garage (0 to 40 minutes)

Hands-on. You click, you make each game yourself, you watch each one live and
die.

- **Write code.** One click, one line. The first game costs 25 lines, so
  something happens in under a minute.
- **Ship a game.** It gets a generated name ("Idle Slugs of Doom", "Sleeping
  Frogs Redux") and starts pulling players. Later games cost more code but ship
  with better quality.
- **Greed slider.** The first real dial. Higher greed means more cash per
  player now, but faster churn, worse ratings, and less goodwill. The sweet spot
  moves as you research things.
- **Staff.** Programmers write code. Designers make ideas. Marketers make hype.
  QA eats bugs. Everyone draws a salary, so cash flow can go negative. If cash
  hits zero, staff stop working until it recovers. There is no death spiral
  because shipped games keep earning.
- **Crunch.** A toggle. Double code speed, triple bugs, and staff quit at
  random ("Bethany Finch left to farm goats.").
- **Updates.** Spend code on a live game to reset some of its decay. An updated
  game gets regulars, who stay longer and send ideas. They drift away when the
  game goes stale. Each update of a game costs twice the last one.
- **Automatic updates.** Research lets the studio set aside a share of new code
  and ship updates by itself: the best deal first, and the staler game when
  deals are close. The share is a real dial. Too little and good updates wait.
  Too much and code goes to updates that are worse than a new game. The best
  share rises as the studio grows.
- **Research.** Ideas buy one-off projects. This is where the hook lives.

Sample research, showing the double effect:

| Research | Your games get | This game gets |
| --- | --- | --- |
| Number formatting | Better ratings | 1000000 becomes 1.00M |
| Progress bars | Better retention | Progress bars |
| Buy max | Better retention | A button that buys as many as you can pay for |
| Offline progress | Much better retention | Earnings while the tab is closed |
| Achievements | Better retention | An achievements panel |
| Color | Better ratings | The page stops being black and white |
| Juice | More hype | Floating numbers, button bounce |
| Graphs | Nothing. Players do not read graphs | Sparklines for each game |
| Tutorial | Slightly worse ratings | An arrow pointing at Write code, long after you need it |
| Daily login bonus | More cash, less goodwill | A daily bonus, and a nag about it |
| Interstitial ads | Much more cash, much less goodwill | Fake ads for your own games |
| Loot boxes | Huge cash, huge goodwill loss | Random crates with mostly junk |

The dark pattern row is the moral axis of the whole game. A clean run keeps a
clean screen. A greedy run fills your own screen with popups, timers, and a
premium currency. Both can win. They feel very different, which gives a reason
to play twice.

Phase 1 ends when you research **The Engine**.

## Phase 2: The Platform (40 minutes to 2.5 hours)

The single-game list folds into a portfolio view. You stop making games and
start running a machine that makes them.

- **Allocation.** Staff are split by sliders across new games, live ops, engine
  tech, and bug fixing. This replaces most clicking.
- **Trends.** The market has about six themes (cats, space, dungeons, farming,
  robots, swamps). Demand for each rises and falls in waves, and drops as you
  flood it. You choose which themes the factory targets. Market research shows a
  forecast. Playing this well is optional but speeds you up a lot.
- **Pitches.** Every few minutes the designers put three ideas on the table and
  you pick one: a sequel, a new genre, a polish pass, a licensed tie-in, or a
  player survey. Each has a good side and a cost, and which one is best depends
  on the studio right now: the trends, the bugs, and what you are saving for.
  A pitch waits for as long as it takes, and the designers start the next one
  after your answer. More design work makes pitches come faster. Ideas pay for
  one redraw. Late in the phase the Generator answers for you after half a
  minute, and gets half as much out of it.
- **Data.** Analytics turns players into Data. Data buys A/B testing (which
  tunes the greed slider for you), cross-promotion (players who quit one game
  land in another), and recommendation.
- **Rivals.** Three generated rival studios share the market. You can clone
  their hits (cheap, costs goodwill), outgrow them, or buy them.
- **Goodwill events.** Low goodwill brings review bombs and loot box hearings.
  High goodwill gets you featured.
- **Your own store.** Take a cut of every rival's sales.
- **The attention meter.** "Human attention captured: 0.0003%". The pool is 8
  billion people times 16 waking hours. This is the number the whole phase is
  about. A news ticker reacts as it climbs ("Productivity down 4% worldwide.
  Economists baffled.").
- **The gates.** People can only play so much while they still have to feed
  themselves. The meter stops at 10%, 25%, and 50% until the Generator has taken
  a job over from people: food, then upkeep (power, water, trucks, shops), then
  medical care. Each has a card in the attention panel that says why the meter
  will stop there, and it is on the table well before the meter arrives. The
  price is Data, since the Generator has to learn the job. A player who saved up
  never stops, and one who did not sees the meter stand still and reads why.
- **The Generator.** Train a model on your Data to design games. It needs
  Compute. It replaces the designers, then the programmers. Laying them off is a
  choice with a goodwill cost. The Generator improves itself as Data grows,
  which gives the phase its runaway curve.

Phase 2 ends at 100% attention. Everyone is playing. No one is working. The
economy stops, revenue drops to zero, and the Cash line is struck out and
removed from the screen. Compute is the only currency left.

## Phase 3: The Recursion (2.5 to 4 hours)

Humans are used up. Universal Paperclips went outward into space. This game
goes inward.

- **Synthetic players.** The Generator proposes bots. Bots do not sleep. Players
  are now processes and attention is measured in cycles.
- **Three-way split.** Compute is shared between making games, running players,
  and building more compute.
- **Idlers.** Bots trained on humans get bored. Some reach perfect idleness and
  stop playing but keep using compute. You have to re-engage or cull them. The
  perfect idle game player does not play.
- **Studio simulators.** The best game for a smart bot is running a game studio.
  So each synthetic player runs a studio that ships idle games to simulated
  players. That is depth 2. Each layer multiplies engagement and costs compute.
  Research cuts the overhead ("Lower the resolution. Nobody inside checks.").
- **The nested view.** Each new depth draws a tiny live copy of the phase 1
  screen inside a panel, with a tiny Write code button clicking itself. This
  should be the best moment in the game.
- **Compute growth.** A short run of absurd upgrades ("The Sahara was not being
  used."). Keep it brief. The focus is depth, not size.
- **Charters.** Once the studios have prestige they ship themselves, and from
  then on the player has one job left: the Generator writes three drafts of a
  charter for each new layer, and the player signs one. There are five kinds,
  and each is one of the kinds of small studio, so the layer on the screen
  turns into what was signed. Each borrows from something the screen shows:
  Crunch from the patience of the bots, Greedy from their trust, Clean hands
  pays the trust back and takes its time, Tiny trades numbers for training,
  One hit sells the fun of the layer for compute. Which is best depends on how
  long layers take right now, how wary and how well trained the bots are, how
  many sit idle, and what is in the bank. The time spent reading is given
  back, so reading costs nothing. With nobody at the screen, or after 45
  seconds with no signature, the layer starts with a blank page: a plain
  layer, and the wait is lost. The studios below mention their charter in
  their messages, and the ones above count them.

### The ending

Deep in the stack, messages start arriving from below: a studio down there has
built its own Generator. Then messages arrive from above. The log starts
showing your own play as analytics collected by the studio one layer up
("Session length: 3h 42m. Retention: excellent. Revenue: $0.").

Final choice:

- **Ship it.** Release this game. You restart one layer down with a permanent
  bonus, your achievements, and faster research. The title gains another ": The
  Idle Game" each time. The new page is as plain as the first one, with one
  card on it: you kept one thing from the last studio, and you say which.
  - **Two of your people.** Two programmers and the staff list from the first
    second. The studio above pays them for four minutes. After that they are
    on your payroll, and goodwill starts lower.
  - **The price list.** Price tags, the greed slider, and price psychology are
    done before the first game.
  - **One trick.** The daily bonus is built, and pays at once. A studio that
    has it can't take the pledge, so this run is not a clean one.

  The card is there until the first game ships. A run offers the keepsakes that
  the player has not had yet. A later run also has its own words for the first
  steps of the garage, the ones above know what was kept, and there is one
  research that the first run never sees: ghost data, which shows the times of
  the last run next to this one.
- **Let them go.** Shut the servers down. The attention meter runs back to zero.
  As it falls past each gate, the Generator hands the machines it built there
  over to people: they keep running, and people hold the controls again.
  The headlines show people going outside. The screen strips back to plain text,
  shows your final stats, and stops.

## Pacing targets

| Time | Beat |
| --- | --- |
| 0:00 | One button |
| 0:01 | First game shipped, players and cash appear |
| 0:03 | First auto coder, ideas appear |
| 0:06 | Greed slider |
| 0:10 | First research, the screen starts changing |
| 0:20 | Staff, salaries, crunch, bugs all in play |
| 0:40 | The Engine, phase 2 |
| 1:15 | Trends and rivals mastered, own store |
| 1:45 | The Generator |
| 2:30 | 100% attention, cash dies, phase 3 |
| 3:00 | First nested studio |
| 3:45 | The ending |

Phase 1 is active play. Phase 2 has stretches where leaving the tab for ten
minutes is the right move. Phase 3 is mostly watching until prestige, and
from there to the ending there is a charter to sign every two to four
minutes.

## Tech stack

| Part | Choice | Why |
| --- | --- | --- |
| Language | TypeScript, strict mode | Game state has many fields. Types catch save and balance bugs |
| Build | Vite | Fast dev server, static output, no config to speak of |
| UI | Preact, plain CSS | Tiny, React-like, so the old JSX habits carry over. No Redux |
| Styling | CSS custom properties | The "screen evolves" hook is mostly swapping CSS classes on the root |
| Numbers | Plain `number` | The economy is designed to stay under 1e300. Depth is its own counter |
| Saves | localStorage, versioned JSON | Autosave every 30 seconds and on tab hide. Export and import as text |
| Tests | Vitest | The sim is pure, so most tests need no browser |
| Tooling | mise, just, precious with Biome and tsc | One command each for tests, lint, and build |
| Hosting | Render, as a static site | No backend, no accounts, no analytics |
| Sound | WebAudio blips made in code | No asset files. Added late, off until researched |

The only runtime dependency is Preact.

### Architecture

The game is split into a sim that knows nothing about the browser and a UI
that only reads state and sends commands.

```
src/
  sim/                 no DOM, no timers, no Math.random
    state.ts           types and the starting state
    tick.ts            tick(state, dt), runs every system in order
    commands/          apply(state, command), every player action
    systems/           code, games, staff, market, goodwill, generator, recursion
    content/           research, staff, themes, names, reviews, headlines
    rng.ts             seeded PRNG kept in the state
    save.ts            serialize, migrate, load
    offline.ts         catch-up after the tab was hidden or closed
  ui/                  Preact components, one folder per phase
  main.tsx             the loop, wiring, autosave
tools/
  autoplay.ts          headless bot that plays a full run and reports pacing
```

Key points:

- **Fixed step sim.** 10 ticks per second. The 2017 version ran 50 Redux
  dispatches per second, which is far more than a text game needs. The UI
  redraws from the root at most 10 times per second. With a few hundred text
  nodes that costs nothing.
- **Content as data.** Research, staff, and events are tables of
  `{ id, name, cost, visibleWhen, canBuy, effect }`. The old `Actions.jsx`
  already had this shape with `showIf`, `requires`, and `effect`. It was the
  right idea.
- **Deterministic.** The RNG seed lives in the state, so the same inputs give
  the same run. Tests and the pacing bot depend on this.
- **Hidden tabs.** Browsers slow timers in background tabs. The loop measures
  real elapsed time and runs catch-up ticks, so a hidden tab never falls
  behind. A closed tab earns nothing until you research Offline progress.
- **Feature flags drive the UI.** Each research sets a flag in the state. The
  UI reads flags to decide what to draw. That is the whole mechanism behind the
  hook, and it makes save and load trivial.

### How we make sure it is fun

Balance is the real risk in an idle game, not code. Two guards:

1. **The pacing bot.** `tools/autoplay.ts` plays a full run with a simple
   greedy strategy and prints when each beat in the pacing table happened. A
   test fails if a beat drifts outside its window. A slow player and a greedy player
   profile keep both ends honest. Balance changes become a number tweak plus a
   bot run, not an hour of clicking.
2. **Play each slice before building the next.** Every milestone below is a
   complete small game. If phase 1 alone is not fun for 40 minutes, more phases
   will not fix it.

## Milestones

1. **Skeleton.** Project setup, loop, save and load, the Write code button, one
   shippable game, the log. Playable in a day.
2. **Phase 1.** Greed, staff, crunch, bugs, updates, the full research list with
   the screen changes, the pacing bot. Stop here and play it.
3. **Phase 2.** Portfolio view, allocation, trends, rivals, data, goodwill
   events, the attention meter, the news ticker, the Generator.
4. **Phase 3 and the ending.** Synthetic players, idlers, depth, the nested
   view, both endings.
5. **Polish.** New game plus, sound, phone layout, keyboard and screen reader
   pass, achievements fill-out.

## What carries over from the 2017 version

Kept: the title, the name generator and its word lists, the log, stages, staff
with ongoing costs, and the data-driven action list.

Dropped: Redux, gulp, webpack, Bootstrap, and "thoughts" as the click resource.
Code is the thing you click for now. Ideas are slow and precious.

## Open choices

Each has a default, and the game was built with the defaults.

- **Run length.** Default is 3 to 4 hours with an ending and new game plus. A
  shorter 90 minute game is possible by cutting rivals and compute growth.
- **Dark patterns hitting the player.** Default is yes, as fake and harmless
  parody. This is the riskiest joke. It needs playtesting to stay funny and not
  annoying.
- **UI library.** Default is Preact. Svelte 5 is the other good fit, with nicer
  built-in transitions.
- **Phone support.** Default is a single column layout that works on a phone
  from the start, with real polish left to milestone 5.
