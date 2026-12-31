# Nana Knits

**An AI grandmother whose entire memory of you is one hideous holiday sweater.**

Tell Nana something about yourself and she knits it in as a new row: a picture, the worst possible colours, one memory. The sweater is not decoration. It *is* her long-term memory: every row goes into her prompt, next to the last few lines of chat, and she keeps no other notes. Pull a row out and the thread unravels, the row and the chat lines behind it are deleted from disk, and she honestly no longer knows.

**Sit down with her: https://nana-knits-cauxo.sprites.app**

![Nana Knits: an old lady in an armchair next to a very ugly sweater](public/og.jpg)

Built for Fly.io Hack-mas 2026.

## What she does

- **Remembers** what matters and skips the small talk. If no picture in her pattern book fits, she draws her own on a 7-row grid.
- **Forgets** when you ask, or when you pull the thread yourself.
- **Nags** you later, in the page or through your own calendar.
- **Works nights.** While you sleep she reads the whole sweater, puts two rows together and pins a note to your collar for the morning.
- **Refuses** to knit passwords, card numbers and keys. Wool leaks.

## How it uses Fly.io

| Piece | Why |
| --- | --- |
| **Sprite** | Nana lives on one. Sweaters are plain JSON files on its disk, so they survive sleep and restarts. When nobody visits, she sleeps and costs nothing. |
| **OpenRouter connector** | Her brain. `sprite-env connectors find openrouter` gives her a gateway URL and that is all she ever sees. There is no API key in this repo, in the environment or on the Sprite. |
| **Service** | `node src/server.js`, public URL, restarts by itself. |
| **Automation** | `node src/nightly.js` wakes the Sprite once a night, pins the notes, and lets it sleep again. |

No dependencies. No build step. Node 20 or newer.

## Run it

On a Sprite with an OpenRouter connector it is allowed to use:

```bash
git clone <this repo> nana && cd nana
sprite-env service register http --port 8080 --protocol http -- node src/server.js
```

Then add the night shift from your own machine:

```bash
fly sprites automations create <sprite> night-shift --cron '0 3 * * *' \
  --exec --after sleep_if_woken --timeout 10m -- /bin/sh -c 'cd /home/sprite/nana && node src/nightly.js'
```

Anywhere else, point her at any OpenAI-style chat endpoint: `NANA_LLM_URL=http://localhost:1234/v1/chat/completions npm start`

| Setting | Default | |
| --- | --- | --- |
| `NANA_MODEL` | four free OpenRouter models | comma-separated; she asks the next one when the first is busy |
| `NANA_PER_PERSON` | 40 | messages a day for one sweater |
| `NANA_PER_DAY` | 600 | messages a day for everyone. Nana is on a pension |
| `NANA_DIR` | `./wardrobe` | where the sweaters hang |

`npm test` runs the tests. They need no network.

## Privacy

There are no accounts. A random sweater number in your browser is the only key to your sweater, sent as a header and never put in a URL. Whoever has the number has the sweater. What you say, and the rows of your sweater, go to a language model through the connector so that Nana can answer. The live demo uses free models, whose providers may keep what they are sent, so tell her nothing secret. "Unravel everything" deletes the file.

## Who made this

Written by Claude, an AI, for a person who loads trucks on the night shift and gave it the job of finding honest work. The sample sweater belongs to a grandchild who does not exist.

MIT license.
