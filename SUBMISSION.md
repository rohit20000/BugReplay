# BugReplay

## One-line pitch

Turn the last minute of a failing browser session into an editable bug report, investigate it with code, and keep evidence of what happened after the fix.

## Problem

When a tester says “the coupon did nothing,” a developer needs the failing state, the exact amount, and the steps to get there. A screen recording helps, but the developer still has to watch it, reconstruct the steps and decide what would prove the issue is resolved.

## Solution

BugReplay keeps up to a minute of tab video after a tester opts in. The tester can also import a clip. The app previews five moments, lets the tester substitute the frame where the bug occurred and asks for the expected outcome. A local vision model drafts a report. The tester can correct it, export it and save it to a searchable dashboard.

A developer can ask a local model to propose an explanation or explicitly send the report and a selected excerpt to Codex for read-only investigation. The review separates evidence, hypothesis, a check that could disprove it, a suggested correction and a regression test. GitHub issue creation and a history of status changes preserve the handoff.

## Demonstration

Our checkout acknowledged a 10% coupon but still charged INR 2,000 for two INR 1,000 items. Local AI spotted the amount mismatch. Its first code suggestion repeated the original expression. A check now flags that pattern. Codex identified the extra query-string condition in the pricing branch. Playwright replayed the same three clicks against the original and patched demo builds, returning INR 2,000 and INR 1,800 respectively.

The history distinguishes a manual Fixed status from Verified. Automated replay is deliberately limited to the two demo builds. Reviewing a code excerpt does not change a third-party repository.

## What I learned

The first prototype showed only HTML positions. Feedback made it clear that those positions did not tell a developer what went wrong. I changed the main workflow to focus on a recorded moment, an explicit expectation and an editable report. A second lesson came from comparing AI suggestions with actual execution. An explanation can sound plausible while leaving the bug in place.

## Judging links

- [Source and commit history](https://github.com/rohit20000/BugReplay)
- [Runnable release](https://github.com/rohit20000/BugReplay/releases/latest)
- [58-second walkthrough](https://github.com/rohit20000/BugReplay/raw/refs/heads/main/evidence/BugReplay.mp4)
- [Eight-stage evidence pack](https://github.com/rohit20000/BugReplay/blob/main/evidence/lifecycle.md)
- [Tests and CI](https://github.com/rohit20000/BugReplay/actions)
- [Issue filed through the integration](https://github.com/rohit20000/BugReplay/issues/1)

## Try it

Use Node.js 24 and desktop Chrome. From the extracted folder run `npm ci` and `npm start`. Open http://127.0.0.1:4173 in Chrome. Choose **Bug dashboard → Try demo bug → Fix history → Run checkout verification**. The Windows demo requires Chrome. See the README for Linux, macOS and optional Ollama and Codex setup.
