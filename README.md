# Idle Game Maker: The Idle Game

A browser idle game about a studio that makes idle games. You write code, ship games, and hire
people. Then it gets out of hand.

Play it at <https://idle-game.urth.org>.

One run takes about four hours. The game saves in your browser. Once you research it, the studio keeps
working while the page is closed.

## Run it yourself

You need [mise](https://mise.jdx.dev), which installs the right versions of Node, just, and
precious.

```bash
mise trust
mise install
just install
just dev
```

| Command | What it does |
| --- | --- |
| `just dev` | Dev server |
| `just test` | All tests, one run |
| `just lint` | Formatting, lint, and types |
| `just tidy` | Fix formatting |
| `just build` | Static site in `dist/` |
| `just autoplay --help` | Let a bot play, to check the pace |

Add `?debug` to the address of the dev server for a bar that speeds up time and jumps ahead.

## How it is built

TypeScript, Vite, and Preact. The rules of the game are in `src/sim/` and know nothing about the
page. The page is in `src/ui/`. `PLAN.md` is the design, and `CLAUDE.md` describes the code.

## Deploys

Render builds the site from `render.yaml` on every push to `master`.

## License

MIT. See `LICENSE`.
