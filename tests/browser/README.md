# Browser regression checks

Start the app with `npm run dev`, then open an isolated Playwright CLI session:

```sh
npx --yes --package @playwright/cli playwright-cli --session weave-regression open http://localhost:3000
npx --yes --package @playwright/cli playwright-cli --session weave-regression run-code --filename=tests/browser/scheduling.js
npx --yes --package @playwright/cli playwright-cli --session weave-regression close
```

Use your development server's actual port. The CLI's `open --config=/path/to/config.json` option supports an alternate installed browser. These checks intercept all event API requests and do not create or modify live events. Clipboard writes are also simulated inside the isolated browser.

The checks cover event errors and retry, creation failure recovery, keyboard controls, AM/PM search, save recovery and query refresh, mobile participant controls, guest re-entry, settings, clipboard feedback, responsive layout, and sticky date pagination.

## Google sign-in and Calendar

Start both servers using the [local demo instructions](../../README.md#try-it-locally). Use a fresh browser session so the scheduling checks' mocked routes cannot intercept the API.

```sh
npx --yes --package @playwright/cli playwright-cli --session weave-google open http://127.0.0.1:3018
npx --yes --package @playwright/cli playwright-cli --session weave-google run-code --filename=tests/browser/google.js
npx --yes --package @playwright/cli playwright-cli --session weave-google close
```

This test creates a poll and saves a response only after verifying the loopback demo provider. It checks login and cancellation, draft preservation, Calendar errors and conflicts, explicit saving, private event history, guest imports after expired consent, mobile logout and account isolation. Ctrl+C in the API terminal removes the temporary database.

Run `npm test` for fast unit tests covering dates, forms, time search, drafts and Calendar previews.
