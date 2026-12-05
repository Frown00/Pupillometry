# Pupillometry Modernization Plan

## Release targets

Status: implemented

- Manual GitHub Actions workflow dispatch.
- Builds four release targets:
  - macOS arm64
  - macOS x64
  - Windows x64
  - Linux x64
- Each target uploads a ZIP artifact to the workflow run.
- Tag pushes and GitHub publication are disabled.
- Electron Forge no longer defines a GitHub publisher.

See the README **Manual Releases** section for the user-facing release procedure.

Validation:
- `npm run test:release-config`
- `npm run lint`
- `npm test`
- Native and cross-platform ZIP builds completed locally:
  - macOS arm64
  - macOS x64
  - Windows x64
  - Linux x64
- Native platform builds should be run from the matching GitHub Actions runner.

Environment limitations:
- The local macOS shell initially had no `node` on `PATH`; validation used the repository-compatible Node 26 installation.
- `npm ci` could not run the Husky prepare hook because the sandbox blocked `.husky/_`; dependencies were installed with `npm ci --ignore-scripts`.
