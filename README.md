# Gamarjoba

An offline, audio-first web app for understanding everyday spoken Georgian at a family table. It installs on an iPhone from Safari and then works with no connection.

- 339 words and phrases in 50 packs of 5 to 8. The first 16 packs are the essential 100.
- 14 two-person conversations and a branching family dinner in 6 scenes.
- Nine ways to practise: Sound recognition, Conversation detective, Family dinner, Word sprint, Match it, Sentence builder, Flashcards, Mistake rescue, Listening workout.
- Spaced repetition that keeps hearing, reading and saying a word apart.
- Flight mode, from 5 minutes to 4 hours, with resume.
- No account, no tracking, no server. Progress stays on the phone.

## Install on an iPhone

Do this on Wi-Fi, before travelling.

1. Open the app's address in **Safari**, not in a private tab.
2. Tap **Share**, then **Add to Home Screen**, then **Add**.
3. Open **Gamarjoba from the Home Screen**. Safari and the installed app keep separate storage, so download inside the installed app.
4. Tap **Get offline**, then **Download everything** (about 11 MB). Keep the screen open until it says **Ready for the flight**.

### Test it before you fly

1. Switch on airplane mode and switch off Wi-Fi.
2. Close the app fully: swipe up from the bottom of the screen, then swipe the app away.
3. Open it again. The top of the home screen should say **Offline ready**.
4. Play a few words and start a mission.

"Ready" is shown only after every file has been read back from storage and its SHA-256 fingerprint matches the build.

## Develop

Needs Node 22 or later and `ffmpeg`. There are no npm dependencies.

```
npm run check         # curriculum structure and source coverage, rewrites curriculum/REVIEW.md
npm run audio         # generate missing recordings
npm run audio:verify  # check every recording
npm run build         # write dist/, stops if any recording is missing or wrong
npm run serve         # http://localhost:8080
npm test              # learning logic
npm run test:e2e      # browser tests on the real build, needs Playwright
```

| Folder | Contents |
|---|---|
| `curriculum/` | Words, dialogues, dinner scenes, pronunciation guide, sources |
| `scripts/` | Audio generation (`providers/`), verification, build |
| `src/js/` | `srs.js` and `queue.js` hold the learning logic, `offline.js` the downloads, `steps/` the exercises, `screens/` the pages |
| `audio/` | Generated recordings and `ledger.json`, which records the text, voice and fingerprint of each |

To edit content, change `curriculum/`, then run `npm run audio` and `npm run build`. A recording's file name is derived from its exact text, so changed text always gets a new recording.

## Generating the audio

`audio.config.json` says which engine speaks. All Georgian speech is generated from Georgian script. If something is missing the scripts stop with an error. They never substitute silence or another language.

**Piper (in use).** Runs locally, no account.

```
pip install piper-tts
export PIPER_PYTHON=python3
export PIPER_VOICES=/path/to/voices   # ka_GE-natia-medium and en_GB-alba-medium, each .onnx and .onnx.json
npm run audio
```

**Azure Speech, Eka and Giorgi.** Needs a Speech resource. The free F0 tier is enough, and the script keeps to its 20 requests a minute, so a full run takes about 80 minutes. It can be stopped and resumed. This path has not been run yet, because no key was available.

```
cp audio.config.azure.json audio.config.json
export AZURE_SPEECH_KEY=...           # never commit it
export AZURE_SPEECH_REGION=westeurope
npm run audio && npm run build
```

`audio:verify` checks that each file exists, was generated for exactly the text it is attached to, is unchanged since then, decodes, is audible, and has a plausible length.

As a separate one-time check on 27 December 2026, all 755 Georgian recordings were transcribed by an independent speech recogniser (Omnilingual ASR) that was not told the language or the text. Compared by sound, the median match was 100% for sentences and 89% for short words. The weakest short words were recorded again and the clearest take was kept. Very short words such as *k'i* remain hard for a recogniser to confirm.

## Publish

Every push to `main` runs `.github/workflows/pages.yml`, which tests, builds and publishes to GitHub Pages. Under **Settings > Pages**, the source must be **GitHub Actions**. Any static host with HTTPS also works: upload the contents of `dist/`.

## Known limits

- **One voice.** Piper offers a single Georgian voice, a woman's. She speaks every character, including the men. Two voices need Azure.
- **Computer speech.** It is not a recording of a native speaker, and stress or intonation can be off.
- **Slow playback** plays the same recording at 68% speed with the pitch kept. It is not a separate slow recording.
- **Not reviewed by a native speaker.** `curriculum/sources.mjs` lists pages that were actually read. Entries not matched to one are listed in `curriculum/REVIEW.md`. Conversations and most examples are original writing.
- **Tested in Chromium only**, at iPhone sizes. It has not been tested on a real iPhone. Hands-free mode with the screen locked is the part most likely to behave differently there.
- **No vibration on iPhone.** Safari does not offer it to web apps.
- **Storage.** The app asks the phone to keep its data, but iOS may clear it if space runs out. Use **Me > Save a backup of my progress**.
- **Sentence builder** accepts the order you heard. Georgian word order is flexible, so other orders can also be correct.

## Credits and licences

- Georgian voice: Natia, copyright 2013-2018 Beqa Gozalishvili, Olga Yakovleva, Vladimer Urdulashvili (RHVoice project), used through a Piper model. [Its licence](https://github.com/RHVoice/RHVoice/blob/master/doc/en/License.md) allows free **personal use by individuals only**. Do not use the recordings in `audio/` in a product or for an organisation.
- English voice: Piper `en_GB-alba-medium`, dataset licensed CC BY 4.0.
- Fonts: Bricolage Grotesque, Figtree and Noto Sans Georgian, SIL Open Font License. Licence texts are in `src/fonts/`.
