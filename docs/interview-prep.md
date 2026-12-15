# Interview Prep

## Purpose

Interview Prep is a private, repository-specific practice page for explaining
Scrabble Analyzer to HR partners, recruiters, employers, and interviewers. It
is designed to make the owner construct a concise answer before seeing a model
answer.

## How to use it

1. Sign in with the approved Google account.
2. Open **Interview Prep** from the authenticated sidebar, or visit
   `/analyzer/interview-prep` directly.
3. Read the focused repository question and try to construct your answer
   before looking for help.
4. For an open question, write a short explanation in **Your answer**. For a
   multiple-choice question, select the answer you believe is correct.
5. If you are stuck, use **Reveal next hint** one step at a time. Each hint
   points toward a concept, file, or reasoning step without giving the answer
   directly.
6. Select **Reveal model answer** after committing to your answer.
7. Compare your explanation with the model answer and use the listed
   **Repository anchors** to inspect the relevant code.
8. Select **New question** or **Try another question** to continue. The next
   question is randomly selected and will normally differ from the current one.

Your typed response, hints, and question history are not saved in the MVP.
Refreshing the page starts a fresh practice session. Guests can see neither
the navigation entry nor the question content; they must sign in first.

## MVP decisions

- Route: `/analyzer/interview-prep`
- Display label: **Interview Prep**
- Access: authenticated owner only; the page does not expose the question bank
  to guests and is omitted from guest sidebar navigation.
- Question selection: one random question at a time, with the next question
  avoiding the currently displayed question.
- Question types: short multiple-choice questions and focused open questions.
- Open responses: a compact textarea; no answer is persisted.
- Hints: progressive and non-spoiling. They point to a concept, file, or
  reasoning step instead of stating the answer.
- Reveal flow: the model answer remains locked until the learner selects an
  option or enters a non-empty response.
- Question storage: a typed local question bank in
  `client/data/interviewQuestions.ts`.

## Why the question bank is local

The local typed bank keeps the MVP fast, reviewable, and deployable without a
new API or database table. It is still structured for change: every question
has a stable ID, category, question mode, hints, model answer, and repository
anchors. This makes updates part of the same pull request as the code change
that affects the explanation.

When a feature changes, update the question's prompt, hints, answer, and
`repositoryAnchors` together. If the feature is removed, remove or replace the
question rather than leaving a stale explanation behind.

## Deferred work

- Scores, completion state, streaks, and question history.
- Cross-device persistence.
- Automatic question generation from commits or pull requests.
- An authoring UI or external question service.
- AI evaluation of free-text answers.

Automatic generation can be explored later, but it should produce a reviewable
draft question bank rather than publishing questions directly. Human review is
important because the hints must guide reasoning without giving away the
answer and the model answer must reflect the current repository accurately.

## Implementation map

| Responsibility                          | Location                            |
| --------------------------------------- | ----------------------------------- |
| Route registration                      | `client/App.tsx`                    |
| Authenticated navigation and page title | `client/components/AppShell.tsx`    |
| Question content and random selection   | `client/data/interviewQuestions.ts` |
| Protected page and interaction flow     | `client/pages/InterviewPrep.tsx`    |

## Delivered on `feature/interview-prep`

- Added the protected `/analyzer/interview-prep` route.
- Added **Interview Prep** to authenticated navigation only.
- Added seven initial repository-specific questions across frontend, backend,
  full-stack, and system-design topics.
- Added random question selection, answer construction, progressive hints, and
  model-answer reveal.
- Verified with `pnpm typecheck`, `pnpm test`, `pnpm build`, and
  `git diff --check`.
