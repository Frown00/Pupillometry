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

See [docs/manual-release.md](manual-release.md) for the manual release procedure.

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

## React and React Router upgrade

Status: implemented

- Upgraded React and ReactDOM to 19.3.1.
- Upgraded React Router DOM to 7.18.7.
- Removed Recoil and replaced shared state with a focused React Context provider.
- Upgraded Ant Design to 6.7.2 and Ant Design Icons to 6.3.4 for React 19 compatibility.
- Updated Testing Library React and React Test Renderer to versions compatible with React 19.
- Migrated the renderer root to `createRoot`.
- Migrated route definitions to React Router v7 `Routes`/`Route element` and route-page parameter/navigation access to `useParams`/`useNavigate`.
- Updated UI tests to use the modern route API.
- Preserved existing route paths, shared state values, IPC integration, and analysis behavior.

Compatibility decision:
- Recoil was removed because the application uses only a small shared application state surface.
- React 19 is now supported through a React Context provider for shared state and React 19-compatible UI/test dependencies.

Validation:
- Targeted UI tests: 8 files, 13 tests passed.
- Full test suite: 41 files, 165 tests passed.
- `npm run lint`
- `npm run build`

## Ant Design deprecated API migration

Status: implemented

- Migrated `Space.direction` usages to `Space.orientation`.
- Migrated `tabPosition` to `tabPlacement` and mapped the legacy horizontal/vertical UI mode to Ant Design 6 placement values.
- Migrated `Tabs.TabPane` usages to `Tabs.items`.
- Migrated `Collapse.Panel` usages to `Collapse.items`.
- Preserved tab labels, panel keys, accordion behavior, form field structure, and chart tabs.

Validation:
- Targeted UI tests: 8 files, 13 tests passed.
- Full test suite: 41 files, 165 tests passed.
- `npm run lint`
- `npm run build`
