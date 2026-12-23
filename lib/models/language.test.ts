import { expect, test } from "bun:test";
import { FriendlyError } from "../errors";
import Language from "./language";

// Bun prints uncaught strings twice, so this must be an error that BaseCommand handles.
test("an unknown language slug is a friendly error", () => {
  expect(() => Language.findBySlug("nope")).toThrow(FriendlyError);
});
