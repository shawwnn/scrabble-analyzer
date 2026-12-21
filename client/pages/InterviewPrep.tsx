import {
  CheckCircle2,
  ChevronRight,
  FileCode2,
  Lightbulb,
  LockKeyhole,
  RefreshCw,
} from "lucide-react";
import { useState } from "react";
import { useAuth } from "@/auth/AuthProvider";
import { Button } from "@/components/ui/button";
import PageHeader from "@/components/PageHeader";
import TabletDisclosure from "@/components/TabletDisclosure";
import {
  randomInterviewQuestion,
  type InterviewQuestion,
} from "@/data/interviewQuestions";

function SignInRequired() {
  const { configured, signInWithGoogle } = useAuth();

  return (
    <section className="mx-auto max-w-2xl rounded-2xl border border-border bg-card p-6 shadow-sm md:p-8">
      <div className="flex items-start gap-4">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
          <LockKeyhole className="h-5 w-5" aria-hidden="true" />
        </span>
        <div>
          <p className="text-sm font-semibold text-primary">Private practice</p>
          <h2 className="mt-1 text-xl font-extrabold tracking-tight">
            Sign in to use Interview Prep
          </h2>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">
            This page is only available to the owner account. Sign in to
            practice explaining the codebase with repository-specific questions.
          </p>
          <Button
            type="button"
            className="mt-5"
            onClick={() => void signInWithGoogle()}
            disabled={!configured}
          >
            Sign in with Google
          </Button>
          {!configured && (
            <p className="mt-3 text-xs text-muted-foreground">
              Google sign-in is not configured for this deployment.
            </p>
          )}
        </div>
      </div>
    </section>
  );
}

