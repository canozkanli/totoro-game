# The Little Prince · A walk with Moss

Walk as Nori through a riverside forest, a mountain valley and a moonlit lakeshore. Moss, a red panda spirit, tells an original eight-chapter retelling of Antoine de Saint-Exupéry’s *The Little Prince*. There are 24 fallen stars to find. You can stop anywhere to ask about the story.

![Nori and Moss on the riverside trail](docs/river.jpg)

## Play

Open [public/index.html](public/index.html) from a local copy in a modern browser. Click the play button or begin walking. All artwork, Web3.js and the story ship with the game. No package installation, wallet or account is needed for the built-in experience.

| Control | Action |
| --- | --- |
| W A S D, arrows, or tap the path | Walk. Moss follows and keeps you in reach. |
| Space | Play or pause the story |
| Q | Open Ask Moss. Choose Speak, type, or select the chapter question. |
| N | Skip to the next passage |
| C or the book title | Choose a chapter or check found stars |
| M / F | Mute / full screen where supported |
| Gear | Voice, forest sounds, reading speed and automatic walking |
| Esc | Close a panel or open settings |

The browser narrates with an installed English voice when available. Captions also work without speech. The game saves the current passage, settings and collected stars in local storage when permitted. Manual movement turns off automatic walking.

## Live voice with OpenAI Realtime

Use Node.js 22.13 or newer. No npm dependencies are needed. From the project folder, create the local configuration once.

```sh
cp .env.example .env
```

Set `OPENAI_API_KEY` in `.env` with your own API key. Keep that file private. Start the server from the same folder.

```sh
node server.mjs
```

Visit [http://127.0.0.1:4173](http://127.0.0.1:4173) and open **Ask Moss**. Check for the **Live answers** label. Select **Speak**, allow microphone access and wait for **I’m listening**. Ask a question and leave a short silence at the end. Typed questions work without microphone access. OpenAI API usage can incur charges.

The server first requests `gpt-4o-mini-realtime`. OpenAI [lists its retirement date](https://developers.openai.com/api/docs/deprecations) as January 20, 2027. If the API rejects the model as unavailable, the server tries `gpt-realtime-2.1-mini` once. Set `REALTIME_FALLBACK_MODEL=none` for strict selection, or change `REALTIME_MODEL`. The answer panel displays the model used. No API key goes into the client or the standalone export.

The server binds to IPv4 loopback. It sends the session offer and recent narration to OpenAI. The browser sends the question through [WebRTC](https://developers.openai.com/api/docs/guides/realtime-webrtc). The microphone stops at the end of your turn or when the panel closes. A fresh session handles each question. The game does not save question recordings or transcripts. After the remote audio buffer drains, narration resumes from the interrupted word where the browser supplies word boundaries, or at the start of the interrupted passage. A manually paused story stays paused.

Without a configured server, a small built-in English answer set covers common story questions. The suggested questions and typed input work offline. Voice input in this mode depends on the browser’s speech recognition service, which may send audio to its provider or require a network connection.

## Test and export

```sh
node --test
node standalone.mjs
```

Tests use in-memory server requests, simulated voice events and the real Web3.js bundle. They require no microphone, network, paid calls or credentials. The export creates `The-Little-Prince.html` with embedded art and scripts. Open it for the standalone experience. The export excludes the live voice server.

## Source

- [book.js](public/book.js) contains all 73 passages and the chapter prompts.
- [core.js](public/core.js) controls movement, the reading position and local answers. Web3.js computes a typed Keccak hash for each chapter and star. The hash determines where the star appears and identifies it in the saved collection. No blockchain transactions are made.
- [forest.js](public/forest.js) draws the scrolling landscapes, hand-painted sprite frames, lighting and particle effects on Canvas.
- [sound.js](public/sound.js) handles narration, generated forest ambience and musical cues.
- [voice.js](public/voice.js) and [server.mjs](server.mjs) coordinate voice questions and audio playback.
- [game.js](public/game.js) ties together input, controls, local storage and chapters.

Nori and Moss are original characters. The generated illustrations depict their own forest walk. The story is an abridged retelling in new words.

The unmodified [Web3.js 1.10.4 browser bundle](https://github.com/web3/web3.js/tree/3ebb811b42473efe37c1a9c5f924d3258deefc13) is included under LGPL-3.0-or-later. See [the vendor directory](public/vendor) for the license, notices, and GPL and LGPL texts.
