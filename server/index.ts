
import "dotenv/config";
import express from "express";
import cors from "cors";
import { handleHookDetector } from "./routes/hook-detector.js";
import { handleDemo } from "./routes/demo.js";
import { handleFutureWords } from "./routes/future-words.js";
import { handleAnalyze, handleAnalyzePlacements, handleImageAnalyze } from "./routes/analyze.js";
import { handleForesight } from "./routes/foresight.js";
import { handleDefensiveForesight } from "./routes/foresight-defensive.js";
import { handleAnalyzerWarmup } from "./routes/analyzer-warmup.js";
import gamesRouter, { handlePublicGame, handlePublicGames } from "./routes/games.js";
import validateMoveRouter from "./routes/validateMove.js";
import { handleGeminiHealth } from "./routes/gemini-health.js";
import {
  createFixture, handleFixture, handleFixtures, saveFixtureDraft, updateFixture,
} from "./routes/fixtures.js";
import {
  createGameplayReference, handleGameplayReference, handleGameplayReferences,
  deleteGameplayReference, updateGameplayReference, updateGameplayTurn,
} from "./routes/gameplayReferences.js";
import authRouter from "./routes/auth.js";
import { requireOwner } from "./middleware/auth.js";

export function createServer() {
  const app = express();

  // Middleware
  app.use(cors());
  app.use(express.json({ limit: "15mb" }));
  app.use(express.urlencoded({ extended: true }));

  // API routes
  app.get("/api/ping", (_req, res) => {
    const ping = process.env.PING_MESSAGE ?? "ping";
    res.json({ message: ping });
  });

  app.get("/api/demo", handleDemo);
  app.post("/api/analyze", handleAnalyze);
  app.post("/api/hook-detector", handleHookDetector);
  app.post("/api/analyze/future-words", handleFutureWords);
  app.post("/api/foresight", handleForesight);
  app.post("/api/foresight/defensive", handleDefensiveForesight);
  app.post("/api/analyze/placements", handleAnalyzePlacements);
  app.get("/api/analyzer/warm", handleAnalyzerWarmup);
  app.post("/api/analyze-image", handleImageAnalyze);
  app.get("/api/gemini-health", handleGeminiHealth);
  app.use("/api/auth", authRouter);
  app.get("/api/fixtures", handleFixtures);
  app.get("/api/fixtures/:name", handleFixture);
  app.put("/api/fixtures/:name", requireOwner, updateFixture);
  app.put("/api/fixtures/:name/draft", requireOwner, saveFixtureDraft);
  app.post("/api/fixtures", requireOwner, createFixture);
  app.get("/api/gameplay-references", handleGameplayReferences);
  app.post("/api/gameplay-references", requireOwner, createGameplayReference);
  app.put("/api/gameplay-references/:gameId", requireOwner, updateGameplayReference);
  app.delete("/api/gameplay-references/:gameId", requireOwner, deleteGameplayReference);
  app.get("/api/gameplay-references/:gameId", handleGameplayReference);
  app.put(
    "/api/gameplay-references/:gameId/turns/:turnNumber",
    requireOwner,
    updateGameplayTurn,
  );
  app.get("/api/public-games", handlePublicGames);
  app.get("/api/public-games/:gameId", handlePublicGame);
  app.use("/api/games", requireOwner, gamesRouter);
  app.use("/api/validate-move", validateMoveRouter);

  return app;
}
