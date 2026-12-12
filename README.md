# BugReplay
Turn a demo checkout recording into an executable regression test.

Use Node 24 and Google Chrome on Windows. Run `npm ci`. On Windows run `npx playwright install chromium --no-shell` for extension tests. On Linux or macOS run `npx playwright install --with-deps chromium`.
Run `npm test`, then `npm start`. Open http://127.0.0.1:4173.

Click Add item twice, Apply 10% off once, then Verify fix. Expect the original to show ₹2,000 and the patched version ₹1,800. Both versions are simulated in the bundled checkout. Change the expected value to explore failures.

Save the downloaded regression.cjs in the project root. Run `node regression.cjs --before` to see the intentional failure and `node regression.cjs` to verify the fix. The exported script requires replay.js and the bundled store.

Only add and discount clicks are supported, up to 30 per recording. Refresh clears the recording. Dashboard replay is limited to the demo. The optional extension below records other pages separately.



## Try the Chrome extension

1. Open `chrome://extensions`, enable Developer mode and click **Load unpacked**. Select the repository's **extension** folder.
2. Open [the standalone checkout](http://127.0.0.1:4173/store.html?before) while the server runs. Pin BugReplay from Chrome's Extensions menu and click its toolbar icon.
3. Click Add item twice and Apply 10% off. The floating counter should show 3 clicks. Select **Stop & save** to download bugreplay-clicks.json or **Discard** to cancel.

Use only on pages you have permission to test. Recording runs in the current top-level document. Save before leaving or reloading. The dashboard checkout is inside an iframe, so use the standalone link above. Chrome internal pages are unsupported.

The report stores up to 100 trusted button/link clicks as element kinds and one-based child positions starting at the HTML root. Positions can change when layouts change. No page text, input values, URLs or screenshots are included. The report can still reveal interaction patterns.

## Inspect an export

At http://127.0.0.1:4173 choose **Import recording**, then open bugreplay-clicks.json or the synthetic examples/sample.json. The numbered timeline shows click order and position, without timestamps or page labels. Choose Clear to remove it. Switching tabs preserves the demo and timeline until refresh.

Files are parsed locally (version 1, 100 clicks, 256 KB maximum). Imported actions are never executed. Replay remains restricted to the checkout demo.

## Write a video bug report

Choose Video report and select a browser-compatible MP4 or WebM. Play to an important action, click Mark current time and type the action after the timestamp. Repeat for each step. Add a title, the expected behavior and the actual result. Try checkout example fills the form without a clip.

Review the preview and download bug-report.md before refreshing. The report includes the clip filename when loaded. Review the text and filename for private details and share any approved clip separately. The editor works locally, does not analyze the footage and does not verify tester observations.
