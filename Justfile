# Everything goes through mise, so the pinned versions of node, just, and precious are used.

# List the recipes
_default:
    @just --list

# Install the npm packages
install:
    mise exec -- npm install

# Run the dev server
dev *args:
    mise exec -- npm run dev -- {{ args }}

# Build the static site into dist
build:
    mise exec -- npm run build

# Run the tests once. Pass a path to run only some of them.
test *args:
    mise exec -- npm test -- {{ args }}

typecheck:
    mise exec -- npm run typecheck

# Check formatting, lint, and types
lint *args="--all":
    mise exec -- precious lint {{ args }}

# Fix formatting and what lint can fix
tidy *args="--all":
    mise exec -- precious tidy {{ args }}

# Play the game with a bot and print when it reached each milestone
autoplay *args:
    mise exec -- npm run --silent autoplay -- {{ args }}
