# Redliner Studio

A browser editor for Redliner Workshop logic. This community tool works on local copies of your files. Import and export run locally. You can optionally load Roblox previews for asset IDs. The optional AI tools let you choose what context to share.

Provider logos come from [Lobe Icons](https://github.com/lobehub/lobe-icons) under the [MIT license](assets/lobe-icons-license.txt). The marks belong to their respective owners.

## Open or publish

Double-click `index.html` after extracting this folder. Keep `assets/`, `js/` and `style.css` next to it. A recent desktop version of Edge or Chrome with JavaScript and WebAssembly enabled is recommended. No build command, backend or API key is required.

For GitHub Pages, upload the **contents** of the ZIP to the root of your repository. In the repository’s **Settings → Pages**, choose **Deploy from a branch**, select your publishing branch and **/ (root)**, then save. The site uses relative paths and works under a repository subfolder. Keep private map exports outside the public repository.

The separately supplied, self-contained `index.html` is an alternative for a single-file upload. Use either distribution. You can publish the single file alone under the name `index.html`.

## Roblox asset previews

When importing RLW1 or JSON, check **Load Roblox previews with this project**. For a project already open, use **R → Roblox assets → Load previews**. The picture icon beside Export opens the same list. Search by name, type, usage or ID. Choose a usage to jump to the corresponding HUD layer, Build object or logic node. **Automatically load previews** remembers the choice in this browser. **Turn off** cancels requests and clears this session’s previews.

- **UI and Run → Scene** show assigned images. Select an image layer to pick another library image or enter an ID. Display options include fit, stretch, crop, tint and transparency. A new ID creates a project image entry. Unassigned entries appear in the Assets list too.
- **Build** shows decals and textures. For meshes, public previews appear as a flat thumbnail in a selectable box. Select a mesh in Assets and choose **Link .obj or .mesh** to see a real static shape. Drag in the preview to rotate it or use the arrow keys. WebGL is required for 3D. You can also link a local PNG, JPEG or WebP to an image ID. Linked files are temporary, stay in the tab and are never included in exports.
- Other recognized references, including sounds and animations, can have a public thumbnail and an ID. This viewer does not play them. Private, blocked or missing images may be unavailable. Retry missing items after a temporary error. Large maps start with up to 96 IDs. Select other entries to load them.
- The editor follows `c:` references to `hud.images[].asset` and `hud.sounds[].asset`, reads `tex` on decals, and recognizes direct asset fields, `rbxassetid://`, asset-type `rbxthumb://` and common Roblox URLs. It keeps ordinary block, screen and node IDs separate. Mesh field spellings such as `mid`, `mesh` and `meshId` are inferred. The default new mesh ID field is `mesh`. Raw property names in existing maps are retained. A thumbnail may have different cropping, resolution or proportions from the original.

### Privacy and local 3D access

The website and standalone HTML use [RoProxy](https://devforum.roblox.com/t/1508367) for public ID lookups because browser code on GitHub Pages cannot read Roblox’s thumbnail API directly. This third party receives requested asset IDs and network metadata. The editor downloads images from Roblox’s CDN. Preview requests omit credentials, project files and names. The service can be unavailable. Leave this option off for sensitive projects.

To skip the relay, extract [Workshop Assets](https://macetrap.github.io/workshop/Workshop-Assets.zip), install [Node.js 20+](https://nodejs.org/) if needed, and open **Start Assets.cmd**. Import the project there. It uses the official [Roblox thumbnails API](https://create.roblox.com/docs/cloud/reference/features/thumbnails) without a key. Updated local ChatGPT and Workshop AI launchers also use Roblox directly for public thumbnails. Each launcher has separate browser storage.

For authorized mesh downloads, open **Start 3D.cmd** instead (`node workshop-assets.mjs --key` in a terminal). The optional hidden prompt accepts a [Roblox Open Cloud key](https://create.roblox.com/docs/cloud/auth/api-keys) with [Asset Delivery access](https://devforum.roblox.com/t/3574403) for your permitted assets. Use a dedicated, limited key. Never paste cookies or credentials into the project, chat or website. The launcher keeps the key in memory and listens only on 127.0.0.1 port 48775. Keep the launch link private. Choose a mesh in Assets and click **Load 3D by ID**. The launcher sends the key only to Roblox’s asset delivery API. Close the launcher when finished.

This supports static OBJ geometry and common [Roblox FileMesh layouts](https://devforum.roblox.com/t/326114) through version 7, with the highest detail level, UVs and normals where available. Mesh previews fit the saved size. Rigging, animations, external OBJ material files and Roblox model containers are unsupported. Preview files are limited to 12 MiB, images to 16 megapixels and mesh buffers to 300,000 vertices and 300,000 faces. A successful preview does not grant permission to use an asset in a game.


## Use a ChatGPT plan in the local editor

1. On Windows, extract [Workshop for ChatGPT](https://macetrap.github.io/workshop/Workshop-ChatGPT.zip). You need [Node.js 20 or later](https://nodejs.org/). Keep the files together.
2. Double-click **Start ChatGPT.cmd**. Leave its window open. The local editor opens in your browser. On macOS or Linux, run `node workshop-chatgpt.mjs` and open the private local link it prints.
3. Choose **Continue with ChatGPT**, sign in on OpenAI’s page and allow plan usage. Return to the editor to chat, review edits and undo changes. Your account supplies the model list. Choose **••• → Sign out** to switch accounts.

This local edition uses [Sign in with ChatGPT](https://developers.openai.com/siwc/token-sharing-open-source) for eligible accounts. Requests use your ChatGPT allowance or credits. [Manage usage](https://chatgpt.com/settings/usage). The sign-in flow never falls back to API billing. Its local server listens only on 127.0.0.1 port 48774. Do not share its launch link. OpenAI tokens remain in memory in the launcher. Sign out before closing it to revoke the session. The next launch requires sign-in. Only registration metadata (host ID, client ID, hashed account identifier, number and welcome status) stays on disk in %LOCALAPPDATA%\RedlinerStudio on Windows. Each launch has a separate temporary local session handle in the browser tab.

The local ChatGPT editor asks for a brief update on complex tasks or when you ask for a message first. Updates depend on the model. **ChatGPT update** shows its progress notes. **Draft reply** shows the opening summary as it arrives. Neither can apply edits. Only a completed proposal can be reviewed.

The timer tracks elapsed time. **Last update** measures time since a recognized response event from ChatGPT. Connection keep-alives do not count. The character count includes edit data. A quiet connection cannot tell you whether the model is still working. Workshop does not display private reasoning. Restart the launcher after installing an update.

Workshop stops a request after four minutes without incoming data from ChatGPT or 30 minutes total. Use the square Stop button to cancel sooner. Only complete replies can offer edits for review. Workshop leaves a failed request in the message box if you haven't typed a new one and never retries automatically. For large projects, ask for a plan and work through one step at a time. The separate API-key mode waits up to ten minutes.

Local and hosted versions have separate autosaves. Export your project from one and import it in the other to move a map. The public GitHub Pages editor offers a download and separate API-key mode. ChatGPT plan requests run only in the local edition.

## Digit Lab

### Digit Lab 3 for Roblox

[Play Digit Lab 3 in Studio](https://macetrap.github.io/workshop/?example=digits-keys-3) or choose **R → Open Digit Lab · Roblox keys → Run**. This version has its own draft. Your regular project and earlier example drafts stay separate.

For Redliner, open [Digit-Lab-3.txt](https://macetrap.github.io/workshop/Digit-Lab-3.txt), copy the entire `RLW1:` line and import it into an empty test map. Keep your original code until you have checked the in-game export.

1. Select **Play** and check that the title reads **DIGIT LAB 3**. Press **Y**. A sample 7 should appear and the model should read it as 7.
2. Press **L**. All 28 rows should immediately have the same width again. Press **Y** once more to try a second read.
3. Press **L** again. Once the pad is empty, tap **J**, hold **G** to draw a straight line down, release it, then press **K**. Expect a 1.

| Key | Action |
| --- | --- |
| T / F / G / H | Move up / left / down / right. Tap for one cell or hold to repeat. |
| J | Put the pen down and mark the current cell. Tap again to move without drawing. |
| U | Toggle the eraser. |
| K | Lift the pen and read. Press again to retry a stalled read. |
| L | Cancel a read, clear the pad and return the cursor to its starting position. |
| Y | Replace your drawing with a sample and classify it. |

The square cursor shows which cell you are on. The small hollow circles are blank and the filled circles are ink. Draw one large digit at a time. The controls also accept taps and clicks when available. The bars show scores relative to the highest score.

### Import and export checks

The original mouse project lost layers after the first 80 on one HUD screen. The first keyboard project lost logic after node 1,500 across all graphs. Its game export also failed with “Couldn't pack this map.” The exact packing constraint is unknown.

In a Digit Lab 2 recording, Clear left 20 circles per row (60 UTF-8 bytes) and the cursor row showed `###`. Walking through the rows restored all 28 circles. Digit Lab 3 builds the display from short text variables for drawing, Clear and the sample. Its longest SET TEXT setting is 38 bytes. The exact text limit may vary.

Studio warns about those observed risks and preserves the original data. **Export → Review** locates the first risky node. Older Digit Lab exports offer **Download Digit Lab 3** as a separate example. Your edits stay in your original project. For edited maps up to 1 MiB, Studio also tries denser compression when the first compressed frame exceeds 8 KiB. It verifies the result before export.

### How the keyboard network runs

Digit Lab 3 uses 1,300 nodes in nine graphs, 72 HUD elements and 99 variables. Two 14-bit numbers hold each of the 28 rows. The reader measures the ink again after each edit and centers a copy by up to six pixels per axis. Each 2 × 2 area becomes one of 196 inputs. A sparse network with 18 hidden units and 10 outputs uses integer weights and at most three levels of arithmetic. All inference runs in Workshop nodes. The sample follows the same path as a drawing.

Studio tests cover importing, editing, re-exporting, drawing and erasing every cell, repeated Clear and retrying interrupted operations. Roblox Studio measured identical row widths for blank, filled, mixed and cursor rows at six text sizes. A fresh in-game Redliner import and re-export are still unverified.

### Browser drawing edition

[Run the original mouse and touch version](https://macetrap.github.io/workshop/?example=digits) or choose **R → Open Digit Lab → Run**. Draw with a mouse, pen or finger. Select **Read Digit**, then **Clear**. Trace opens the graph inspector. Stop returns to the editor. Use Projects to keep a named copy.

The original uses 784 HUD buttons and 39 other layers. A button named with the `Brush_` prefix fires its ordinary click event when a stroke crosses it in Studio. Redliner cut this project off after the first 41 drawing buttons in the recorded test. For Roblox use the separate keyboard edition. Export offers the unmodified keyboard example alongside the original project. It will not convert edits from one edition into the other.

### Model data and testing

Both editions use [MNIST](https://keras.io/api/datasets/mnist/) by Yann LeCun, Corinna Cortes and Christopher J.C. Burges, with thinned strokes, affine augmentation and generated handwriting examples. The keyboard model also trains on angular strokes and flat-ended 1s. Example drawings informed model selection.

| Evaluation set, 10,000 images each | Digit Lab 2 | Digit Lab 3 |
| --- | ---: | ---: |
| Generated keyboard strokes with stair-step diagonals | 79.04% | 93.60% |
| Generated block digits | 42.67% | 91.42% |
| Generated digital-style digits | 36.17% | 87.16% |
| MNIST test images | 90.92% | 89.69% |

The generated sets used fresh random seeds. They measure performance on simulated shapes. Individual drawings vary. The exported Digit Lab 3 network agreed with the independent classifier on all 10,000 MNIST predictions in the Studio simulator. Those images were thresholded at 90/255 and pooled over 2 × 2 cells. The larger browser model with 160 and 80 hidden units got 9,719 right. The dataset, example and weights are shared under [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/). No raw test images are bundled.

## Save and open projects

Choose **Projects** (folder beside Import, also in the R menu). Give the current draft a name and select **Save project**. Workshop autosaves later edits to this named project. **Save As** starts a separate copy. The name in the library is separate from the name inside the Redliner map, so organizing a library does not change exported map data.

Use **Open** to switch projects, **Rename** to change a library name, or **Delete** to remove a save after confirmation. Deleting the current save leaves its map open as a draft. **New project** and **Import** start a separate draft. The library keeps the complete map, selected graph and graph view. Chat messages, credentials and undo history are excluded. If another tab has changed a save, use **Save As** to keep both copies.

Projects live in this browser profile on this device. The hosted editor, local ChatGPT launcher and offline files have separate storage. Private browsing, clearing site data or browser storage limits can remove saves. Use **Download JSON** for backups or to move projects between devices. **Ctrl+S** still opens Redliner export.

## Build by dragging

Open **Build** and select a part. Use **+ Object** in the bottom toolbar to choose a shape and click in the scene to place it. **Quick Add** in the list places an object near the center of the view.

| Tool | Control |
| --- | --- |
| Select | 1, then click the part |
| Move | 2, then drag the part across the horizontal plane or drag a colored arrow along one axis |
| Resize | 3, then drag a square handle. The opposite face stays fixed |
| Rotate | 4, then drag a colored ring |
| Snap | Choose a grid step in studs or an angle in degrees. Hold Alt to move freely |
| Camera | Space + drag to orbit, right-drag to pan, wheel to zoom |
| Frame | F for the selection, Home for the whole scene |
| Cancel / undo | Escape during a drag, Ctrl+Z after release |

Red, green and blue represent the part’s local X, Y and Z axes. The center grip moves on the horizontal world plane. Orbit if a handle points straight at the camera. Without WebGL the editor offers a top view with horizontal controls and Y rotation. Numeric fields remain available.

## Chat size and project access

Drag the header to move chat. Drag an edge or corner to resize it. Double-click a resize handle to reset the dimensions. The bottom-right handle also supports arrow keys and Enter. The browser remembers the size locally.

Choose **Entire project + tests** to send the project, including all graphs, UI, game data and project checks. This also allows preview results to be included in subsequent messages. Large projects may exceed the request limit. Choose a smaller scope if needed. **Selection only** can share a selected UI element, part or nodes. **Inspect** displays the next project context before you send.

## Floating AI chat

Click **AI**, select **ChatGPT** (OpenAI), **Claude** (Anthropic), **Gemini** (Google AI Studio) or **DeepSeek**, then paste the matching API key in the password field and choose **Start Chat**. The first message checks the key. Use the model name next to Send to switch models or enter a custom model ID. Select a reasoning level where supported, then choose **Done**. Auto uses the provider default. Higher effort can take longer and cost more. Changing models preserves the conversation. **Load from API** requests the selected provider’s model list with your key and sends no project data. The list filters out common non-chat models. API access and JSON support vary by model. Use **Show presets** to return to the built-in list. Use **•••** to start a new conversation or disconnect. Choose **Disconnect** to clear the conversation and switch providers. Drag the header to move the chat, minimize with **−**, or hide with **×** and reopen with **AI**. Enter sends a message. Shift+Enter starts a new line. The local companion still opens its own panel when paired. Choose **AI Chat** there to use a separate browser key.

This opt-in mode sends requests directly to the selected provider and uses API billing. There is no automatic fallback to another provider. Chat subscriptions do not supply an API key. The key is kept in this tab’s memory, cleared on disconnect or reload, and excluded from saved projects. Scripts or extensions with page access can read browser secrets. [OpenAI recommends keeping keys off the client](https://help.openai.com/en/articles/5112595-best-practices-for-api-key-safety). For stronger isolation, use the companion under **More options**. Never put keys in a message. Prompts include recent conversation turns, the edit catalog and the current context. Select **Inspect** to see the project excerpt. Changing context clears conversation history.

**Auto-accept edits** is off by default. Turn it on below the message box to apply validated batches from new messages in this chat. This works with the local ChatGPT launcher and all four API-key providers. Turn it off while waiting to keep the pending reply in review. Starting a new chat, changing context, opening a different project, disconnecting or reloading resets the switch.

Removals, new project warnings, failed preview tests and edits that arrive while the editor is busy still require review. Stale or invalid proposals are rejected. Use **Undo** below the reply to reverse the latest automatically applied batch, or use the editor’s undo history. Pasted edits and external agent proposals still require manual approval.

## AI editing

Click **AI → More options → Try sample edit** to review a launch pad with working node connections. Expand a change to inspect its data. **Apply** commits the batch in one undo step. The AI can create and edit HUD screens, buttons and other elements, wire events and actions, configure parts and transforms, manage variables and bounds, edit project and world settings, and change teams, roles, round flow, goals and systems. It uses typed operations with named references. Some Redliner details such as new role metadata and spawn assignments are inferred. Removals require a separate check. The editor only accepts declarative JSON edits and never runs generated scripts.

For targeted edits, select a part and choose **Edit with AI**, or right-click selected nodes and choose **Edit selection with AI**. Check the context selector before sharing a prompt. The default shares an excerpt of the graph, nearby parts, UI, variable values, project checks and common world and game settings. Select a UI element and choose **Ask AI about element** for targeted changes. **Inspect prompt** shows the exact request. **No project data** sends the guide and your instructions alone. Do not include secrets.

### Testing proposals

Ask chat to test a change or run a test without editing. The single-player preview runs on a separate project copy. It can trigger events, send key presses and clicks, advance timers, answer prompts, and check UI, variable, part and player state. A test is limited to 40 steps and 30 simulated seconds. Read the results and any warnings before applying. This does not connect to Roblox or verify multiplayer or unsupported effects. With **Entire project + tests**, the next chat turn can use the results. No extra model request is made automatically.

The chat cannot run arbitrary generated code, operate browser dialogs, approve its own changes or directly publish maps.

### Use the local Windows launcher

1. Start Ollama with an installed chat model. This launcher uses Node.js 20 or newer.
2. Extract [Workshop-AI.zip](https://macetrap.github.io/workshop/Workshop-AI.zip) and double-click **Start Workshop AI.cmd**. Leave the terminal open.
3. In the local editor, choose **AI**, describe a change and click **Generate edit**. The launcher prefers qwen3:4b-instruct when installed. Use the manual command below to choose another model.
4. To edit your existing GitHub Pages draft, keep that page open and use **AI → More options → Connect** there with the temporary pairing code printed in the terminal. The local editor and GitHub Pages have separate browser drafts. Import a project JSON or RLW1 code to transfer a map.
5. Stop the companion with Ctrl+C. Disconnect in the Connect tab to forget the pairing in that tab.

The first model load can take a few minutes. The compact Ollama catalog is faster. Enable **Full catalog** for less common nodes. If a plan fails validation, change the request, edit the JSON or ask the same model to fix its proposal.

### Use an API key or choose a local model

Download [workshop-ai.mjs](https://macetrap.github.io/workshop/workshop-ai.mjs) and open a terminal in its folder. For OpenAI, run `node workshop-ai.mjs` and enter the key in the hidden terminal prompt. It also accepts OPENAI_API_KEY from the process environment. To select a model explicitly, run `node workshop-ai.mjs openai gpt-5-mini` or `node workshop-ai.mjs ollama MODEL`. Replace MODEL with an installed Ollama model name.

In the [hosted editor](https://macetrap.github.io/workshop/), open **AI → More options → Connect** and paste only the pairing code. Keep this temporary code private. Allow loopback access if prompted. If access is blocked, use the bundled editor at `http://127.0.0.1:48773/` from a full download. The bridge accepts requests from this local origin and `https://macetrap.github.io` only. Other site owners need to set their own trusted origin in the bridge.

OpenAI requests send the prompt to OpenAI and can incur API charges, including **Retry**. The bridge sets `store: false` and keeps the provider key out of the project, browser and public source. The Ollama adapter requests the service at `127.0.0.1:11434`. Choose a locally installed model for local inference. See [API key safety](https://help.openai.com/en/articles/5112595-best-practices-for-api-key-safety), [OpenAI JSON mode](https://developers.openai.com/api/docs/guides/structured-outputs) and the [Ollama chat API](https://docs.ollama.com/api/chat).

### Use another chat or an agent

- **Copy to any AI chat** copies the request, context and edit guide. Paste them into the chat, then bring its reply to **Paste JSON → Review edits**. No key is required by Studio.
- **On-device browser AI** uses the [Prompt API](https://developer.chrome.com/docs/ai/prompt-api) where available. Your browser may need a model download.
- **Connect → Enable agents** exposes `window.RedlinerStudio.read()`, `guide()` and `propose({summary, ops})` for this tab. Supported browsers also receive [WebMCP tools](https://developer.chrome.com/docs/modern-web-guidance/guides/webmcp/agentic-javascript-tools) named `redliner_read`, `redliner_guide` and `redliner_propose`. With **Entire project + tests**, agents also have `test({ops, tests})` and `redliner_test` for isolated preview checks. The user applies changes. Disable access from Connect, reload, or open another project to end the session.

A short example for **Paste JSON** follows.

```json
{
  "summary": "Create a staircase",
  "ops": [
    {"op":"addPart","name":"Step","type":"part","position":[5,402,28],"size":[6,2,4],"color":"5087EF","count":5,"step":[0,2,-4]}
  ]
}
```


## First run

Click **Run → Scene** in the Pulse Gate example. Press **E** three times, leaving at least half a second between presses. The score reaches three, the YES output sends a message and the gate rises. Switch to **Logic** in the preview panel to see the active nodes. **Stop** discards runtime state.

Click the **R** menu for a blank project, a rename, a saved JSON copy or the demo. **Presets** inserts example chains or opens a separate reference graph with all 138 observed node types. A blank project contains a basic floor and spawn.

## Work with a Workshop map

1. Keep a backup of the original. Drop a text export on the page, click **Import**, or paste a full `RLW1:` code. Studio JSON and decoded map JSON can also be opened.
2. Use the graph name next to the tabs to switch between world, block and group logic. The first nonempty graph opens automatically. **Build** lets you select a block and open its graph. **UI** manages HUD targets and **Game** edits common rules.
3. Add nodes from **+ Node**, Tab or a right-click on the grid. Drag an output dot to a node’s input, or release on empty space to create a connected node. Click a wire to disconnect it. Right-click a node for its full configuration JSON.
4. Select **Variables** to create a number, text or flag. A shared variable has one value. A per-player variable represents separate values in Workshop. Use `{score}` in text fields. Use **ƒ** to build nested Workshop expressions. Choose an expression type for each operand and click Apply.
5. Click the node count or press **Ctrl+F** to find nodes and review warnings. An intentionally disconnected reference graph will show many warnings. The R menu’s **Space out graph** command separates crowded nodes, with undo available.
6. Choose **Export → Copy code** or **Download .txt**. Paste the complete code, including the prefix, into Workshop’s map import. Test the result in a new copy of your map. A Redliner export contains the entire map, including the other graphs, objects, HUD and rules.

The browser keeps one local draft when storage is available. Clearing site data, changing origin, using private browsing or moving a local file can make that draft unavailable. **Save project JSON** is the portable backup. Save it before replacing a draft or changing devices.

## Controls

| Action | Input |
| --- | --- |
| Pan, zoom, frame all | Drag the grid, scroll, Home |
| Add or search nodes | Tab or right-click empty space |
| Select several nodes | Shift-click or Shift-drag a box |
| Move without grid snapping | Alt-drag a node |
| Copy, paste, duplicate, remove | Ctrl+C, Ctrl+V, Ctrl+D, Delete |
| Undo and redo | Ctrl+Z, Ctrl+Y |
| Find graph issues | Ctrl+F |
| Focus canvas and return | F, Escape |
| Import and export | Ctrl+O, Ctrl+S |
| Start and stop preview | Ctrl+Enter |
| Open help | ? |
| Orbit, pan, zoom in Build | Drag, right-drag, scroll |

## Compatibility

- The catalog comes from observed v4 maps with v2 HUDs. It includes 138 types from ten categories. Positions, IDs, configuration fields, named wires and unedited map data are retained. Unknown node types have a JSON editor. Notes and frames are carried through as data.
- The codec reads standard Base64 after `RLW1:` and Zstandard-compressed UTF-8 JSON. Unmodified imports with the observed frame flags reuse the original code. New output uses level 3 with a stored content size and no checksum. The encoder decompresses and checks the JSON before offering it. The editor limits input and decoded data to 32 MiB and individual graphs to 6,000 nodes and 24,000 wires.
- The simulator supports one local player, event injection, timers, variables, branches, loops, functions, messages, basic HUD changes and animated block moves. Use **Trigger** to test events that normally originate in the game. Loop limits and polling protect the browser. **Trace only** actions are recorded without applying an engine effect. Combat, physics, NPC AI, audio, real multiplayer and persistent storage need Workshop. The Scene view approximates geometry and uses placeholders for unavailable assets.
- The default **ƒ** editor saves Workshop values directly in RLW1. Studio preview options and older Studio expressions still require project JSON to preserve their formulas. The simulator approximates single-player behavior and reports unavailable data.
- Some dropdown values, variable limits and port names are inferred from the UI. The graph checker can flag common issues but cannot verify every Workshop constraint. The original drawing and keyboard projects both encountered import limits in Redliner. Digit Lab 3 still needs an in-game import and export check.

## Source

The entry point is `index.html`. The editable scripts in `js/` cover the node catalog, map model and codec, graph interaction, panels, 3D and HUD views, simulator and startup. Dependencies in `assets/` are bundled locally. Three.js 0.188.0 handles the 3D view, its bundled Google Draco decoder handles compressed meshes, @bokuweb/zstd-wasm 0.0.28 provides Zstandard, and Roboto Condensed supplies the interface typeface. Notices accompany those files.

In a source checkout, run `node --test tests/assets.test.mjs` to check ID handling, static mesh parsing and access controls on the local launcher without a Roblox account.

This is an independent editor with a video-referenced interface. It is not affiliated with the developers of Redliner or Roblox.

Run `node --test tests/digit-keys.test.mjs` on Node 22.15+ with Zstandard support to check the downloaded keyboard project and run its controls and neural network in the simulator.
