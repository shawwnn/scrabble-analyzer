import { expect, it } from "vitest";
import { checkNotice, clueNotice } from "./hint-notice";

it("recaps even a single clue only on the next tap", () => {
  const result = { hasPlays: true, messages: ["Look for a hook."], unlocked: 1 };
  expect(clueNotice(result, 0).recap).toBeUndefined();
  expect(clueNotice(result, 1).recap).toEqual(result.messages);
  expect(clueNotice({ ...result, messages: [] }, 0).text).toBe("No further hints available.");
  expect(clueNotice({ ...result, hasPlays: false }, 0).text).toBe("No playable words found.");
});

it("shows distinct warnings without naming the invalid word", () => {
  expect(checkNotice({ status: "invalid-word" }).text).toBe("One or more words are invalid.");
  expect(checkNotice({ status: "blank" }).text).toBe("Assign your blank tile first.");
  expect(checkNotice({ status: "invalid" }).text).toBe("Check your tile placement.");
});
