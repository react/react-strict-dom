# Tools

Tools used to manage monorepo tasks like pre-commit hooks and npm releases.

## How to create a release

The release script (run from the monorepo root) must be used to change the version, and the `release` workflow must be used to publish it. All releases must follow [semver](https://semver.org/) versioning standards.

Checkout a release branch from latest `main`:

```shell
git checkout main
git pull origin main
git checkout -b release/<version>
```

You can perform a dry run by only specifying the new version for a release:

```shell
npm run release -- --pkg-version <version>
```

To commit the release:

```shell
npm run release -- --pkg-version <version> --commit
```

Open a pull request for the release branch. Once it is merged, and the release is the latest commit on `main`:

1. Run the [release workflow](https://github.com/react/react-strict-dom/actions/workflows/release.yml) on `main`. It tests and packs the packages, uploads them to npm for approval, and tags the commit.
2. Approve the packages under "Staged Packages" on [npmjs.com](https://www.npmjs.com/). Approve `postcss-react-strict-dom` first, because `react-strict-dom` depends on the same version of it, and `react-strict-animated` last.

### Canary releases

A canary lets people try a branch before it is released. It doesn't change what `npm install react-strict-dom` installs, and it doesn't need a commit that changes the version.

1. Run the [release workflow](https://github.com/react/react-strict-dom/actions/workflows/release.yml) on the branch, which has to contain the workflow. The version is `0.0.0-canary-<date>-<commit>`.
2. Approve the packages under "Staged Packages", in the same order as for a release.

To install the latest canary:

```shell
npm install react-strict-dom@canary
```

### Trusted publishing

There is no npm token. Each package trusts the release workflow, which is set under "Trusted publishing" in the package's settings on npmjs.com:

* Organization or user: `react`
* Repository: `react-strict-dom`
* Workflow filename: `release.yml`
* Environment name: leave empty
* Allowed actions: only `npm stage publish`

A new trusted publisher expires if nothing is published with it within 2 days, so add it just before a release.
