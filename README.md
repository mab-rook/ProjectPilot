# ProjectPilot

A WhatsApp assistant for final-year students. It does not write the project. It reads a paragraph the student wrote and asks what a defence panel could ask about it, checks a topic, and keeps supervisor comments in one list.

Entry for the RAIN / The AI Academy Nigeria Ideathon 2026, by Mubarak Alaka (individual entry). Idea in development.

## What is here

| Folder | What it is |
| --- | --- |
| `docs/` | The website, built with Bootstrap 5.3.3 (vendored, no CDN needed for it): landing page with a working demo, `guides.html` and `privacy.html`. This folder is what GitHub Pages serves. |
| `bot/` | The WhatsApp bot (Node.js, Express). |
| `tools/` | `make-transcript.js` runs the real bot flow and prints the sample chat used on the page. |
| `render.yaml` | Hosting settings for Render (a Blueprint). |
| `WORKFLOW.md` | The message flow, as a diagram. |

## Honest status

| Part | State |
| --- | --- |
| Landing page and demo | Built |
| Panel-question rules (`docs/js/panel.js`, shared by page and bot) | Built, covered by tests |
| Bot: webhook check, signature check, menu, topic check, mock defence, supervisor notes | Built, tested with simulated Meta payloads |
| Chapter guide, method and data-analysis explainers (`docs/js/guides.js`, shared by `guides.html` and the bot) | Built, tested. 17 guides, written by the author, **not yet reviewed by a lecturer** |
| Privacy note (`docs/privacy.html`), `privacy` and `delete my data` in the bot | Built, tested |
| MongoDB storage, with 12-month automatic removal | Built, tested against a real MongoDB 8.3 server locally |
| Hosting settings (`render.yaml`) and setup check (`npm run check:whatsapp`) | Written. The check script was run locally; Render has not been tried |
| Running on WhatsApp | **Test number only.** Since 20 Dec 2026 it answers real messages through Meta's test number, hosted on Railway with MongoDB Atlas and a permanent system-user token. Not yet: a business number any student can message, business verification |
| AI feedback (`bot/src/ai.js`) | Written from the API docs, tested with a fake server only, **off by default, never run live** |
| Pilot with real students | Not started |

## Publish the page on GitHub Pages

Steps follow GitHub's page "Configuring a publishing source for your GitHub Pages site".

1. Push this repository to GitHub, with the `docs/` folder on the branch you want to publish (for example `main`).
2. In the repository, open **Settings**, then **Pages**.
3. Under **Build and deployment**, set **Source** to **Deploy from a branch**.
4. Pick the branch, then pick the **/docs** folder.
5. Click **Save**.

Do not delete `docs/` afterwards. GitHub warns that the site will fail to build if the folder it points to is removed. A `.nojekyll` file is included.

## Run the bot

```bash
cd bot
npm install
cp .env.example .env     # then fill it in
npm test                 # 30 tests, no network needed (1 is skipped without a MongoDB server)
npm start
```

The bot reads `bot/.env` on start. With `MONGODB_URI` set it stores data in MongoDB; without it, in `bot/data/store.json`.

To run the MongoDB test against a real server as well:

```bash
MONGO_TEST_URI=mongodb://127.0.0.1:27017 npm test
```

The server refuses to start if `VERIFY_TOKEN`, `APP_SECRET`, `ACCESS_TOKEN` or `PHONE_NUMBER_ID` is empty. (`ALLOW_UNSIGNED=true` skips the signature check. It is for local testing only.)

## Hosting on Railway (what runs today)

Railway builds from the repository root using the root `package.json` (`npm run build`, then `npm start`, both run inside `bot/`). Set the variables from `bot/.env.example` in the service's **Variables** tab; Railway supplies `PORT` itself. Set the healthcheck path to `/health` and use **Settings → Networking → Generate Domain** for the public address. The Meta Callback URL is that address plus `/webhook`.

