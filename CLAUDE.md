# CLAUDE.md

ChatGymPT: a web app that coaches an older person through a short, safe exercise routine using the tablet or phone camera, and keeps the family informed through Telegram.

## Commands
- `npm ci`: install dependencies
- `npm run dev`: front end at http://localhost:5173 (no /api)
- `npm test`: unit tests (Vitest)
- `npm run build`: type check + production build
- `npx vercel dev`: run the /api functions locally (needs env vars, see README)

## Source of truth
SPEC.md > PRD.md > docs/CONTRACT.md > docs/tasks.md. If they disagree, the one on the left wins.

## Deadline
Final commit Mon 7 Dec 23:59. Submit 8 Dec 12:00, no new commits after the final one.

## Rules
- No features outside PRD.md.
- [SAFETY] tasks: write the tests first.
- Never commit `.env`.
- Names, phone numbers and camera frames never leave the device (SPEC §12).
- Before saying done, run `npm test` and `npm run build` and show the output.
