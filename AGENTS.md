# TeleVital: rules for the AI agent (learning project)

TeleVital connects rural health centres with city specialists. The owner is learning how a full-stack
project is built, so everything must be easy to read and explain.

0. Folders: ONLY edit files inside Frontend/ unless the prompt names a Backend file. Never delete or rewrite anything in Backend/.
   Never open or print Backend/.env. File paths in prompts are relative to Frontend/ (src/pages/... means Frontend/src/pages/...).
1. Build ONLY the page named in the prompt. Do not create other pages.
2. Create only the files the prompt lists. If you need another file, say why before creating it.
3. Plain code: small components, simple TypeScript types, no clever abstractions, no new dependencies without asking.
4. Add short comments at the lines a beginner would not understand (why, not what).
5. Tailwind classes only. Colours come from the @theme block in src/index.css. Never hard-code hex in components.
6. Folders: src/pages (one file per page), src/components (shared pieces), src/data (fake data later).
7. Accessibility: real <header>, <main>, <footer>, <button> and <a> elements, labels on inputs, visible focus.
8. No invented facts: no statistics, user counts, certifications, government names or real phone numbers.
9. When done, print: (a) files created or changed, one line each, (b) how the page works in 5 bullets,
   (c) three things to click to test it, (d) the React and Tailwind concepts used.
   ## Project memory and working method
- At the start of every new session, read AGENTS.md, docs/TELEVITAL-CONTEXT.md (if it exists), CODEMAP.md and Backend/tests/README.md before doing anything.
- One task per prompt. Do only what the prompt lists; if something else seems needed, report it and stop.
- If you change Backend code, run npm test in Backend/ and report the totals. If you change Frontend code, run npm run lint and npm run build in Frontend/ and report the results.
- Never loosen a rate limit, a security check or a test assertion to make something pass. If a test fails because the behaviour was changed on purpose, report which test and why, and wait for approval before editing the test.
- Never add a dependency, change a limit, or change the database name used by tests without being told to by name.
- Never print or open Backend/.env, and never print any secret, token, invite link or reset link.
- Your final summary must list: files changed, what each change does in plain language, the shapes you found, assumptions, and the test results.

