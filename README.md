# workshop

## Redliner Studio

A browser editor for Redliner Workshop logic. This community tool works on local copies of your files. It does not connect to Roblox or send project data to a server.

## Open locally

Double-click `index.html` after extracting this folder. Keep `assets/`, `js/` and `style.css` next to it. A recent desktop version of Edge or Chrome with JavaScript and WebAssembly enabled is recommended. No build command, backend or API key is required.

For GitHub Pages, upload the **contents** of the ZIP to the root of your repository. In the repository’s **Settings → Pages**, choose **Deploy from a branch**, select your publishing branch and **/ (root)**, then save. The site uses relative paths and works under a repository subfolder. Keep private map exports outside the public repository.

The self-contained [offline/index.html](offline/index.html) is an alternative for a single-file upload. Use either distribution. You can publish the single file alone under the name `index.html`.

![Redliner Studio logic editor](Editor-preview.png)

## First run

Click **Run → Scene** in the Pulse Gate example. Press **E** three times, leaving at least half a second between presses. The score reaches three, the YES output sends a message and the gate rises. Switch to **Logic** in the preview panel to see the active nodes. **Stop** discards runtime state.

Click the **R** menu for a blank project, a rename, a saved JSON copy or the demo. **Presets** inserts example chains or opens a separate reference graph with all 138 observed node types. A blank project contains a basic floor and spawn.

## Work with a Workshop map

1. Keep a backup of the original. Drop a text export on the page, click **Import**, or paste a full `RLW1:` code. Studio JSON and decoded map JSON can also be opened.
2. Use the graph name next to the tabs to switch between world, block and group logic. The first nonempty graph opens automatically. **Build** lets you select a block and open its graph. **UI** manages HUD targets and **Game** edits common rules.
3. Add nodes from **+ Node**, Tab or a right-click on the grid. Drag an output dot to a node’s input, or release on empty space to create a connected node. Click a wire to disconnect it. Right-click a node for its full configuration JSON.
4. Select **Variables** to create a number, text or flag. A shared variable has one value. A per-player variable represents separate values in Workshop. Use `{score}` in text fields. Use **ƒ** for preview expressions.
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
- The simulator supports one local player, event injection, timers, variables, branches, loops, functions, messages, basic HUD changes and animated block moves. Use **Trigger** to test events that normally originate in the game. Loop limits and polling protect the browser. **Trace only** actions are recorded without applying an engine effect. Combat, physics, NPC AI, audio, real multiplayer and persistent storage need Workshop. The Scene view approximates geometry and uses placeholders for custom assets.
- Studio-created dynamic **ƒ** expressions use a local format because no verified encoded expression was present in the reference maps. Save them in project JSON. The optional constant-only export substitutes the pre-expression values in a separate copy. It does not bake the expression’s current result or edit the draft. Unknown Workshop configuration objects can be retained or edited as JSON.
- Some dropdown values, variable limits and port names are inferred from the UI. The graph checker can flag common issues but cannot verify every Workshop constraint. Import in Redliner itself has not been tested on newly generated codes.

## Source

The entry point is `index.html`. The editable scripts in `js/` cover the node catalog, map model and codec, graph interaction, panels, 3D and HUD views, simulator and startup. Dependencies in `assets/` are bundled locally. Three.js 0.188.0 handles the 3D view, @bokuweb/zstd-wasm 0.0.28 provides Zstandard, and Roboto Condensed supplies the interface typeface. Notices accompany those files.

This is an independent editor with a video-referenced interface. It is not affiliated with the developers of Redliner or Roblox.

