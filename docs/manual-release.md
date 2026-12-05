# Manual Release Procedure

Pupillometry releases are built manually with the **Manual release builds** GitHub Actions workflow.

The workflow does not create a GitHub Release and does not publish automatic updates.

## Build release artifacts

1. Commit and push the source changes intended for release.
2. Open the GitHub repository and select **Actions**.
3. Select **Manual release builds**.
4. Click **Run workflow**, choose the source branch, and start the workflow.
5. Wait for the four platform jobs to finish:
   - macOS arm64
   - macOS x64
   - Windows x64
   - Linux x64
6. Open the completed workflow run.
7. Download the artifacts for each required target:
   - `pupillometry-darwin-arm64`
   - `pupillometry-darwin-x64`
   - `pupillometry-win32-x64`
   - `pupillometry-linux-x64`

Each artifact contains a ZIP distributable built by Electron Forge. Verify the platform and architecture before distributing or uploading it.

## Publish a GitHub Release manually

The workflow only provides downloadable Actions artifacts. It does not publish them as a GitHub Release.

After review:

1. Open **Releases** in the GitHub repository.
2. Select **Draft a new release**.
3. Choose or create the release tag.
4. Add a release title and concise change summary.
5. Upload the reviewed ZIP artifacts.
6. Review the release and publish it manually.

Do not use the release workflow for automatic updates. Pupillometry has no update client and no background update mechanism.