Two Meta problems that cost time, in case they come back:

- **No messages arrive at all.** Check that the app is subscribed to the WhatsApp account: `GET /{WABA_ID}/subscribed_apps` should list your app. If not, `POST /{WABA_ID}/subscribed_apps` with your token.
- **Sends fail with `(#131005) Access denied`.** Check `GET /{WABA_ID}?fields=health_status`. A failed payment method or an incomplete business profile blocks all sending. After those were fixed, a temporary token still failed, and a system-user token worked.

## Connect it to WhatsApp (Meta Cloud API)

Short version: get a MongoDB database, deploy with `render.yaml`, put your Meta values in, run `npm run check:whatsapp -- https://YOUR-HOST`, then point Meta's webhook at it.

1. **Database.** Create a free MongoDB Atlas cluster, add a database user, allow network access from your host, and copy the connection string. It goes in `MONGODB_URI`. Without it, the bot's JSON file is wiped each time the host restarts.
2. **Host.** In Render choose **New > Blueprint** and pick this repository. Render reads `render.yaml`, makes up a `VERIFY_TOKEN`, and asks for the other values. Copy the `VERIFY_TOKEN` it generated; Meta needs it in step 4 below. A free Render service sleeps after a while without traffic and takes about a minute to wake, so the first reply after a quiet spell can be slow.
3. **Check.** On your computer, fill `bot/.env` with the same values and run `npm run check:whatsapp -- https://YOUR-SERVICE.onrender.com`. It checks your token and phone number ID with Meta and runs the webhook handshake against your server. It sends no WhatsApp message.

The detailed Meta steps:

What the tests prove: the bot answers correctly to payloads shaped like the ones in Meta's documentation. What they cannot prove: that your Meta app is set up right. Do these steps and then send one real message.

1. Create a Meta app with the WhatsApp product and open **WhatsApp > API Setup**. Copy the **access token** and the **phone number ID** into `.env`.
2. Copy the **app secret** from App settings into `.env` as `APP_SECRET`. The bot uses it to check the `X-Hub-Signature-256` header on every POST.
3. Host the bot at a public **HTTPS** address. Meta's own test-receiver guide deploys a small Express app on Render.com. Any host that runs Node and gives you HTTPS will do.
4. In the App Dashboard, open WhatsApp configuration and set **Callback URL** to `https://YOUR-HOST/webhook`, and **Verify token** to the same string as `VERIFY_TOKEN`. Click **Verify and Save**. Meta sends a GET with `hub.mode`, `hub.verify_token` and `hub.challenge`. The bot answers 200 with the challenge when the token matches.
5. Subscribe to the **messages** webhook field.
6. Send a message from your own phone to the business number. You should get the menu.

Rules to remember:

- You can reply freely while the 24-hour window is open (it restarts each time the student writes). After that, only approved template messages. The bot does not send templates.
- You may only message people who have opted in.
- Not checked here, so check it yourself in the Meta dashboard: which phone numbers the free test number may message, and what Meta requires before you can use your own number with real students.

## Optional: AI feedback on answers

In `.env` set `AI_FEEDBACK=on`, add `ANTHROPIC_API_KEY`, and optionally `AI_MODEL`. The request follows the Messages API page (POST `https://api.anthropic.com/v1/messages`, headers `x-api-key`, `anthropic-version: 2023-06-01`). If the call fails, the bot falls back to the rule-based check. Run a few real answers through it before you trust it.

## Before real students use it

- Done: privacy note at `docs/privacy.html`; students can type `privacy` and `delete my data`; MongoDB storage with automatic removal after 12 months.
- In Meta's app settings, put the privacy note's address (`https://mab-rook.github.io/ProjectPilot/privacy.html`) in the Privacy Policy URL field.
- Ask a lecturer to read the guides in `docs/js/guides.js` before students rely on them.
- If you switch on AI feedback, check that the privacy note still matches what is sent.
