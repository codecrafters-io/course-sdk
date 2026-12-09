import { expect, test } from "bun:test";
import { releasedCourseRepositories } from "./released-courses";

// Every public released course must join the daily sweep, including newly added courses.
test("discovers released course repositories", () => {
  // Arrange
  const data = [
    { attributes: { slug: "redis", "release-status": "live" } },
    { attributes: { slug: "new-course", "release-status": "early_access" } },
    { attributes: { slug: "claude-code", "release-status": "beta" } },
    { attributes: { slug: "secret", "release-status": "live", visibility: "private" } },
    { attributes: { slug: "draft", "release-status": "alpha" } },
  ];

  // Act
  const repositories = releasedCourseRepositories({ data });

  // Assert
  expect(repositories).toEqual([
    "codecrafters-io/build-your-own-claude-code",
    "codecrafters-io/build-your-own-new-course",
    "codecrafters-io/build-your-own-redis",
  ]);
});

// An unavailable or malformed catalog must fail instead of producing a green empty sweep.
test("rejects invalid or empty course catalogs", () => {
  // Arrange
  const invalidAnswers = [{ error: "unavailable" }, { data: [] }, { data: [{}] }];

  // Act and Assert
  for (const answer of invalidAnswers) expect(() => releasedCourseRepositories(answer)).toThrow();
});

// Repository names must come from valid course slugs.
test("rejects unsafe released course slugs", () => {
  // Arrange
  const answer = { data: [{ attributes: { slug: "../../other", "release-status": "live" } }] };

  // Act and Assert
  expect(() => releasedCourseRepositories(answer)).toThrow("valid slug");
});
