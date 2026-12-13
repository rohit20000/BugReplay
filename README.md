# BugReplay

Record the last minute of a browser tab, prepare an editable report with local AI, and share the recording alongside the report. The separate checkout lab demonstrates repeatable tests against an intentionally broken and a corrected build.

## Run locally

Use Node.js 24, npm and current desktop Chrome. In the project root run:

```sh
npm ci
npm start
```

Open [BugReplay](http://127.0.0.1:4173) in Chrome. In Windows PowerShell use `npm.cmd` if npm scripts are blocked. To run the checkout lab on Linux or macOS also install Playwright Chromium with `npx playwright install --with-deps chromium`. Windows replay uses installed Google Chrome. Set PORT before starting to change the dashboard port. The optional extension uses 4173.

- [Watch the 39-second walkthrough](evidence/BugReplay.mp4)
- [See the editable example report](examples/report.md) and [source recording](examples/checkout.webm)
- [Inspect lifecycle evidence](evidence/lifecycle.md)

## First run

Choose **Try recorded demo**. Watch the clip and check the expected result. Two headphones at INR 1,000 each with 10% off should cost INR 1,800. The checkout acknowledges the coupon but keeps INR 2,000.

**Local AI is optional.** Start Ollama with an installed local vision model supporting images and structured JSON. Check `ollama list`. BugReplay queries the loopback Ollama API on port 11434 and takes the first locally installed model reporting vision support. To select one explicitly, set BUGREPLAY_MODEL to the exact name from that list before starting the app. No hosted AI key is needed. If no compatible model is available, the editor, recording and export still work. **Try checkout example** fills a separate manual example.

Five previews appear automatically. Pause on the bug and choose **Use paused moment** to replace the nearest preview. Uncheck sensitive or irrelevant frames, and choose **Analyze video & draft report**. The local service receives up to five JPEGs and the expected result. Inspect the draft against the video. A few frames can miss rapid transitions, and models may infer incorrect actions. **Use draft** fills the title, steps and observed result. Replace guesses with confirmed actions. Set the expected outcome yourself. Download Markdown and save the video separately. No automatic issue submission occurs.

## Record your own issue

1. Start the dashboard before testing. Choose **Record tab** and approve the browser tab to record. For practice, open [the demo store](http://127.0.0.1:4173/store.html?before) in a second tab.
2. Reproduce the bug. The recorder keeps approximately the latest minute in memory, dropping old groups of frames at keyframe boundaries. The encoded buffer has a 96 MiB limit. No audio, desktop or camera capture.
3. Return to the dashboard and choose **Report bug**, or stop browser sharing. The clip opens automatically in the editor. **Discard recording** stops without saving. Closing the dashboard ends capture.
4. Save the clip before refreshing. Add timestamps with **Mark current time** or open an MP4 or WebM that your browser can decode. A seekable clip is needed for frame sampling.

Only record pages you have permission to test. Visible passwords, personal details and other sensitive information can appear in video. Use test data. Check both attachments before sharing. Browser memory and local AI processing are separate from saving a file. The server does not persist recordings. The downloaded files are your responsibility.

## Optional unpacked Chrome extension

Open `chrome://extensions` and enable Developer mode. Load the **extension** folder, or reload it after an update. Pin BugReplay. With the default dashboard server running, invoke the toolbar on a normal webpage and select **Record this tab**. Look for the REC badge, then reopen the toolbar and choose **Report bug**. Chrome may require a direct selection through **Record tab** on the dashboard. If no badge appears, check the dashboard before proceeding. The bridge runs only on the local capture page. Chrome internal pages cannot be recorded.

**Record clicks only** is independent. It captures up to 100 trusted button and link positions in one document. Stop & save before navigation. Open that JSON via **Import recording**. Structural paths are one-based child positions from the HTML root and can change with layout. Imported clicks are for inspection only.

## Regression lab

Choose **Checkout lab**, add two items, apply 10% off, then verify the INR 1,800 expectation. Playwright runs both bundled builds. Download the generated regression.cjs into the project root. Run `node regression.cjs --before` for the intentional assertion failure and `node regression.cjs` for the patch. Video reports do not automatically execute or modify external projects.

## Test

On Windows install the Playwright test browser with `npx.cmd playwright install chromium`. On Linux or macOS run `npx playwright install --with-deps chromium`. Run `npm test`. Tests use isolated browser profiles and controlled fixture data. The browser test intercepts the AI response and checks the images submitted. Ollama is unnecessary for CI. For a live model check use the recorded demo above.

## Architecture

- server.js serves the loopback dashboard, validates same-origin JSON requests and restricts replay to the fixture.
- public/capture.js and public/encoder.js manage tab capture, rolling VP8 encoding and WebM export.
- public/assist.js samples selected frames. vision.js validates the local model request and response.
- extension/ contains the toolbar, local dashboard bridge and structural click recorder.
- replay.js and generate.js implement checkout replay and regression export.
- test/ covers browser behavior and validation. The CI workflow packages tracked files after tests.
