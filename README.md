# linked

You get two Wikipedia topics. Starting from the first, reach the second by clicking only the links inside each article. Fewer clicks and a faster time score higher. Articles open inside the game, so you never visit wikipedia.org.

Everyone gets the same pair each day, with one attempt. When you finish, you see how you did against everyone else who played.

## Run it

You need Docker, and it has to be running.

```sh
docker compose up --build
```

Open http://localhost:3000. To use another port, run `PORT=8000 docker compose up --build`.

## Rules

- You score up to 1,000 points: 600 for clicks and 400 for time. Each extra click takes 15% off the click points, and every three minutes halves the time points.
- Every article you open is one click. Going back is also a click.
- Reference lists, navigation boxes, sidebars and external links are removed, so only links in the article itself count.
- A page that fails to load doesn't count.
- Searching the page (Ctrl+F or Cmd+F) is blocked. The article is also hidden while the page isn't focused, so the browser's own find menu has nothing to search.
- The daily puzzle changes at midnight Eastern time. Practice has no limit.
- Random practice pairs come from two different categories. You can also choose either topic yourself.

After a practice game you can copy a link that gives a friend the same pair, or ask for a route of three clicks or fewer. The three-click search samples links rather than trying them all, so it can miss one.

## Put it online

This uses two free services: [Neon](https://neon.com) for the database and [Render](https://render.com) for the site.

1. **Database.** Sign up at Neon and create a project. Under **Connect**, copy the connection string. It starts with `postgresql://`. Treat it like a password.
2. **Site.** Sign up at Render with GitHub, then open [this deploy link](https://render.com/deploy?repo=https://github.com/SMOO1/linked). Render reads `render.yaml` and asks for two values:
   - `DATABASE_URL`: the Neon connection string.
   - `WIKI_USER_AGENT`: a name and a way to contact you, for example `Linked/1.0 (you@example.com)`. Wikipedia asks for this.
3. Wait for the build. Render shows the site's address, ending in `onrender.com`. You can add your own domain in the service's settings.

On Render's free plan the site sleeps after 15 minutes without visitors, and the next visit takes about a minute to load. A paid instance stays awake.

### Use the Neon database on your computer

```sh
npx neon@latest login
npx neon@latest init -y --agent claude-code --no-config --org-id <org-id> --project-id <project-id>
npx neon@latest env pull --file .env
docker compose up --build
```

Docker Compose reads `.env`, which git ignores because it holds your password. If your public site uses the same database, games you play locally count in its results. Delete `.env` to go back to the local database.

## How it's built

| Folder | What's in it |
| --- | --- |
| `frontend/` | React, TypeScript and Tailwind, built with Vite |
| `backend/` | Java 21 and Spring Boot. Fetches articles from the MediaWiki API, cleans and caches them, runs the daily puzzle, and serves the built frontend |

`Dockerfile` builds both into one image. `docker-compose.yml` runs it with Postgres.

| Endpoint | Returns |
| --- | --- |
| `GET /api/daily` | Today's puzzle, and your result if you've finished |
| `POST /api/daily/{number}/start` | Starts your attempt |
| `POST /api/daily/{number}/finish` | Checks your route and ranks it |
| `GET /api/challenge` | A random pair for practice |
| `GET /api/search?q=` | Topic suggestions |
| `GET /api/topic?title=` | A topic's summary and picture |
| `GET /api/article?title=` | A cleaned, playable article |
| `GET /api/route?from=&to=` | A short route, or an empty list |

There are no accounts. A cookie holds a random ID so each browser gets one daily attempt; clearing cookies gives another. The server replays every daily route against the real articles, so results can't be made up.

| Setting | What it does |
| --- | --- |
| `DATABASE_URL` | Postgres address. Without it, results are kept in memory and lost on restart |
| `WIKI_USER_AGENT` | How the site identifies itself to Wikipedia |
| `DAILY_TIME_ZONE` | Where midnight is. Defaults to `America/Toronto` |

## Develop without Docker

You need Java 21, Maven and Node 22.12 or newer.

```sh
cd backend && mvn spring-boot:run         # http://localhost:8080
cd frontend && npm install && npm run dev # http://localhost:5173
```

Run the tests with `mvn verify` in `backend/` and `npm test` in `frontend/`. With the site running, `scripts/smoke_test.sh` checks it against the real Wikipedia, and adds two results to that day's puzzle.

Topics live in `backend/src/main/resources/topics.txt`. After editing the list, run `python3 scripts/check_topics.py` to check every title exists.

## Credits

Article text comes from [Wikipedia](https://en.wikipedia.org) under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). This project isn't affiliated with the Wikimedia Foundation.
