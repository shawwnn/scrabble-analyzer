export type InterviewCategory =
  | "Frontend"
  | "Backend"
  | "Full stack"
  | "System design";

export type InterviewQuestion = {
  id: string;
  category: InterviewCategory;
  mode: "choice" | "open";
  prompt: string;
  context: string;
  hints: string[];
  answer: string;
  options?: Array<{ id: string; label: string }>;
  correctOptionId?: string;
  repositoryAnchors: string[];
};

/**
 * Keep questions focused on one explainable repository decision or flow.
 * When a feature moves, update its repositoryAnchors and hints with it.
 */
export const interviewQuestions: InterviewQuestion[] = [
  {
    id: "spa-route-tree",
    category: "Frontend",
    mode: "choice",
    prompt: "Which file defines the main React SPA route tree?",
    context:
      "An interviewer asks where a new page route should be registered in this application.",
    options: [
      { id: "app", label: "client/App.tsx" },
      { id: "shell", label: "client/components/AppShell.tsx" },
      { id: "home", label: "client/pages/AnalyzerHome.tsx" },
      { id: "server", label: "server/index.ts" },
    ],
    correctOptionId: "app",
    hints: [
      "It is a root-level client file whose name is only three characters.",
      "Look for BrowserRouter, Routes, and Route together.",
    ],
    answer:
      "The route tree is defined in client/App.tsx. It mounts BrowserRouter and declares the nested routes, including the AppShell wrapper and the Analyzer child routes. AppShell owns shared navigation and page chrome, but not the route definitions themselves.",
    repositoryAnchors: ["client/App.tsx", "client/components/AppShell.tsx"],
  },
  {
    id: "shared-shell-responsibility",
    category: "Frontend",
    mode: "open",
    prompt:
      "Explain how this app keeps navigation, the page title, and shared page spacing consistent across routes.",
    context:
      "Keep the explanation to the responsibility of the shared shell and the route page.",
    hints: [
      "Start with the component that renders an Outlet around route content.",
      "Then identify how it derives a title from location.pathname and where the shared inset is defined.",
    ],
    answer:
      "AppShell wraps the route tree and renders the active page through Outlet. It derives a route-aware title from the pathname, updates document.title, and applies the shared app-shell-main inset around the header and content. Individual pages own inner layout only, so they do not need route-specific outer padding.",
    repositoryAnchors: [
      "client/components/AppShell.tsx",
      "client/global.css",
      "client/App.tsx",
    ],
  },
  {
    id: "auth-context",
    category: "Frontend",
    mode: "choice",
    prompt:
      "Which abstraction gives a page access to the current authenticated user?",
    context:
      "You need to hide a feature from guests while keeping auth logic out of the page UI.",
    options: [
      { id: "auth-button", label: "AuthButton" },
      { id: "use-auth", label: "useAuth" },
      { id: "guest-store", label: "guest-practice-store" },
      { id: "router", label: "useLocation" },
    ],
    correctOptionId: "use-auth",
    hints: [
      "It is a hook rather than a visual component.",
      "Its name combines the word for identity with the React hook naming convention.",
    ],
    answer:
      "Pages use the useAuth hook from client/auth/AuthProvider.tsx. It exposes loading, user, sign-in, sign-out, and configuration state while keeping the Supabase session details inside the provider.",
    repositoryAnchors: [
      "client/auth/AuthProvider.tsx",
      "client/components/auth/AuthButton.tsx",
    ],
  },
  {
    id: "api-prefix",
    category: "Backend",
    mode: "choice",
    prompt:
      "What URL prefix identifies application API endpoints in this repository?",
    context:
      "This is a short architecture question about the client/server boundary.",
    options: [
      { id: "api", label: "/api/" },
      { id: "server", label: "/server/" },
      { id: "v1", label: "/v1/" },
      { id: "rpc", label: "/rpc/" },
    ],
    correctOptionId: "api",
    hints: [
      "The prefix is three letters and begins with the letter A.",
      "It is the convention documented for Express routes in this starter.",
    ],
    answer:
      "Application API endpoints use the /api/ prefix. The Express server registers routes such as /api/auth/session and the frontend calls them with relative fetch requests.",
    repositoryAnchors: [
      "server/index.ts",
      "server/routes/auth.ts",
      "shared/api.ts",
    ],
  },
  {
    id: "screenshot-analysis-flow",
    category: "Full stack",
    mode: "open",
    prompt:
      "Walk through the focused flow that takes a screenshot upload to analysis results.",
    context:
      "Describe the handoff between the React pages and the server without listing every implementation detail.",
    hints: [
      "Name the page that accepts the image, the page that represents in-flight work, and the page that renders the result.",
      "Then identify the server endpoint that performs the analysis work between those UI states.",
    ],
    answer:
      "AnalyzerUpload accepts the screenshot and starts the analysis flow. AnalyzerProcessing represents the in-flight state while the client calls the server analysis endpoint. When the request succeeds, the app navigates to AnalyzerResults; failures use AnalyzerError so the user can recover instead of losing the context.",
    repositoryAnchors: [
      "client/pages/AnalyzerUpload.tsx",
      "client/pages/AnalyzerProcessing.tsx",
      "client/pages/AnalyzerResults.tsx",
      "server/routes/analyze.ts",
    ],
  },
  {
    id: "server-boundary",
    category: "Backend",
    mode: "open",
    prompt:
      "Why should private keys or database-only operations stay behind the Express server instead of running in a React page?",
    context:
      "Answer in terms of trust boundaries and what a browser user can inspect.",
    hints: [
      "Ask which environment can safely keep a secret and which environment is delivered to every browser.",
      "Then connect that boundary to API routes that return only the data the client needs.",
    ],
    answer:
      "React code is shipped to and inspectable by the browser, so secrets placed there are not private. The Express server can keep private keys and database credentials in its server environment, perform the protected operation, and expose a narrow /api/ response to the client. This reduces accidental credential exposure and keeps authorization decisions at the server boundary.",
    repositoryAnchors: ["server/index.ts", "server/routes/", "client/"],
  },
  {
    id: "question-bank-evolution",
    category: "System design",
    mode: "open",
    prompt:
      "How would you keep this interview page useful as the repository changes without generating questions automatically on every commit?",
    context: "Propose a small, maintainable approach suitable for this MVP.",
    hints: [
      "Separate question content from the React rendering logic.",
      "Think about stable IDs, categories, repository file anchors, and a lightweight review step when code moves.",
    ],
    answer:
      "Keep a typed local question bank separate from the page component. Each question should have a stable ID, category, prompt, hints, model answer, and repository anchors. When a feature changes, update the affected entry and its anchors as part of the same pull request. A later version can add an authoring tool or generation assistant without coupling the MVP UI to an external service.",
    repositoryAnchors: [
      "client/data/interviewQuestions.ts",
      "client/pages/InterviewPrep.tsx",
    ],
  },
];

export function randomInterviewQuestion(
  previousId?: string,
): InterviewQuestion {
  const candidates = interviewQuestions.filter(
    (question) => question.id !== previousId,
  );
  const pool = candidates.length > 0 ? candidates : interviewQuestions;
  return pool[Math.floor(Math.random() * pool.length)];
}
