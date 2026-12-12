# First local milestone · 2026-12-12
- Understand — Hypothesis: developers spend time manually translating checkout bug reports into tests. User validation pending.
- Plan — Start with a deterministic local checkout and a human-confirmed expected total.
- Build — Codex used PowerShell, Git and Playwright. Plain Node and HTML keep the first demo small.
- Test — Initial tests failed on the missing generator. All three later passed. A separate Chrome dashboard run reported original 2000 and patched 1800. Exported code printed PASS 1800.
- Review — Restricted the server to loopback, same-origin requests, known actions and a fixed local fixture. Independent review pending.
- Document — README includes the reproduction and export commands.
- Ship — Local server only. Public release pending.
- Automate — Added a CI definition. Hosted run pending.

Model and reasoning settings were not independently verified for this session. Record visible settings and rationale before future tasks.
