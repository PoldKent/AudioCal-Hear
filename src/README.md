# AudioCal Hear — source

- `hear3-entry.html`: public homepage source, copied byte for byte to `../index.html` by `npm run build`.
- `hear3/`: browser ES modules and CSS shared by every page.

## Main modules

| Area | Modules |
|---|---|
| Main experience | `focus-experience.mjs`, `focus-experience.css` |
| Tone test and audio | `adaptive-discrete-exam.mjs`, `resumable-adaptive-exam.mjs`, `audio-session-controller.mjs`, `checkpointed-audio-session.mjs`, `web-audio-adapter.mjs`, `sweep-planner.mjs`, `sweep-audio-runner.mjs`, `audio-capability-preflight.mjs` |
| EQ | `reference-hearing-eq.mjs` (HearID-style, per ear), `eq-band-layouts.mjs`, `eq-edit-history.mjs`, `eq-preview-player.mjs`, `immediate-eq-result.mjs` |
| Saved results (library and editor) | `catalog-*.mjs`, `adaptive-catalog-archive.mjs`, `provisional-eq-editor.mjs`, `bounded-eq-engine.mjs`, `experimental-listening-eq.mjs`, `manual-eq-application-guide.mjs` |
| Data from the previous version | `legacy-v2-*.mjs`, `guarded-dual-archive-restore.mjs` (only read users' old stored data) |
| Privacy and diagnostics | `scoped-storage-cleanup.mjs`, `private-photo-sanitizer.mjs`, `local-diagnostics.mjs` |
| Shell | `app-i18n.mjs` (8 languages), `app-theme.mjs`, `app-shell.css`, `offline-optin.mjs` |
| Release process | `release-evidence-gate.mjs` (used by tests and `docs/hear3/release-evidence-gate.json`) |

## Maintenance commands

```sh
npm run build
npm run verify
node tools/serve.mjs
npm run test:browser
```

The runtime has no npm dependencies, server-side uploads or telemetry. Observations in dBFS must never be presented as physical dB SPL. Historical v1.x releases remain available on GitHub Releases.
