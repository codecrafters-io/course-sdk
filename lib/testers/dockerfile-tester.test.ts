import { expect, spyOn, test } from "bun:test";
import Course from "../models/course";
import Dockerfile from "../models/dockerfile";
import DockerfileTester from "./dockerfile-tester";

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
