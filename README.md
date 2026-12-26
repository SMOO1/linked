# linked

You get two Wikipedia topics. Starting from the first, reach the second by clicking only the links inside each article. Fewest clicks wins. Articles open inside the game, so you never visit wikipedia.org.

## Run it

You need Docker.

```sh
docker compose up --build
```

Open http://localhost:3000. To use another port, run `PORT=8000 docker compose up --build`.

## Rules

- Every article you open is one click. Going back is also a click.
- Reference lists, navigation boxes, sidebars and external links are removed, so only links in the article itself count.
- A page that fails to load doesn't count.
- Random pairs come from two different categories. You can also choose either topic yourself.

After a game you can copy a link that gives a friend the same pair, or ask for a route of three clicks or fewer. The three-click search samples links rather than trying them all, so it can miss one.

## How it's built

| Folder | What's in it |
| --- | --- |
| `frontend/` | React, TypeScript and Tailwind, built with Vite and served by nginx, which passes `/api` to the backend |
| `backend/` | Java 21 and Spring Boot. Fetches articles from the MediaWiki API, cleans the HTML and caches it |

| Endpoint | Returns |
| --- | --- |
| `GET /api/challenge` | A random start and target |
| `GET /api/search?q=` | Topic suggestions |
| `GET /api/topic?title=` | A topic's summary and picture |
| `GET /api/article?title=` | A cleaned, playable article |
| `GET /api/route?from=&to=` | A short route, or an empty list |

There is no database. The current game and your best scores are kept in your browser.

## Develop without Docker

You need Java 21, Maven and Node 22.12 or newer.

```sh
cd backend && mvn spring-boot:run        # http://localhost:8080
cd frontend && npm install && npm run dev # http://localhost:5173
```

Run the tests with `mvn verify` in `backend/` and `npm test` in `frontend/`.

Random topics live in `backend/src/main/resources/topics.txt`. After editing the list, run `python3 scripts/check_topics.py` to check every title exists.

## Before you deploy it publicly

Wikimedia asks API clients to identify themselves. Set `WIKI_USER_AGENT` to a name and a way to contact you, for example `WIKI_USER_AGENT="Linked/1.0 (you@example.com)"`.

## Credits

Article text comes from [Wikipedia](https://en.wikipedia.org) under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). This project isn't affiliated with the Wikimedia Foundation.