function QuestionCard({
  question,
  answer,
  selectedOption,
  onAnswerChange,
  onOptionChange,
}: {
  question: InterviewQuestion;
  answer: string;
  selectedOption: string | null;
  onAnswerChange: (value: string) => void;
  onOptionChange: (value: string) => void;
}) {
  return (
    <section
      className="rounded-2xl border border-border bg-card p-5 shadow-sm md:p-7"
      aria-labelledby="interview-question"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-bold text-primary">
          {question.category}
        </span>
        <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          {question.mode === "choice" ? "Choose one" : "Explain briefly"}
        </span>
      </div>
      <h2
        id="interview-question"
        className="mt-5 max-w-3xl text-xl font-extrabold leading-tight tracking-tight md:text-2xl"
      >
        {question.prompt}
      </h2>
      <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground">
        {question.context}
      </p>

      {question.mode === "choice" && question.options ? (
        <fieldset className="mt-6 space-y-3">
          <legend className="sr-only">Your answer</legend>
          {question.options.map((option) => (
            <label
              key={option.id}
              className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 text-sm transition-colors ${selectedOption === option.id ? "border-primary bg-primary/5" : "border-border hover:border-primary/50"}`}
            >
              <input
                type="radio"
                name={question.id}
                value={option.id}
                checked={selectedOption === option.id}
                onChange={(event) => onOptionChange(event.target.value)}
                className="h-4 w-4 accent-primary"
              />
              <span>{option.label}</span>
            </label>
          ))}
        </fieldset>
      ) : (
        <label className="mt-6 block">
          <span className="text-sm font-bold">Your answer</span>
          <textarea
            value={answer}
            onChange={(event) => onAnswerChange(event.target.value)}
            rows={4}
            placeholder="Construct a concise interview answer…"
            className="mt-2 block w-full resize-y rounded-xl border border-input bg-background px-3 py-3 text-sm leading-6 outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20"
          />
        </label>
      )}
    </section>
  );
}

export default function InterviewPrep() {
  const { loading, user } = useAuth();
  const [question, setQuestion] = useState(() => randomInterviewQuestion());
  const [answer, setAnswer] = useState("");
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [hintCount, setHintCount] = useState(0);
  const [revealed, setRevealed] = useState(false);

  if (loading) {
    return (
      <section className="rounded-2xl border border-border bg-card p-6 text-sm text-muted-foreground shadow-sm">
        Checking your account…
      </section>
    );
  }

  if (!user) return <SignInRequired />;

  const hasCommittedAnswer =
    question.mode === "choice"
      ? selectedOption !== null
      : answer.trim().length > 0;

  function resetForQuestion(nextQuestion: InterviewQuestion) {
    setQuestion(nextQuestion);
    setAnswer("");
    setSelectedOption(null);
    setHintCount(0);
    setRevealed(false);
  }

  function nextQuestion() {
    resetForQuestion(randomInterviewQuestion(question.id));
  }

  function revealAnswer() {
    if (hasCommittedAnswer) setRevealed(true);
  }

  return (
    <div className="tablet-interview space-y-6">
      <PageHeader
        eyebrow="Interview Prep"
        title="Explain the code with confidence"
        description="Answer one focused repository question, use a hint when you need direction, then compare your explanation with the model answer."
        actions={
          <Button type="button" variant="outline" onClick={nextQuestion}>
            <RefreshCw aria-hidden="true" />
            New question
          </Button>
        }
      />

      <div className="tablet-interview-layout grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(17rem,0.38fr)]">
        <div className="space-y-6">
          <QuestionCard
            question={question}
            answer={answer}
            selectedOption={selectedOption}
            onAnswerChange={setAnswer}
            onOptionChange={setSelectedOption}
          />

          <TabletDisclosure title="Hints and guidance">
            <section className="rounded-2xl border border-amber-200 bg-amber-50/70 p-5 dark:border-amber-900/70 dark:bg-amber-950/20 md:p-6">
              <div className="flex items-start gap-3">
                <Lightbulb
                  className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400"
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <h2 className="font-bold">Build the answer first</h2>
                  <p className="mt-1 text-sm leading-6 text-muted-foreground">
                    Hints point you toward the relevant concept or file. They do
                    not state the answer for you.
                  </p>
                  <div className="mt-4 space-y-2" aria-live="polite">
                    {question.hints.slice(0, hintCount).map((hint, index) => (
                      <p
                        key={hint}
                        className="flex gap-2 text-sm leading-6 text-foreground"
                      >
                        <span className="font-bold text-amber-700 dark:text-amber-300">
                          {index + 1}.
                        </span>
                        <span>{hint}</span>
                      </p>
                    ))}
                  </div>
                  {hintCount < question.hints.length && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="mt-4 border-amber-300 bg-transparent dark:border-amber-800"
                      onClick={() => setHintCount((count) => count + 1)}
                    >
                      <Lightbulb aria-hidden="true" />
                      Reveal next hint
                    </Button>
                  )}
                </div>
              </div>
            </section>
          </TabletDisclosure>

          <div className="flex flex-wrap items-center gap-3">
            <Button
              type="button"
              onClick={revealAnswer}
              disabled={!hasCommittedAnswer || revealed}
            >
              <CheckCircle2 aria-hidden="true" />
              {revealed ? "Answer revealed" : "Reveal model answer"}
            </Button>
            {!hasCommittedAnswer && (
              <p className="text-xs text-muted-foreground">
                Commit to an answer before revealing the model answer.
              </p>
            )}
          </div>

          {revealed && (
            <section
              className="rounded-2xl border border-primary/30 bg-primary/5 p-5 md:p-6"
              aria-live="polite"
            >
              <p className="text-xs font-bold uppercase tracking-wider text-primary">
                Model answer
              </p>
              <p className="mt-3 text-sm leading-7">{question.answer}</p>
            </section>
          )}
        </div>

        <TabletDisclosure title="Repository references">
          <aside className="h-fit rounded-2xl border border-border bg-card p-5 shadow-sm md:p-6">
            <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Repository anchors
            </p>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              Use these files to verify your explanation after you have tried to
              answer.
            </p>
            <ul className="mt-4 space-y-3">
              {question.repositoryAnchors.map((anchor) => (
                <li key={anchor} className="flex items-start gap-2 text-xs">
                  <FileCode2
                    className="mt-0.5 h-4 w-4 shrink-0 text-primary"
                    aria-hidden="true"
                  />
                  <code className="break-all text-muted-foreground">
                    {anchor}
                  </code>
                </li>
              ))}
            </ul>
            <Button
              type="button"
              variant="ghost"
              className="mt-5 w-full justify-between"
              onClick={nextQuestion}
            >
              Try another question
              <ChevronRight aria-hidden="true" />
            </Button>
          </aside>
        </TabletDisclosure>
      </div>
    </div>
  );
}
