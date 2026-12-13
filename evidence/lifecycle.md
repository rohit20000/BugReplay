# BugReplay lifecycle evidence

Local build, 13 December 2026. Earlier development notes are in [README.md](README.md). This is a solo project. No formal user study was performed.

| Stage | Work and evidence |
| --- | --- |
| Understand | Early feedback showed that HTML child positions did not explain a checkout failure. A tester needed to show the relevant moment and tell a developer the expected result. |
| Plan | Separate private capture from optional local inference. Preserve manual editing and restrict automated execution to known demo actions. |
| Build | Created a worker-backed rolling video buffer, frame selector, local vision integration and editable handoff. See [source](../public/capture.js) and [model adapter](../vision.js). |
| Test | Five tests passed before this change. Nine passed after it. A live Chromium session ran for approximately 66 seconds and yielded a playable 59.604-second WebM. The shorter [checkout clip](../examples/checkout.webm) was recorded through the same dashboard. |
| Review | The first AI run misattributed a quantity change to the coupon. Added confirmation feedback, asked for visible states and kept the draft review step. Non-local models are filtered. Checked the denied toolbar permission fallback. Direct Chrome toolbar activation remains unverified. |
| Document | [Setup guide](../README.md), [AI output](ai-draft.txt), [edited report](../examples/report.md) and [walkthrough](BugReplay.mp4). |
| Ship | Local runnable source release using npm ci and npm start. The subsequent public release is documented below. |
| Automate | GitHub Actions workflow runs npm ci, installs the browser, tests and archives the tracked release. Hosted results are linked below. |

## Capability and model decisions

Codex used PowerShell, Git, Node, Playwright and FFmpeg for implementation, validation and rendering. A headless Chromium tab was selected by the title of the controlled demo fixture. No personal browsing session was recorded. The 1080p walkthrough combines real UI screenshots with the recorded video. It omits model wait time. Its last scene is a separate fixture replay.

For the product, a local Ollama Gemma 4 E4B vision model was available. The experiment used five selected frames, deterministic temperature 0, thinking disabled and a constrained JSON schema. The tester supplied the expectation. The final draft recognized the unchanged INR 2,000. We shortened it and checked the actual steps before exporting. No comparison benchmark or measured productivity improvement is claimed.

The coding assistant's exact model selector and reasoning-effort settings were not independently visible. No inferred settings are presented as evidence. Future sessions should log visible choices at the time of use. See the Git history for implementation milestones.

## Limitations and review notes

Chrome capture requires permission. The toolbar fallback was exercised with a programmatic request that lacked a user gesture. A real Chrome toolbar gesture remains to be tested independently. The dashboard path works without the extension. The click-only path is separate. A selected frame can contain private details or miss a brief state. Human review remains necessary. Checkout verification does not demonstrate automatic repair of external applications. webm-muxer 5.1.4 is pinned in the lockfile. Its publisher marks it deprecated in favor of Mediabunny. Replace it after testing keyframe truncation and seekability with the alternative.

## Investigation and release milestone

The dashboard and investigator extend the original evidence with a second development cycle.

| Stage | Result |
| --- | --- |
| Understand | A tester needed to know what to do after uploading a clip. The AI controls had been hidden below the form. |
| Plan | Automatically preview frames, keep inference opt-in, separate local analysis from Codex review, distinguish a manual fix from a verified regression. |
| Build | [Tracker](../public/tracker.js), [investigation and issue adapter](../investigation.js), structured model outputs, scoped GitHub publication and browser-local history. |
| Test | Added four tests to the prior nine. The dashboard test covers saving, reloading, fixed and reopened history, issue handoff, search, filtering, a 375px viewport and real Playwright verification. |
| Review | The local model repeated unchanged code. Added a narrow detection rule for quoted unchanged suggestions and a regression test. See [local result](localReview.txt) and [Codex result](codexReview.txt). This check cannot establish semantic correctness. |
| Document | [Submission narrative](../SUBMISSION.md), [recorded dashboard](dashboard.png), [verified history](history.png), installation and privacy guidance. |
| Ship | [Public repository](https://github.com/rohit20000/BugReplay), [releases](https://github.com/rohit20000/BugReplay/releases), and [live issue created with the integration](https://github.com/rohit20000/BugReplay/issues/1). |
| Automate | [Hosted run](https://github.com/rohit20000/BugReplay/actions/runs/49091377101) installed browsers, ran tests on Ubuntu and uploaded the packaged release. Browser tests avoid live service costs by using test fixtures. |

### Reasoning-effort discipline

The product used a local Gemma 4 E4B vision model to minimize external transmission. With a supplied failing URL, the first local explanation still assumed an empty query. The second path used the installed Codex CLI 0.177.1, its configured default model and explicit medium reasoning effort. The input was a bounded checkout excerpt and the report, so the task needed branch reasoning without repository edits. This was a real CLI run. Its output identified the query condition and specified a falsification check. The experiment is one case, not a comparative model benchmark.

We used deterministic code for status changes, report exports, the GitHub payload and pass/fail assertions. No model assigns Verified. The browser and unit test runs require no Codex login or local model. Live model output varies. The workshop dates, eligibility and external submission receipt are outside this repository.
