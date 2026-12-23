# AudioCal Hear — source

- `hear3-entry.html`: public homepage source, copied byte for byte to `../index.html` by `npm run build`.
- `hear3/`: browser ES modules and CSS shared by every page.

## Main modules

| Area | Modules |
|---|---|
| Main experience (every screen) | `focus-experience.mjs`, `focus-experience.css`, `ui-icons.mjs`, `app-i18n.mjs` (8 languages) |
| Which frequencies, how long | `test-frequency-plan.mjs`, `eq-band-layouts.mjs` |
| Opening sweep | `sweep-planner.mjs`, `sweep-audio-runner.mjs` |
| Tone test | `adaptive-discrete-exam.mjs`, `threshold-estimator.mjs`, `resumable-adaptive-exam.mjs`, `audio-session-controller.mjs`, `session-contract.mjs`, `web-audio-adapter.mjs`, `retest-control.mjs`, `audio-capability-preflight.mjs` |
| Hold test and map | `hold-tracker.mjs`, `hold-audio.mjs`, `hearing-map.mjs` |
| EQ | `reference-hearing-eq.mjs` (HearID-style, per ear), `eq-edit-history.mjs`, `eq-taste.mjs` (strength, bass, treble), `eq-apply-guide.mjs` |
| Listen and compare | `eq-preview-player.mjs`, `loudness-match.mjs` (equal loudness), `blind-comparison.mjs` (blind A/B) |
| The device's own sound | `headphone-models.mjs`, `own-headphone-models.mjs`, `hearing-baseline.mjs`, `acoustic-response.mjs` |
| Microphone | `microphone-choice.mjs`, `ambient-noise-meter.mjs` |
| Stored in the browser | `adaptive-progress-store.mjs` and `local-checkpoint-store.mjs` (unfinished tone test), `finished-test-store.mjs` (last finished test), `my-eq-store.mjs` («Mis EQ»), `clear-hear-data.mjs` |
| Release process | `release-evidence-gate.mjs` (used by tests and `docs/hear3/release-evidence-gate.json`) |

## Maintenance commands

```sh
npm run build
npm run verify
node tools/serve.mjs
npm run test:browser
```

The runtime has no npm dependencies, server-side uploads or telemetry. Observations in dBFS must never be presented as physical dB SPL. Historical v1.x releases remain available on GitHub Releases.
