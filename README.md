# Trackarr

A watch tracker for anime, TV and films that follows your Jellyfin progress and shows Sonarr/Radarr status. It started as a claude.ai artifact and runs the same page on a small Node + SQLite server with no dependencies.

* **Jellyfin:** when you watch further there, your progress here moves forward. It never moves back, so numbers you set by hand stay. Each title has a switch to turn this off.
* **Sonarr and Radarr:** read-only. Each title shows what's on disk, what's monitored and the next episode.
* **Fill in details and Check for updates:** facts come from Sonarr and Radarr search, TVmaze and AniList. Nothing is added to Sonarr or Radarr, and no update is saved until you approve it.
* **Your data stays on your server:** titles and settings live in SQLite, not in this repo. Lookups send only titles and their public ids.

There is no login. Run it on a trusted LAN only.

## Run

Works on Linux, macOS and Windows with Node 24, or in a container. Copy `.env.example` to `.env` and fill in the keys first. Jellyfin, Sonarr and Radarr can be on another computer; set their URLs.

With Node, there is nothing to install:

```
npm start
```

In a container:

```
docker build -t trackarr .
docker run -d --init --name trackarr --restart unless-stopped -p 8075:8075 --env-file .env -e TRACKARR_DB=/data/trackarr.db -v trackarr:/data trackarr
```

Inside a container, `127.0.0.1` is the container itself, so set the three URLs to the host's address and `JELLYFIN_PUBLIC_URL` to the one browsers use.

Then open http://localhost:8075, or `http://<this computer>:8075` from any device on the network. A new database starts with default settings and no titles. Everything is in that one SQLite file: to move to another computer, stop the server and copy it. To bring in an artifact export, run `scripts/import.mjs` before the first start.

Host-specific setup (a service, HTTPS, backups) stays out of this repo.

## Scripts

Run these next to a running server, with the same settings in the environment (`node --env-file=.env scripts/…`). `--help` shows every argument and setting. Each only reports unless given `--write`, and writes through the server's API so open pages pick up the change.

- `scripts/sync-arr.mjs` adds every Sonarr series and Radarr film not on the list yet, with details and Jellyfin progress (watched goes to Complete, started to Watching, the rest to Plan). Titles announced without a date are skipped.
- `scripts/fill.mjs [title]` brings every title's facts up to date (premise, episodes, seasons, dates, score, status) and lists titles that need a look. Your title, section, progress, rating and notes stay. It first saves the TheTVDB/TMDB/IMDb ids Jellyfin, Sonarr and Radarr hold, so lookups are exact. An airing season shows how many episodes are out, of how many when the order is confirmed, and its finale date once known.
- `scripts/discover.mjs [movie|anime|tv]` adds New picks to Discover: Radarr's recommendations, AniList's recommendations for anime you rated 4+, and TVmaze's best-rated new shows. Titles you hide in Discover go on its Blacklist and never come back.

## Not available here

"Where to stream", "New picks" and "Pick for tonight" show a "not available" message. They ask Claude, and the server has no AI backend.

## Test

```
node --test
```
