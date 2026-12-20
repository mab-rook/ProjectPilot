# ProjectPilot

A WhatsApp assistant for final-year students. It does not write the project. It reads a paragraph the student wrote and asks what a defence panel could ask about it, checks a topic, and keeps supervisor comments in one list.

Entry for the RAIN / The AI Academy Nigeria Ideathon 2026, by Mubarak Alaka (individual entry). Idea in development.

## What is here

| Folder | What it is |
| --- | --- |
| `docs/` | The landing page, built with Bootstrap 5.3.3 (vendored, no CDN needed for it). Includes a working demo. This folder is what GitHub Pages serves. |
| `bot/` | The WhatsApp bot (Node.js, Express). |
| `tools/` | `make-transcript.js` runs the real bot flow and prints the sample chat used on the page. |
| `WORKFLOW.md` | The message flow, as a diagram. |

## Honest status

| Part | State |
| --- | --- |
| Landing page and demo | Built |
| Panel-question rules (`docs/js/panel.js`, shared by page and bot) | Built, covered by tests |
| Bot: webhook check, signature check, menu, topic check, mock defence, supervisor notes | Built, tested with simulated Meta payloads |
| Real WhatsApp number connected | **Not done** |
| AI feedback (`bot/src/ai.js`) | Written from the API docs, tested with a fake server only, **off by default, never run live** |
| Chapter guide, method and data-analysis explainers | Not built |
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
npm test                 # 20 tests, no network needed
npm start
```

The server refuses to start if `VERIFY_TOKEN`, `APP_SECRET`, `ACCESS_TOKEN` or `PHONE_NUMBER_ID` is empty. (`ALLOW_UNSIGNED=true` skips the signature check. It is for local testing only.)

## Connect it to WhatsApp (Meta Cloud API)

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

- Write a privacy note. The bot stores each student's place in the conversation, supervisor notes and the paragraph they pasted, in `bot/data/store.json`.
- Move storage from the JSON file to a database (MongoDB fits your stack).
- Add a way for a student to delete their data.
