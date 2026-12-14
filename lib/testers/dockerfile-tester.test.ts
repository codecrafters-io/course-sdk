import { expect, spyOn, test } from "bun:test";
import Course from "../models/course";
import Dockerfile from "../models/dockerfile";
import DockerfileTester from "./dockerfile-tester";
import { TestFailedError } from "./base-tester";

// Stubs the docker builds so the cached (second) build measures `cachedBuildSeconds`
// without actually waiting, mirroring a slow CI runner.
const simulateTimings = (cachedBuildSeconds: number) => {
  const dockerfile = new Dockerfile("/tmp/ruby-4.0.Dockerfile");
  const course = new Course("redis", "Redis", "Redis", [], "/tmp/course");
  const tester = new DockerfileTester(course, dockerfile);
  tester.copiedStarterDir = "/tmp/starter";
  Object.defineProperty(dockerfile, "processedPath", { value: "/tmp/test.Dockerfile" });

  const processContents = spyOn(dockerfile, "processContents").mockResolvedValue();
  const prepare = spyOn(course, "prepareRepositoryDirForLanguage").mockResolvedValue("/tmp/starter");

  let now = 1_700_000_000_000;
  const clock = spyOn(Date, "now").mockImplementation(() => now);
  let builds = 0;
  const build = spyOn(tester, "assertStderrContains").mockImplementation(async () => {
    builds += 1;
    if (builds === 2) now += cachedBuildSeconds * 1000;
  });

  return {
    tester,
    restore: () => {
      build.mockRestore();
      clock.mockRestore();
      processContents.mockRestore();
      prepare.mockRestore();
    },
  };
};

// A fresh build must fetch the current base image and reinstall dependencies.
test("fresh Dockerfile builds pull images and bypass cached layers", async () => {
  // Arrange
  const dockerfile = new Dockerfile("/tmp/ruby-4.0.Dockerfile");
  const course = new Course("redis", "Redis", "Redis", [], "/tmp/course");
  const tester = new DockerfileTester(course, dockerfile);
  const prepare = spyOn(course, "prepareRepositoryDirForLanguage").mockResolvedValue("/tmp/starter");
  const processContents = spyOn(dockerfile, "processContents").mockResolvedValue();
  Object.defineProperty(dockerfile, "processedPath", { value: "/tmp/test.Dockerfile" });
  const build = spyOn(tester, "assertStderrContains").mockResolvedValue();

  try {
    // Act
    await tester.doTest();

    // Assert
    expect(build.mock.calls[0][0]).toContain("docker build --pull --no-cache ");
    expect(build.mock.calls).toHaveLength(2);
  } finally {
    build.mockRestore();
    prepare.mockRestore();
    processContents.mockRestore();
  }
});

// The second build must retain caching so it can verify the cached-build path.
test("cached Dockerfile builds reuse image layers", async () => {
  // Arrange
  const dockerfile = new Dockerfile("/tmp/ruby-4.0.Dockerfile");
  const course = new Course("redis", "Redis", "Redis", [], "/tmp/course");
  const tester = new DockerfileTester(course, dockerfile);
  tester.copiedStarterDir = "/tmp/starter";
  Object.defineProperty(dockerfile, "processedPath", { value: "/tmp/test.Dockerfile" });
  const build = spyOn(tester, "assertStderrContains").mockResolvedValue();

  try {
    // Act
    await tester.buildImage();

    // Assert
    expect(build.mock.calls[0][0]).not.toContain("--no-cache");
    expect(build.mock.calls[0][0]).not.toContain("--pull");
  } finally {
    build.mockRestore();
  }
});

// Shared CI runners are noisy, so a cached build a few seconds over the norm must pass.
test("cached Dockerfile builds tolerate runner noise", async () => {
  // Arrange
  const { tester, restore } = simulateTimings(6);

  try {
    // Act
    const passed = await tester.test();

    // Assert
    expect(passed).toBe(true);
  } finally {
    restore();
  }
});

// A cached build that genuinely takes too long must still fail.
test("cached Dockerfile builds fail when they take too long", async () => {
  // Arrange
  const { tester, restore } = simulateTimings(30);

  try {
    // Act
    const passed = await tester.test();

    // Assert
    expect(passed).toBe(false);
  } finally {
    restore();
  }
});

// Stubs the docker builds so the first one fails with `firstBuildOutput`; later builds succeed.
const simulateFailedFirstBuild = (firstBuildOutput: string) => {
  const dockerfile = new Dockerfile("/tmp/kotlin-2.3.Dockerfile");
  const course = new Course("git", "Git", "Git", [], "/tmp/course");
  const tester = new DockerfileTester(course, dockerfile);
  tester.rateLimitRetryDelaySeconds = 0;
  Object.defineProperty(dockerfile, "processedPath", { value: "/tmp/test.Dockerfile" });

  const processContents = spyOn(dockerfile, "processContents").mockResolvedValue();
  const prepare = spyOn(course, "prepareRepositoryDirForLanguage").mockResolvedValue("/tmp/starter");
  let builds = 0;
  const build = spyOn(tester, "assertStderrContains").mockImplementation(async () => {
    builds += 1;
    if (builds === 1) throw new TestFailedError(firstBuildOutput);
  });

  return {
    tester,
    build,
    restore: () => {
      build.mockRestore();
      processContents.mockRestore();
      prepare.mockRestore();
    },
  };
};

// A registry rate limit is not a course problem, so the uncached build gets one more try.
test("fresh Dockerfile builds are retried once when a registry rate limits them", async () => {
  // Arrange
  const { tester, build, restore } = simulateFailedFirstBuild(
    "Could not GET 'https://repo.maven.apache.org/...'. Received status code 429 from server: Too Many Requests",
  );

  try {
    // Act
    const passed = await tester.test();

    // Assert
    expect(passed).toBe(true);
    expect(build.mock.calls[1][0]).toContain("--no-cache");
    expect(build.mock.calls).toHaveLength(3);
  } finally {
    restore();
  }
});

// Any other build failure is a real problem and must fail without a retry.
test("fresh Dockerfile builds are not retried for other failures", async () => {
  // Arrange
  const { tester, build, restore } = simulateFailedFirstBuild("error: cannot find symbol");

  try {
    // Act
    const passed = await tester.test();

    // Assert
    expect(passed).toBe(false);
    expect(build.mock.calls).toHaveLength(1);
  } finally {
    restore();
  }
});
