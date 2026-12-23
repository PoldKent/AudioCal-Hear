# AudioCal Hear 3 — Privacy and local data

**English** · [Español](PRIVACY.es.md) · Reviewed 23 December 2026.

## Overview

Hear 3 is an **experimental** static audio-personalization web app hosted on GitHub Pages. Its main test requires no account, login, microphone or music file. The app source does not include an app-operated analytics service or a profile/response upload API. Requests made to GitHub for hosting are governed by GitHub's independent policies.

## What the browser stores, and when

- **Automatic in-progress recovery:** during the sweep and individual tones, Hear may maintain a checkpoint in your browser's local storage (falling back to tab-session storage when needed). This can include your declared device/EQ format, tone frequencies and digital levels, responses, recovery state, an immutable audit of retired answers and **“Too loud”** reports bound to verified tones. It allows a test to resume **without autoplay**. The checkpoint can exist before you choose to save a final EQ.
- **Last finished test:** when you complete a test, Hear keeps its measurements in this browser so “See my last result” can open it again: the estimated digital level per frequency and ear, the map points, the counts of the control trials, the device type and, if you measured your speakers, their response. It contains no audio. Only one is kept: the next one replaces it, and it is deleted with “New test” on the result or with “Delete my data from this browser”.
- **My EQs (optional):** only when you press “Save to My EQs” does Hear store, in this browser, the name you choose, the device type, and the curve's frequencies and values. Your tone answers are not stored there. Results saved with earlier versions appear in “My EQs” without changing the original copy.
- **Preferences:** language, theme, device category and band layout can be remembered in the browser. Legacy loudness marks may remain in tab-session storage until cleared.
- **Hearing baseline and own models (optional):** only if you press “Save as my hearing baseline” or “Save model” does Hear store, in this browser, your hearing deviations per frequency, or the estimated correction of a headphone under the name you choose. Your tone answers are not stored. “Delete my data from this browser” removes them.
- **Microphone (optional):** only if you press “Measure noise”, “Measure your speakers with the microphone” or enable “Watch the noise” does the browser ask for microphone permission. Sound is analysed in memory (levels per band) and never recorded, stored or sent. The microphone closes when the measurement ends, when the test stops or when you leave.
- **Offline copy retired:** if you enabled offline use in an earlier version, Hear removes that copy automatically the next time you open the page.

Browser storage is not encrypted.

## Exporting, retention and deletion

You can delete a saved EQ from “My EQs”, or discard an incomplete test with the start-over option.

Under “Help and data”, **“Delete my data from this browser”** removes, after a confirmation, everything AudioCal Hear stored here (My EQs, the last test, unfinished tests, preferences and data from earlier versions). It only deletes Hear's data and never touches what other sites store. It cannot erase copies on other devices or browsers, or hosting records. **Close other Hear tabs** before deleting to prevent another tab from writing data again.

If the browser clears the site's data, your saved EQs disappear. Anyone with access to your device could see them.

## What Hear does NOT measure or transmit

Digital test tones measured in dBFS are **not acoustic dB SPL measurements**. Subjective answers and the resulting EQ are not clinical results or medical records. The app does not automatically configure third-party equalizers or control your device's physical volume. Legacy microphone features and music A/B workflows are not part of Hear 3's primary exam.

GitHub Pages may process hosting requests, IP addresses and technical data independently under [GitHub's privacy statement](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement). Hear's local deletion controls cannot remove those provider records.

## Contact

For privacy questions, request a private contact route via the [GitHub project](https://github.com/PoldKent/AudioCal-Hear). Never post personal hearing responses, photos, backup files or sensitive contact details in public issues.

Any future cloud sync, accounts, outside services or acoustic measurement features would require further privacy and security review before activation.
