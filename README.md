This repository is used to develop & test CodeCrafters challenges.

## Installation

- Make sure that you have [Docker](https://docs.docker.com/engine/install/) installed.
- For now, you'll need to compile the SDK from source using Bun.
  - Make sure you have [Bun](https://bun.sh/docs/installation) installed.
  - Clone this repository and run `bun install && make install`
  - (In the future, we'll publish pre-compiled binaries for the SDK)
  - `lstat` is not present in MacOS, create a symlink to `stat` in usr/local/bin `sudo ln -s /usr/bin/stat /usr/local/bin/lstat`
- Test it with `course-sdk --version`.

## Developing courses

We'll use `[build-your-own-git](https://github.com/codecrafters-io/build-your-own-git)` as an example here.

Clone the course repository and cd into it:

```sh
git clone https://github.com/codecrafters-io/build-your-own-git.git
cd build-your-own-git
```

### Running tests

Run this command to compile and test Go solutions:

```sh
course-sdk test go # test all stages for Go
course-sdk test go stage_slug_1,stage_slug_2 # test only specific stages
```

### Compiling starter code & solutions

If you want to just compile the starter code & solutions, and not run tests:

```sh
course-sdk compile # compiles all languages
course-sdk compile go # compiles only Go
```

To add support for a new language (TODO, not working yet):

```sh
course-sdk add-language <language>
```

### Working against local language templates

`course-sdk add-language` and `course-sdk upgrade-language` pull template files
from [language-templates](https://github.com/codecrafters-io/language-templates), cloning it to a cache and resetting to `origin/main` on every run.

Set `COURSE_SDK_LANGUAGE_TEMPLATES_REPO` to read from a local checkout instead:

```sh
COURSE_SDK_LANGUAGE_TEMPLATES_REPO=../language-templates course-sdk upgrade-language go
```

Use it when developing templates, or to pick up a templates change that has not
been merged yet.

### CI and daily checks

Course PRs use `test-course-runtime.yml` through the shared course-definition
workflow. Each starter language gets its own job. A failure in one language
does not cancel the others.

`daily-challenge-tests.yml` runs the same runtime checks daily at 01:17 UTC and
can also be started with **Run workflow**. It discovers public released courses
from the courses API, including beta and early-access courses, rather than
maintaining a separate repository list. An empty or unavailable catalog fails
the run instead of silently skipping checks. Only two courses run at a time, so
the uncached builds do not flood package registries and get rate limited.

The first Dockerfile build uses `--pull --no-cache` to fetch current base images
and reinstall dependencies. The second build verifies the cached path. These
checks still select only the newest buildpack version for each language.

The daily workflow needs `CODECRAFTERS_SECRET_OPENROUTER_API_KEY` available to
the calling repository for challenges whose tester uses the model API. When the
key is empty, `test-course-runtime.yml` stops before building anything and fails
with an error naming the missing secret. It runs tests only; it does not publish
images or update production buildpacks.

Run the SDK unit checks locally with `bun test scripts lib/models lib/testers`.
