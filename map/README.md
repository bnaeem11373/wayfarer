# Map

The Map tab: one engine for the 3D globe and the flat 2D map, in the app's six themes.

- `node build.mjs --out DIR` writes a full preview copy of the site to DIR.
- `node build.mjs` puts the map into the site itself. The site goes live once that reaches `main`.
- `src/` is the map. `patch-app.mjs` swaps it into the built app, whose own source is not in this repository.

The data in `../map-data` is already made. To make it again, run `make-world.py`, then `make-tiles.mjs`.
Sources: Natural Earth 1:10m (borders, lakes, states), GeoNames (234,908 cities and towns, CC BY 4.0)
and geoBoundaries (Palestine, CC BY 4.0). The app's About page carries the credits.
