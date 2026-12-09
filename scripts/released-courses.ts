const COURSES_URL = "https://backend.codecrafters.io/api/v1/courses";

// Use the released course catalog so new challenges join the daily checks automatically.
export function releasedCourseRepositories(answer: unknown): string[] {
  if (!answer || typeof answer !== "object" || !("data" in answer) || !Array.isArray(answer.data)) {
    throw new Error("The courses API did not return a list of courses");
  }

  const repositories = new Set<string>();
  for (const course of answer.data) {
    const attributes = course?.attributes;
    if (!attributes || typeof attributes !== "object") {
      throw new Error("A course is missing its attributes");
    }
    if (!["early_access", "beta", "live"].includes(attributes["release-status"]) || attributes.visibility === "private") {
      continue;
    }
    const slug = attributes.slug;
    if (typeof slug !== "string" || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
      throw new Error("A released course is missing a valid slug");
    }
    repositories.add(`codecrafters-io/build-your-own-${slug}`);
  }

  if (repositories.size === 0) throw new Error("No released courses were found; refusing to skip the daily checks");
  return [...repositories].sort();
}

if (import.meta.main) {
  const response = await fetch(COURSES_URL, { signal: AbortSignal.timeout(30_000) });
  if (!response.ok) throw new Error(`Courses API returned HTTP ${response.status}`);
  console.log(JSON.stringify(releasedCourseRepositories(await response.json())));
}
