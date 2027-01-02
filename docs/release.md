# Preparing a StockLens release

## First publication

1. Use the standalone StockLens project folder. It should contain `stocklens.py`, `README.md`, `.github/workflows/desktop.yml`, `packaging`, `tests` and the other source files at the root. If starting from an archive, extract it first. Keep the hidden `.github` and `.gitignore` entries.
2. Review the MIT licence, third-party notices and provider terms. Confirm the repository excludes all downloads, market extracts, local settings, credentials and personal documents. Create an empty GitHub repository and push the project. GitHub Desktop or the Git CLI can transfer the whole folder including hidden files.
3. In GitHub, open **Actions → Desktop installers → Run workflow**. This builds installers for Windows x64, Mac Apple silicon, Mac Intel and Linux x64 on their respective runners. It runs offline tests and opens a temporary first-run window in each packaged app. It never downloads the market database.
4. Download the artifacts from the workflow run. Extract the archives and compare their SHA-256 digests with the generated checksums. Install each candidate on a clean target computer. Test first launch, cancel and retry, browsing offline, financials and updating an existing library.
5. To create a draft release, push a tag matching the version declared in `stocklens.py`. The workflow requires permission to write repository contents for the draft step. Review all five assets, checksums, release notes and security warnings, then sign the checksums before publishing.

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
git tag v0.4.0
git push origin v0.4.0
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
- In a separate test library, check Basic, Complete and Update. Pause, reopen and resume a download. Confirm saved charts work offline and missing histories are reported accurately in English and Persian. Use synthetic data in automated tests.
- Preserve third-party licences and attribution. Financial data has separate terms. Never add populated libraries, real-data screenshots, user settings or tokens to the published repository, installers, workflow artifacts or example archives.

## Sign updates before publishing

StockLens 0.2.2 and later use the Ed25519 public key in `self_update.py` to verify the exact contents of `SHA256SUMS.txt` and then verify the selected installer. Sign the original unmodified manifest after checking its entries against the five builds for the tag. This application-level signature is independent of Windows publisher signing and Apple notarisation.

Use a fresh, private directory outside the repository. Set `STOCKLENS_SIGNING_KEY` to the path of the release maintainer’s private PEM file. Keep the key on the release computer and maintain a secure offline backup. Never commit the key, print its contents or include it in a package.

```sh
tag=v0.4.0
repo=Minnerman/StockLens
gh release download "$tag" --repo "$repo" --pattern 'SHA256SUMS.txt'
# Compare the hashes with the verified builds for this exact tag first.
openssl pkeyutl -sign -rawin -inkey "$STOCKLENS_SIGNING_KEY" -in SHA256SUMS.txt -out SHA256SUMS.txt.sig
openssl pkey -in "$STOCKLENS_SIGNING_KEY" -pubout -out public.pem
# Compare the following Ed25519 bytes with PUBLIC_KEY in self_update.py.
openssl pkey -pubin -in public.pem -outform DER | tail -c 32 | od -An -tx1 | tr -d ' \n'
echo
openssl pkeyutl -verify -pubin -inkey public.pem -rawin -in SHA256SUMS.txt -sigfile SHA256SUMS.txt.sig
gh release upload "$tag" SHA256SUMS.txt.sig --repo "$repo"
```

Publish only after checking the signature with the key from the previous public build. For the first signed release, check against the key in the candidate. A missing signature, incorrect digest, stale tag or changed package prevents in-app installation. A fork must establish its own key and repository endpoints.
