# BugReplay
Turn a demo checkout recording into an executable regression test.

Use Node 24 and Google Chrome on Windows. Run `npm ci`. On Linux or macOS also run `npx playwright install --with-deps chromium`.
Run `npm test`, then `npm start`. Open http://127.0.0.1:4173.

Click Add item twice, Apply 10% off once, then Verify fix. Expect the original to show ₹2,000 and the patched version ₹1,800. Both versions are simulated in the bundled checkout. Change the expected value to explore failures.

Save the downloaded regression.cjs in the project root. Run `node regression.cjs --before` to see the intentional failure and `node regression.cjs` to verify the fix. The exported script requires replay.js and the bundled store.

Only add and discount clicks are supported, up to 30 per recording. Refresh clears the recording. This prototype cannot record external sites.

