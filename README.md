# Trackarr

A watch tracker for anime, TV and films that follows your Jellyfin progress and shows Sonarr/Radarr status. It started as a claude.ai artifact and runs the same page on a small Node + SQLite server with no dependencies.

* **Jellyfin:** when you watch further there, your progress here moves forward. It never moves back, so numbers you set by hand stay. Each title has a switch to turn this off.
* **Sonarr and Radarr:** read-only. Each title shows what's on disk, what's monitored and the next episode.
* **Fill in details and Check for updates:** facts come from Sonarr and Radarr search, TVmaze and AniList. Nothing is added to Sonarr or Radarr, and no update is saved until you approve it.
* **Your data stays on your server:** titles and settings live in SQLite, not in this repo. Lookups send only titles and their public ids.

There is no login. Run it on a trusted LAN only.

## Run

Needs Node 24.

```
JELLYFIN_KEY=... JELLYFIN_USER=... SONARR_API_KEY=... RADARR_API_KEY=... node server.mjs
```

Optional variables: `HOST`, `PORT` (8075), `TRACKARR_DB`, `JELLYFIN_URL`, `SONARR_URL`, `RADARR_URL`.

The page needs a `config/main` document in the database. `scripts/import.mjs` loads one from an artifact export; there is no starter config yet.

On NixOS, use the flake's `nixosModules.default` (`services.trackarr`), which adds a nightly backup.

## Not available here

"Where to stream", "New picks" and "Pick for tonight" show a "not available" message. They ask Claude, and the server has no AI backend.

## Test

```
node --test
```
