# The Little Prince · A walk with Totoro

Walk through a 3D forest as Mei. Totoro carries a basket of sunflowers and narrates an eight-chapter Turkish retelling of Antoine de Saint-Exupéry’s *The Little Prince* (**Küçük Prens**). The trail winds past hydrangeas, stone lanterns and a river, moving from daylight through sunset to a moonlit walk. Find 24 stars and stop anywhere to ask Totoro about the story.

![Mei and Totoro by the forest bridge, rendered from the 3D game](docs/river.jpg)

## Play

Use a WebGL 2 browser with graphics acceleration enabled. On a Mac, open **Start-Live-Voice.command** for the live version. For the built-in version, run `node server.mjs` and open [the local game](http://127.0.0.1:4173). To play without a server, run `node standalone.mjs` once and open **Totoro-3D.html**. This packs the textures into the page so browsers can use them from disk.

Use Node.js 22.13 or newer for the server and export. The game includes all dependencies and needs no package installation, wallet or blockchain connection.

| Control | Action |
| --- | --- |
| W A S D or arrows | Walk relative to the camera. W follows the bends until you turn the camera yourself. |
| Shift | Run. Mei slows at the edge of Totoro’s reach. |
| Click or tap the ground | Walk towards that spot |
| Drag on the scene | Orbit Mei and look up or down |
| Scroll | Zoom |
| R or double-tap | Return to the trailing view down the path |
| Space | Play or pause the story |
| Q | Open **Totoro’ya sor**. Choose **Konuş**, type, or select the chapter question. |
| N | Skip to the next passage |
| C or the book title | Choose a chapter or check found stars |
| M / F | Mute / full screen where supported |
| Gear | Voice, forest sounds, reading speed and automatic walking |
| Esc | Close a panel or open settings |

The game requests Turkish speech (tr-TR) and prefers an installed Turkish voice. If speech is unavailable, the story continues with Turkish captions. To hear narration, make sure **Türkçe sesli anlatım** is checked, the game is unmuted and your browser has a Turkish system voice. The game saves the current passage, settings and collected stars in local storage when permitted. Use the same browser and local address to retain progress from the earlier version. Manual movement turns off automatic walking.

## Live voice with OpenAI Realtime

1. On macOS, double-click **Start-Live-Voice.command** in the project folder. On other platforms, run `node live.mjs` from the project directory using Node.js 22.13 or newer. There are no dependencies to install.
2. If prompted, enter your [OpenAI API key](https://platform.openai.com/api-keys) in Terminal and press Return. Input stays hidden. The launcher keeps this key in memory for this session only. OpenAI API usage may incur charges.
3. Keep the terminal open. The Mac launcher opens the game in your browser. On other platforms, open the local address printed in the terminal. The game checks the Realtime connection without turning on the microphone or requesting a generated answer.
4. Once **Bağlandı** appears, choose **Konuş** and allow microphone access. Wait for **Seni dinliyorum**, ask about the story in Turkish, then pause briefly. You can also type or choose a sample question. Close the panel to start the story and press **Q** to interrupt it later.
5. Press **Control-C** in the terminal to stop the server. Relaunch to enter a different key.

If the voice check fails, the panel shows a short diagnostic and lets you retry or select built-in answers explicitly. When the default port is busy the launcher uses another local port. Open the address printed by that launcher. The separate standalone HTML file does not connect to the server.

### Optional persistent configuration

The launcher also reads `OPENAI_API_KEY` from the environment or a local `.env` file. To configure the project manually, copy `.env.example` to `.env` and enter the key there. Keep this plaintext file private. It is ignored by Git. Run `node server.mjs` and visit [http://127.0.0.1:4173](http://127.0.0.1:4173). Open **Totoro’ya sor** and choose **Bağlantıyı denetle** to test without speaking.

Live questions receive spoken answers in Turkish. The server first requests `gpt-4o-mini-realtime`. OpenAI [lists its retirement date](https://developers.openai.com/api/docs/deprecations) as January 20, 2027. If the API rejects the model as unavailable, the server tries `gpt-realtime-2.1-mini` once. Set `REALTIME_FALLBACK_MODEL=none` for strict selection, or change `REALTIME_MODEL`. The answer panel displays the model used. No API key goes into the client or the standalone export.

The server binds to IPv4 loopback. It sends the session offer and recent narration to OpenAI. The browser sends the question through [WebRTC](https://developers.openai.com/api/docs/guides/realtime-webrtc). The microphone stops at the end of your turn or when the panel closes. A fresh session handles each question. The game does not save question recordings or transcripts. After the remote audio buffer drains, narration resumes from the interrupted word where the browser supplies word boundaries, or at the start of the interrupted passage. A manually paused story stays paused.

Without a configured server, a small built-in Turkish answer set covers common story questions. The suggested questions and typed input work offline. Voice input in this mode depends on the browser’s speech recognition service, which may send audio to its provider or require a network connection.

## Test and export

```sh
node --test
node standalone.mjs
```

Tests exercise the movement constraints, Web3 world generation, mesh geometry, camera, saved star IDs, bundled game, story playback and simulated voice sessions. They need no microphone, network, paid calls or credentials. The exported `Totoro-3D.html` contains the art and browser scripts and excludes the live voice server.

## Source

- [book.js](public/book.js) contains all 73 passages and the chapter prompts.
- [core.js](public/core.js) controls movement, reading position and local answers. Web3.js hashes each section number to seed the forest layout, and hashes chapter and star indices to determine star positions and persistent IDs.
- [mesh.js](public/mesh.js) and [characters.js](public/characters.js) build the articulated models in local joint coordinates. Both actors have full 3D geometry.
- [landscape.js](public/landscape.js) builds sections of the trail, river, bridges, gates and vegetation as the player moves.
- [forest.js](public/forest.js) implements the third-person camera, ground picking, scene streaming and WebGL 2 drawing. [shaders.js](public/shaders.js) provides cel shading, textured terrain, moving foliage, water, stars and atmospheric lighting.
- [sound.js](public/sound.js) handles narration, generated forest ambience and musical cues.
- [voice.js](public/voice.js) and [server.mjs](server.mjs) coordinate voice questions and audio playback.
- [game.js](public/game.js) ties together input, controls, local storage and chapters.

The models and portraits adapt the supplied Totoro and Mei references for this fan project. The landscape textures and portraits were generated for this game. The game uses custom meshes and an abridged retelling in new words.

The unmodified [Web3.js 1.10.4 browser bundle](https://github.com/web3/web3.js/tree/3ebb811b42473efe37c1a9c5f924d3258deefc13) is included under LGPL-3.0-or-later. See [the vendor directory](public/vendor) for the license, notices, and GPL and LGPL texts.
