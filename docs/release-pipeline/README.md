# Secure software release pipeline

How Tech Vision GH software reaches users, and how to make each step verifiable.

## Today (verified 18 December 2026)

| Product | Where files are published | Checksum | Code signing |
| --- | --- | --- | --- |
| Kasa Screen Reader | GitHub Releases (KasaSetup-x.y.z-x64.exe) | SHA-256 published by GitHub for each file | **Not signed** |
| Chat Media Access | GitHub Releases (.nvda-addon) and the NVDA Add-on Store | SHA-256 published by GitHub | Not applicable (NVDA add-on) |
| Netwave Store Android | netwavestore.com/app | Not published | Android-signed (fingerprint not published on the page) |
| Netwave Gig Connect Android | gig.netwavesolution.net/app | Not published | Android-signed, SHA-256 signing fingerprint published |

## What the website enforces

- Downloads are only served from GitHub release files of the product's own repository. A link to any other host, or to a different repository, is refused, so a database edit cannot swap in another file.
- Draft GitHub releases are never read. Pre-releases go to the "pre-release for testers" channel and are never published automatically.
- Automatic publishing (per product) only happens for a normal release that has an installer **and** a SHA-256 checksum from GitHub.
- If GitHub cannot be reached, published information stays as it was and the failure is shown on the dashboard.
- Each download page shows the file name, size, checksum and signing status, and explains how to check the checksum with `Get-FileHash`. Users are not told to ignore security warnings.

## Recommended next steps for Kasa

1. **Get an Authenticode code-signing certificate.** An OV or EV certificate from a recognised authority, or Microsoft's Azure Trusted Signing service. Store it only as GitHub Actions secrets.
2. **Adopt the template workflow** in [windows-release.yml](windows-release.yml): clean-runner builds, dependency audit, signing with an RFC 3161 timestamp, Defender scan, `SHA256SUMS.txt`, build provenance attestation, and draft-first releases.
3. **Secure updates.** Kasa's updater should download only from `github.com/TechVisionGh/kasa-screen-reader/releases/download/` over HTTPS, verify the SHA-256 against `SHA256SUMS.txt` from the same release, and (once signed) verify the Authenticode signature and publisher name before running the installer.
4. **Protect the release branch.** Require pull requests and passing checks on `main`, enable two-factor authentication for every account with write access, and enable Dependabot alerts and secret scanning.
5. When signing is live, change the "File integrity and signing" text on the Kasa product page in the dashboard.
