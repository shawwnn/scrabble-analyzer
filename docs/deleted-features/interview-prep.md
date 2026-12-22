# Interview Prep

- Removed on 2026-12-22.
- Recovery commit: `cc66b5c43af16c3185abc9c8497ed7b13f76dae4`
- Former route: `/analyzer/interview-prep`

## Files

- `client/pages/InterviewPrep.tsx` — private practice page
- `client/data/interviewQuestions.ts` — typed question bank
- `docs/interview-prep.md` — feature documentation

## Restoration notes

Restore the files above from the recovery commit. Reconnect the page in
`client/App.tsx`, restore the authenticated sidebar entry and page title in
`client/components/AppShell.tsx`, and review the former
`tablet-interview` styles in `client/global.css` at the same commit.
The separate `docs/interview/` directory is unrelated to this feature.
