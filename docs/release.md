# Preparing a StockLens release

## First publication

1. Use the standalone StockLens project folder. It should contain `stocklens.py`, `README.md`, `.github/workflows/desktop.yml`, `packaging`, `tests` and the other source files at the root. If starting from an archive, extract it first. Keep the hidden `.github` and `.gitignore` entries.
2. Review the MIT licence, third-party notices and provider terms. Confirm the repository excludes all downloads, market extracts, local settings, credentials and personal documents. Create an empty GitHub repository and push the project. GitHub Desktop or the Git CLI can transfer the whole folder including hidden files.
3. In GitHub, open **Actions → Desktop installers → Run workflow**. This builds installers for Windows x64, Mac Apple silicon, Mac Intel and Linux x64 on their respective runners. It runs offline tests and opens a temporary first-run window in each packaged app. It never downloads the market database.
4. Download the artifacts from the workflow run. Extract the archives and compare their SHA-256 digests with the generated checksums. Install each candidate on a clean target computer. Test first launch, cancel and retry, browsing offline, financials and updating an existing library.
5. To create a draft release, push a tag matching the version declared in `stocklens.py`. The workflow requires permission to write repository contents for the draft step. Review all five assets, checksums, release notes and security warnings before publishing manually.

For an extracted source folder with no local Git history, the following commands initialise a new project. Run them from the folder containing this project's README. Replace the example remote URL.

```sh
git init -b main
git add .
git status --short
git commit -m "Prepare StockLens desktop preview"
git remote add origin https://github.com/YOUR-ACCOUNT/StockLens.git
git push -u origin main
```

When ready for the draft, tag the tested revision. Use the format `vMAJOR.MINOR.PATCH`, matching `VERSION` in `stocklens.py`. Mark the published stable release as latest so the in-app update check detects it. The checker uses the public Minnerman/StockLens repository specified in `app_updates.py`. Forks should change both repository URLs before publishing their own builds.

```sh
git tag v0.1.3
git push origin v0.1.3
```

## Local development and packaging

Use a fresh Python 3.12 environment. Build on the target system. Windows packaging requires Inno Setup 6. Mac packaging uses ditto and hdiutil. Linux packages use dpkg-deb and GNU tar on Ubuntu 24.04 or Linux Mint 22. The build workflow lists the required desktop libraries.

```sh
python -m pip install -r requirements-build.txt
python -m unittest discover -s tests
python packaging/build.py
```

The build produces the native installer for the current platform in `release/`. To run an offline startup test use the executable with `--smoke-test`. It creates a temporary empty library and checks that the web channel renders the setup screen and the download certificate bundle is present.

## Release considerations

- Use standard GitHub-hosted runners and review any applicable account allowances before starting a build. No application server or StockLens account is involved in a user's data downloads.
- This workflow does not use a publisher certificate, Microsoft signing service or Apple Developer credentials. For wider distribution consider publisher signing, Apple notarisation and testing on machines with normal OS security policies. If signing externally, recompute the checksums for the actual distributed packages.
- Confirm the notices and access to corresponding library sources for the exact binary versions distributed. The Debian package uses the repository owner's GitHub noreply address in Actions. For a local test build it uses a localhost address.
- Preserve third-party licences and attribution. Financial data has separate terms. Never add populated libraries, real-data screenshots, user settings or tokens to the published repository, installers, workflow artifacts or example archives.
