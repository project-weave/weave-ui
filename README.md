# Weave UI

## Vscode Setup

1. Prettier

- download Prettier extension on VSCode
- set `"editor.formatOnSave": true` in settings.json

2. TailwindCSS

- download Tailwind CSS Intellisense on VSCode

## Getting Started

Install dependencies using the committed lockfile:

```bash
npm ci
```

Run the development server:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

## Google accounts and Calendar

**Log in** lets people create a Weave account with Google or return to an existing one. **My Weaves** lists events they created or answered while signed in. Old guest responses remain separate.

Calendar access is optional. Guests and account holders can choose **Google Calendar** while editing availability on a specific-date poll. Weave checks the primary calendar once. **Apply times** updates the editable selection. Only **Save** shares it with the poll.

### Try it locally

Run `./scripts/google-demo.sh` in the [weave-api checkout](https://github.com/project-weave/weave-api/pull/2). It needs Go 1.26 and the PostgreSQL 17 tools on your path. In this checkout, after `npm ci`, run

```sh
WEAVE_API_ORIGIN=http://127.0.0.1:18085 npm run dev -- --hostname 127.0.0.1 --port 3018
```

Open <http://127.0.0.1:3018>. The demo uses simulated Google consent and a disposable database. Stop the API script with Ctrl+C to remove the demo data. See [browser checks](tests/browser/README.md) for the automated walkthrough.

### Connect a Google web client

Deploy the [API changes](https://github.com/project-weave/weave-api/pull/2) first and follow the API README to configure the Google web client, cookie key and enabled redirects. Keep credentials on the API. Register the following callback paths on the exact **frontend** origin.

- Sign-in uses `/api/v1/auth/google/callback`.
- Calendar uses `/api/v1/integrations/google-calendar/callback`.

Next.js proxies `/api` to `WEAVE_API_ORIGIN`, which defaults to `https://weave-api.fly.dev`. Set this at build time or before starting the development server. The UI offers each Google feature only on its configured origin. Guest scheduling works without either.

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/deployment) for more details.
