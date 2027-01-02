# Drone Block Flight Control (Blockly)

A single-drone mission simulator (three.js) controlled with Blockly block programs. [中文說明 README.md](README.md)

## Getting started

* Online: open <https://fustyles.github.io/drone_soccer_game/Blockly/index.html> (English: add `?lang=en`)
* Offline: download the whole folder and open `index.html` in a browser. Each version folder ships with `lib/three` (the 3D engine), so it works without internet; if you only take the single html file, the 3D engine is loaded from the internet instead.

## Related links

* [Drone Soccer simulation games](https://fustyles.github.io/drone_soccer_game/): 20 games, each in keyboard, gamepad, Bluetooth and Web Serial versions (also opened by the "⚽ Soccer game" button on the block platform and FPV pages)
* [Drone Soccer Host Android App](https://github.com/fustyles/drone_soccer_game/releases/tag/android-latest): latest download
* [All releases](https://github.com/fustyles/drone_soccer_game/releases/): every version and its downloads

## Languages (Traditional Chinese / English)

* The language menu at the top-left of the page switches between **繁體中文** and **English**. The workspace is saved first and the page reloads in the new language.
* Choosing the language: URL `?lang=zh` or `?lang=en` > the language you chose last time (browser storage) > the browser language (Chinese → 繁體中文, anything else → English).
* Saved programs and project files work in both languages: blocks store internal values (such as `front`, `s1`, `hold`), not the displayed text. Text you type yourself (broadcast messages, voice keywords, image object names, variable names) is never translated.
* Language-dependent defaults: speech recognition language (zh-TW / en-US), the Gemini assistant role in the toolbox, and the text inside the 32 examples.
* How it works: `lang/i18n.js` decides the language and provides `L('中文')`, `LT` (template strings) and `LX('中文', 'English')`; `lang/en.js` is the English table keyed by the original Chinese text. Static HTML text is replaced when the page loads.
* Adding a new message in `index.html`: wrap the Chinese text in `L('…')` (or `LT` for template strings with `${…}`; the key replaces each `${…}` with `{0}`, `{1}`…) and add the line `"中文": "English"` to `lang/en.js`. Anything missing falls back to Chinese; in the browser console, `Object.keys(I18N_MISSING)` lists the strings that had no English.
* `tools/i18n/` contains the build tools used to wrap strings automatically (`transform.js`, needs `npm install acorn acorn-walk magic-string`) and to check for missing English (`check.py`).

## Folder structure

```
Blockly/
├── index.html                  Main page
├── fpv.html                    FPV gate challenge (course design + timed flight)
├── arduino/                    PS2 gamepad controller programs (Web Serial for Arduino UNO and ESP32) and wiring table
├── README.md / README_en.md
├── lang/                       i18n.js (language switch, L/LT/LX), en.js (English table)
├── lib/                        Offline libraries (run without internet)
│   ├── three/                  three.min.js, OrbitControls.js, BufferGeometryUtils.js (r128)
│   ├── tfjs/                   tf-4.20.0.min.js (for AI blocks)
│   ├── cocossd/                coco-ssd-2.1.0.min.js + model/cocossd_model.js (AI SSD object detection)
│   ├── jsqr/                   jsQR.js 1.4.0 (QR Code detection, Apache-2.0)
│   ├── apriltag/               apriltag.js: AprilTag 3 (tag36h11) WebAssembly + LICENSE.md (BSD-2)
│   ├── qrcode/                 qrcode.js (qrcode-generator 1.4.4, generates QR Codes, MIT)
│   ├── tmpose/                 teachablemachine-pose-0.8.6.min.js (Teachable Machine pose classification)
│   └── blockly/                Blockly 12.3.1 (Apache-2.0), msg/zh-hant.js and msg/en.js
├── plugin/ContinuousToolbox/   Continuous toolbox plugin (by Frans, needs Blockly 12.3.1)
├── png/                        Toolbox category icons (file name = categorystyle name, 192×192)
├── scenes/                     Scene modules (replaceable)
│   ├── scene_registry.js       Scene registry and shared tools (must load first)
│   ├── outdoor_city.js         Backdrop: city streets (day)
│   ├── outdoor_beach.js        Backdrop: beach resort (day)
│   ├── indoor_course.js        Course layout: race course (gates 1–5)
│   ├── indoor_slalom.js        Course layout: slalom practice (scene editor example)
│   └── indoor_basic.js         Course layout: basic field (no layout)
├── tools/i18n/                 i18n build tools (not needed to run the page)
└── tools/apriltag/             wrapper source for the AprilTag WebAssembly (atwrap.c, only needed to rebuild it)
```

## FPV gate challenge (fpv.html)

A standalone page for designing your own FPV gate course and flying it against the clock with the keyboard, a PS2 controller or a Bluetooth/USB gamepad. Open it with the "🏁 FPV challenge" button in the simulator (online: <https://fustyles.github.io/drone_soccer_game/Blockly/fpv.html>). Both the simulator and the FPV page also have a "⚽ Soccer game" button that opens the drone soccer simulation game in a new tab (https://fustyles.github.io/drone_soccer_game/).

* **Design**: click an object in the palette to add it, drag objects on the field, and edit position, height above ground, facing, size, color and collision on the right; a selected object has the same handles as the scene editor: orange dot rotate, blue cube resize, green cone raise / lower (or Shift-drag), Alt = no snapping. Arrow keys nudge, Q / E rotate, PgUp / PgDn raise or lower, Del deletes, Ctrl+D duplicates, Ctrl+Z / Ctrl+Y undo / redo.
* **Objects**: landmarks (one takeoff pad, one landing pad); gates (square gate, high gate, ring, soccer goal, arch, flag gate, bar gate, tunnel, window wall, flown in "gate number" order); obstacles (cube, landing platform, wall, cylinder, traffic cone, tall cone, sphere, floating balloon, slalom pole); terrain (hills change the ground height, rocks, trees, conifers, bushes, ponds); signs and images (3D numbers, flags, the simulator's built-in images, custom images).
* **The drone starts wherever the takeoff pad is** (nose facing = pad facing). The field is open grass (or sand, snow, pink court) with no cage, but with an **altitude limit** and a **distance limit** (a geofence around the field center).
* **Flying**: all the drone soccer settings carry over (brushed / brushless B, speed gear G, inertia, air drag, barometric altitude hold, Web Serial controller). T takes off, L lands, R returns to the takeoff pad, C switches the view (chase, FPV, high, free), V toggles the front camera inset, M toggles sound. The FPV camera uptilt is set in Settings.
* **Timing**: starts as soon as the drone leaves the ground and the game ends as soon as it lands: stopping on the landing pad = success, landing anywhere else (including a pond) = game over (failed); both leave a trace you can view with "View this trace". **Every run starts from the takeoff pad**: after a run, "🔁 Fly again", the "🚁 Fly" button at the top, T or simply pushing the throttle all return the drone to the takeoff pad before it takes off (pressing "Fly" in flight reminds you to land first or press R). Passing every gate in order and landing on the landing pad = finish. Wrong-order gates, collisions and landing in a pond are also reported.
* **Racing**: before flight a **course preview** is shown (top view: START → each gate → FINISH, route length, penalty rules, top 3; Enter to start, P to see it again); during flight a **minimap** at top left shows your position and route progress (N toggles); **gate guidance** (direction arrow, distance, climb/descend hint, yellow glow frame on the next gate; can be turned off in Settings); **split times** (each gate compared with #1); **penalties** (score = flight time + penalties; by default 1 s per collision, 2 s per wrong-order gate, 1 s per altitude/distance limit hit, adjustable and saved with the course); **leaderboard** (enter a player name, top 10 per course, CSV export).
* **Wingman** (🧭): three options that can be on together — **best-record path** (H: while flying, shows the full path of this course's #1 run as a cyan dashed line), **reference best path** (J: generated from the course: takeoff → through each gate opening head-on in order → landing, joined by cubic Hermite curves into a smooth route, with extra points in front of and behind thick gates so the route goes straight through; a speed profile from the lateral-acceleration, climb-rate and acceleration limits gives the fastest speed at each point and an **estimated time (excluding takeoff and landing)**; points too close to an obstacle are red; gold dashed line) and **AI wingman** (I: an orange AI drone with the same flight model as the player — motor lag, attitude lag, inertia, drag, barometric altitude hold — "moves the sticks" to follow the reference path at Cautious / Standard / Extreme level and launches when the player takes off; "🤖 AI solo demo" flies it alone. AI results never go on the leaderboard but are recorded as traces; on cargo courses the AI only demonstrates the gate route and does not carry cargo).
* **Trace records**: one record per takeoff-to-landing (20 samples per second), tagged with the **player name** entered at the top at that time (the "Player" column in the list, the `name` column in the CSV): position, altitude, height above ground, heading, speed, attitude, throttle, sticks, input source and events (takeoff, gate, gate_wrong, collision, geofence, landing, fail); **several can be ticked at once** and drawn on the field (one color each, with a swatch in the list; with only one ticked it is colored by speed, blue slow and red fast; hidden by default, and "Fly" clears the lines from the field; "Show all / Hide all / Frame paths"), and exported as CSV.
* **Path-following score**: every flight is compared with the reference best path — at each moment the nearest point on the reference path gives the horizontal deviation (left / right) and the height deviation (high / low); the corridor is ±30 cm by default (10–100 adjustable). Score 0–100 = 60 × share of time inside the corridor + 40 × (1 − RMS deviation ÷ twice the corridor width), multiplied by the share of the route completed. With the reference best path (J) on or a path scoring mode selected, the timer box shows "📐 right 25 cm   low 10 cm" live, and the part of the reference path near the drone turns green inside the corridor and red outside; the result window lists the score, share inside the corridor, average and maximum deviation and the worst section (such as "gate 2 → gate 3"). **Scoring** in ⚙ Settings: flight time (default) / path-following score (the leaderboard ranks by score) / time + path (N penalty seconds per 10 path points short); it is saved with the course, and changing it starts a new leaderboard. The leaderboard gets a "Path score" column; the trace CSV gets `path_dh` (+ right) and `path_dv` (+ high); the trace panel can use "Color: path deviation" (green = in corridor, orange = within twice the corridor, red = farther). The AI wingman is scored too, for comparison.
* **Flight analysis & debrief** (📊, for coaches; modeled on fighter simulator debrief systems):
  * **Events and exceedances**: collisions, wrong order and geofence hits, plus threshold exceedances — tilt at limit, too close to obstacles, too low, hard braking, sudden height drop, hesitation at gates — found automatically and marked on a speed / AGL timeline; click one to replay 3 s before and after. Thresholds are set in the "Thresholds" tab (saved on this computer).
  * **Coach bookmarks**: type a note in the replay bar and press 🔖; bookmarks appear in the event list and are saved in the summary.
  * **Two-flight comparison**: pick another flight; a time-gap curve aligned by distance along the reference path shows where time is lost, and both flights can be replayed in sync (purple + cyan) with the gap shown live in the replay bar.
  * **Take over from here**: at any moment of a replay, "✈ Take over from here" puts the drone in the air with that position, velocity and attitude (after a countdown), counting the gates already passed, so one section can be practiced again and again; not on the leaderboard.
  * **Sectors and energy**: gate-to-gate sector times, personal and overall bests, personal and overall theoretical best (sum of the fastest sectors); entry / max / min / exit speed, speed loss and recovery time per sector.
  * **Stick quality**: stick curves, reversals (one side to the other within 0.8 s), full-stick share, stick rate, turn coordination (yaw and roll the same way); keyboard flying only counts reversals.
  * **Look-ahead**: the angle between the nose and the next gate, how many seconds after a gate the nose lines up with the next one, and the share of time lined up (standing in for eye tracking in fighter training).
  * **Five skills and the debrief card**: a radar of speed, precision, smoothness, safety and consistency (variation of the last 5 finishes); three things that went well, three to improve and suggested courses are listed automatically; printable as PDF and exportable as CSV.
  * **Progress and class**: every player flight leaves a summary in the browser (up to 600), giving progress curves of finish time and the five scores and a class table; summaries can be exported / imported as JSON so a teacher can collect every computer's file.
  * **Hotspots**: the class's collision spots (red balls) and the gates where pilots got stuck or went out of order, shown on the field.
  * Trace samples gain `clr` (clearance to obstacles), `ng` / `ag` / `gd` (next gate, angle, distance) and `pr` (distance along the reference path); the trace CSV also gains `path_progress`, `clearance`, `next_gate`, `gate_angle` and `gate_dist`.
* **Replay**: the ▶ on each trace row replays that flight as a translucent purple drone. The replay bar at the bottom has **play/pause** (Space), a time slider, **start and end sliders** (play only that section, highlighted on the field with a bright yellow line), speed 0.25×–4× and follow camera, and shows speed, height above ground, heading, input source and the latest event. Taking off ends the replay.
* **AprilTag**: the "AprilTag" palette group has flat tags (down camera) and standing signs (front camera; "no post" hangs them on a gate), ID 0–586. In flight the down and front cameras are scanned in turn every 0.15 s (640×480); tags get orange outlines on the camera views, and the timer panel shows lines like "Down ID 0: ahead 13, right -21 cm, height 1.08 m, turn -20°" and "Front ID 2 (gate 2): distance 2.03 m, left 0.30 m". With a flat tag on the landing pad, landing reports how many centimeters off the tag center you were, and Settings can add "Landing offset from AprilTag, per 10 cm (s)". Built-in course 13 "Precision landing (AprilTag)": the sign on each gate has the gate number as its ID, the landing pad has ID 0 in the middle, and every 10 cm off costs 1 s. Text labels (START, gate numbers and so on) appear only in the main view, so the cameras and detection never see them covering a floor tag.
* **Cameras**: front camera + down camera insets at the top right (crosshair = magnet, with the distance to what is below), V to switch; the view is locked during the race, and while waiting or afterwards the mouse can drag and zoom to inspect the course and traces (viewing a trace frames the whole trace).
* **Course files**: "💾 Export" saves a `.fpv.json`, "📂 Open" loads it; the current course is auto-saved in the browser. "🔗 Share" compresses the course into a **share code** starting with `FPV1.`; you can also copy a link (`fpv.html#c=<code>`, which loads the course when opened) or scan a QR code (`lib/qrcode`, Kazuhiko Arase, MIT license). 10 built-in competition courses: Beginner three straight gates, S-shaped slalom, Figure 8, Oval track, Ups and downs, Tunnel and window, Drag race, Drone soccer goals, Valley cross-country, Championship mix.
* All the code is in the single file `fpv.html` (not minified); it shares `lib/three` and `lang/` (the English dictionary) with `index.html`, and uses the same motor module, drone models and controller code as the simulator.

### Using VR goggles: mirror view (🖥️ Mirror) and goggles sync (🥽 Goggles)

The difference between the two is who wears the goggles:

| | A. Screen mirroring + 🖥️ mirror view | B. 🥽 Goggles sync |
|---|---|---|
| Who wears them | The pilot | Spectators; several at once |
| What you need | A streaming or mirroring app (Quest Air Link, Virtual Desktop, or a phone mirroring app) | `lan_server.py` on the computer, goggles on the same LAN |
| Latency and image | Depend on the stream and Wi-Fi | The goggles draw the scene themselves, so the image is sharp |
| Best for | An immersive flying experience | One flies while the group watches |

**A. Mirror view**: press "🖥️ Mirror" in the toolbar or F, and the screen switches to the full-screen FPV front camera; the toolbar, minimap, insets and key help are hidden, leaving only the OSD (gate progress, time, height, speed, battery, hits). The keyboard, gamepad and PS2 board control the drone as usual; F or Esc leaves. Pressing F in design mode goes straight to flying and skips the course preview. Then watch this screen through the goggles' streaming or mirroring app.

**B. Goggles sync**:

- The pilot keeps flying on the computer (keyboard, gamepad and PS2 board work as before); a Meta Quest browser or a phone in a cardboard viewer only watches, locked to the drone's front camera. Several goggles can watch at once.
- The server is the LAN-match `lan_server.py` (port 8790): run `start_lan_server.bat` from any version folder, and preferably open this page from `http://LAN-IP:8790/Blockly/fpv.html` (the GitHub https version cannot reach a LAN server).
- Press "🥽 Goggles", enter the server address and room name, and press Connect to get the goggles link (`fpv.html?eye=1&room=…&server=…`) and a QR code.
- The goggles show the front camera full screen with an OSD for gate progress, time, height, speed, battery and hits; tap for full screen, tap again to adjust field of view, camera uptilt (follows the pilot by default) and sound.
- Gate and collision sounds, messages, cargo positions and the AI wingman are synced; about 0.6 s after the course is edited or switched, the goggles follow.
- The phone app currently serves only the four version folders, so use `lan_server.py` on a computer for the FPV Gate Challenge.

## Multiple scripts at once (asynchronous)

The workspace can hold several "▶ When Run is pressed" blocks. Each one is an independent script; they all start together when you press "Run" and run on their own without waiting for each other. For example, script 1 walks a person image back and forth while script 2 uses YOLO to detect and track the person (examples 15, 16).

- Variables are shared between scripts and can pass data.
- Waits, conditional waits, image object moves/rotations and YOLO / Teachable Machine recognition do not affect other scripts.
- Only one flight command (takeoff, move, rotate, hover, sticks…) is active at a time: the later command takes over and the earlier block ends early (the log says which script replaced it).
- Each script highlights its own running block. Pressing "Stop", failing by hitting the net, or an error in any script stops all scripts.

## Lists and functions

- **Lists**: create, repeat, length, is empty, find, get / set item, sublist, split text into a list, sort, reverse, and the "for each item in list" loop.
- **Functions**: custom blocks with parameters and return values. A function can contain any blocks (flight, wait, YOLO detection…); the caller waits until the function finishes. Running blocks inside functions are highlighted too, and "Stop" interrupts them at once. Put function definitions anywhere in the workspace; every script can call them.
- Example 17 shows both: two lists hold waypoint coordinates, "announce, fly there, pause" is wrapped into a "fly to waypoint x, y" function, and a count loop calls it in order.

## Controller board (Web Serial)

The "Controller" button at the top connects a controller board that sends stick data over a serial port (for example an Arduino / ESP32 reading a PS2 joystick):

- Choose the baud rate (default 115200) and press "Connect (choose COM port)"; only one COM port can be connected. Next time the page opens it reconnects to the authorized port automatically, and also when the USB cable is plugged back in.
- Data format: one line per sample `LX,LY,RX,RY` (X 0–127–255, Y 0–128–255); the full format is `LX,LY,RX,RY,R1,R2,L1,L2` and the button fields are optional (`1` / `true` = pressed, `0` / `false` = released; each change to pressed triggers once): R1 = take off, R2 = land (same as the T / L keys), L1 = magnet on/off, L2 not used yet. Sending only 4 or 6 fields also works; missing fields, unrecognized values, extra fields and a trailing `\r` are ignored without errors. Supported by both the block simulator and the FPV gate challenge. Examples: `127,128,127,128`, `127,128,127,128,1,0`, `127,128,127,128,0,0,1,0`.
- Controller programs: `arduino/WebSerial_PS2_droneSoccer_UNO/` (Arduino UNO) and `arduino/WebSerial_PS2_droneSoccer_ESP32/` (NodeMCU-32S), each with the `.ino` program, the `.xml` block file and a `.png` picture of the blocks; `arduino/PS2_手把接線對照表.xlsx` is a wiring table for various boards.
- Left stick: up/down = climb/descend, left/right = turn left/right; right stick: up/down = forward/backward, left/right = strafe.
- No calibration needed: a fixed 5% center dead zone plus a light exponential curve. If no data arrives for over 0.5 s, the sticks return to zero (altitude hold hover).
- Works together with the keyboard (the two add up); locked like the keyboard while a block program runs.
- Requires desktop Chrome or Edge, with the page opened directly as a file or over https / localhost.

## Bluetooth / USB gamepad

Both the block simulator and the FPV gate challenge have a "🎮 Gamepad" button at the top ("🕹 Gamepad" in FPV) for gamepads connected over Bluetooth or USB: Xbox, PS4/PS5, Switch Pro, generic Bluetooth pads, and RC transmitter simulator dongles.

- Works together with the keyboard and the Web Serial controller (all three add up, limited to ±1). It is locked while a block program runs, like the keyboard, and can take over when "Manual control" is allowed.
- The first time a gamepad connects, the "Gamepad setup & calibration" panel opens: move both sticks to check the directions and press "Done" to fly. After that it does not pop up again on the same computer; press the Gamepad button to open it any time. The gamepad does not fly the drone while the panel is open.
- The panel matches the Drone Soccer simulation game: two stick monitors (with trails), X/Y axis selection and "Invert", Swap left/right, Flip up/down, center deadzone (0–20%, default 3%), Auto calibrate (roll both sticks around the edges, release to center, press "Done"), a calibration table (min / center / max per axis, typed or "Use current", checked so min < center − 0.05 and max > center + 0.05), and the raw value of every axis and button.
- Stick mode: Mode 2 / US (default; left stick throttle + yaw, right stick pitch + roll) or Mode 1 / JP (left stick pitch + yaw, right stick throttle + roll). Mode 1 also applies to the Web Serial controller.
- Buttons (standard mapping): R1 (button 5) takes off, R2 (button 7) lands, L1 (button 4) toggles the magnet. Each press triggers once; R1 and R2 pressed together are ignored.
- Settings are saved in the browser (localStorage: `stickmap4`, `stickcal1`, `stickdz1`, `droneStickMode1`) and shared with the Drone Soccer simulation game on the same site. The JSON from "Save / Load calibration file" (`drone-soccer-stick-calibration`, version 1) works in both, so you can carry it to another computer.
- With no saved mapping, standard-mapping pads use axes 0/1 (left) and 2/3 (right); other devices use the simulation game's default (axes 4/2, 0/1).
- Needs a browser with the Gamepad API (Chrome, Edge, Firefox and Safari all work). Some browsers detect the pad only after you press one of its buttons on the page.

## Mission rules and interface

- **Hitting the net = mission failed**: while a block program runs, touching any of the four net walls or the top net brakes the drone at once, stops the program and shows a message; the block that caused it stays highlighted. Manual keyboard flight does not fail. Configured by `FAIL_ON` in the main script (`net`, `obstacle` course obstacles, `hardLanding`).
- **Distance sensing**: "[front / back / left / right / up / down / nearest] distance to [net / net or obstacle]". With the nose facing a net wall = the shortest distance from the drone's center to the net minus the drone's radius (0 = touching); at an angle, how far it can still move in that direction. Combine it with "active braking distance" to stop before the net (example 6).
- **Image objects**: the "Place image object" block takes a base64 image string (click the thumbnail on the block, or choose an image file to convert it) with position, height above ground, width/height (0 = keep ratio), thickness (0.2 m when dragged out; old programs without a thickness input get a 1.2 cm thin panel), facing and solidity, and builds a 3D object. The back is mirrored so the image reads correctly from both sides. A transparent cutout PNG grows side walls along its outline; transparent parts are not solid and the drone can fly through them (distance sensing also follows the real outline). Placing the same name again replaces the object; with "Start from takeoff position" ticked, objects from the last run are cleared on each run. Good for putting real photos in front of the camera for recognition training. "Move image object" makes the object appear at a new place while the program runs (0 s = at once) or glide and turn there (continue or wait until done; the collision area moves along). "Rotate image object" rotates around the object's center on three axes (yaw = facing, pitch = top edge tipping toward the front is positive, roll = clockwise seen from the front is positive; "to" sets angles, "by" adds to them); "Spin image object" sets angular speeds per second (all 0 stops). The collision area follows rotations. "image object X / Y / height / yaw / pitch / roll…" reads the current state for relative moves.
- **Layout**: drag the divider between the block area and the 3D view to resize (top/bottom on narrow screens); double-click to reset.
- **Camera feeds**: the camera button at the top or key V cycles "front + down / front only / down only / hidden". Hidden feeds are not drawn, but AI recognition and snapshots still work.
- **Main view**: the view button above the 3D view or key C cycles "chase / overview / free / FPV".
  - **Chase**: the camera sits behind and above the drone and turns with its nose.
  - **Overview**: looks over the whole cage from above the south side. **Even while a program runs** you can drag to rotate, scroll to zoom and right-drag to pan to find the best angle and distance for a light show or formation flight; your angle is kept, and double-clicking the 3D view resets it.
  - **Free**: the camera moves inside the cage, starting about 1.5 m behind the drone at a near-level angle; drag to orbit around the drone and scroll to zoom (0.3–2.5 m). It follows the drone while keeping the angle you chose and never leaves the cage.
  - **FPV**: the main view becomes the front camera's first-person view (like flying with FPV goggles), with a crosshair in the center and "FPV front camera" at the top; the small front camera frame at the top-right shows the chase view instead (picture-in-picture swap); the down camera is unchanged.
  - The central 4:3 area of the main view matches the front camera image (640×480) exactly, so YOLO boxes and pose skeletons are drawn directly on the main view; wide screens show more at the sides, portrait screens more above and below.
  - The FPV main view never shows the drone's own cage; AI recognition and snapshots use the front camera image as usual.

## How libraries are loaded

All libraries ship in the folder, so you can double-click the page and run offline. Each one is read locally first and only loaded from the internet if missing (for example when you only take `index.html`):

| Library | Local path | Network fallback |
|---|---|---|
| three.js r128 (with OrbitControls, BufferGeometryUtils) | `lib/three/` | cdnjs / jsDelivr |
| Blockly 12.3.1 | `lib/blockly/` (`blockly_compressed.js`, `blocks_compressed.js`, `javascript_compressed.js`, `msg/zh-hant.js`, `msg/en.js`, `media/`) | jsDelivr |
| Continuous toolbox plugin, category icons, scenes | `plugin/ContinuousToolbox/`, `png/`, `scenes/` | the online game URL (https://fustyles.github.io/drone_soccer_game/Blockly/) |
| TensorFlow.js 4.20.0 (loaded the first time an AI block is used) | `lib/tfjs/tf-4.20.0.min.js` | jsDelivr |
| COCO-SSD 2.1.0 library and model (loaded the first time an AI SSD block is used, Apache-2.0) | `lib/cocossd/coco-ssd-2.1.0.min.js`, `lib/cocossd/model/cocossd_model.js` (about 24 MB, weights embedded in the js file, readable even via file://) | <https://cdn.jsdelivr.net/npm/@tensorflow-models/coco-ssd@2.1.0> |
| Teachable Machine pose library tmPose 0.8.6 (loaded with a pose model, includes its own TensorFlow.js 1.3.1, Apache-2.0) | `lib/tmpose/teachablemachine-pose-0.8.6.min.js` | <https://cdn.jsdelivr.net/npm/@teachablemachine/pose@0.8/dist/teachablemachine-pose.min.js> |
| qrcode-generator 1.4.4 (QR code for FPV share codes and QR Code objects on the block platform, Kazuhiko Arase, MIT) | `lib/qrcode/qrcode.js` | FPV: none (if it can't be read, only the QR code is missing; share codes and links still work); block platform: <https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.js> |
| jsQR 1.4.0 (loaded the first time a QR Code detection block is used, Apache-2.0) | `lib/jsqr/jsQR.js` | <https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.js> |
| AprilTag 3 (tag36h11, WebAssembly, BSD-2; loaded on first use on the block platform, on page load in FPV) | `lib/apriltag/apriltag.js` | Block platform: <https://fustyles.github.io/drone_soccer_game/Blockly/lib/apriltag/apriltag.js> ; FPV: none (if it cannot be read, tags show as gray squares and are not detected) |

YOLO and Teachable Machine models are always loaded from remote URLs (pose models also make tmPose download the PoseNet weights it needs from Google), so loading a model with AI blocks still needs internet; everything else (flight, sensing, collisions, image objects, save/open) works completely offline. Speech recognition and Gemini also need internet.

`lib/blockly/` must be **12.3.1** (the continuous toolbox plugin was built for this version); otherwise 12.3.1 is loaded from the internet.

## Built-in images

"Place built-in image object [Person: man ▾]" needs no base64: pick an image from the dropdown and it is placed in the space. Built-in images become 3D objects, 0.2 m thick by default (with side walls along the outline); transparent parts are not solid, so the drone can fly through the middle of a goal.

| Menu name | Description |
|---|---|
| Person: man | Full-body photo of a man (the built-in YOLO recognizes it as person); width and height 0 = 1.75 m tall |
| Person: woman | Full-body photo of a woman (recognized as person); width and height 0 = 1.65 m tall |
| Goal: 6040 red / 6040 blue | Goal ring with 0.6 m outer and 0.4 m inner diameter |
| Goal: 7040 red / 7040 blue | Goal ring with 0.7 m outer and 0.4 m inner diameter |
| Marker: helipad red / helipad blue | 0.5 m helipad (H plus N/E/S/W marks), **lying flat on the floor** |
| Marker: no landing | 0.5 m no-landing sign (H with a slash), **lying flat on the floor** |
| Marker: red arrow / blue arrow | 0.5 m wide thick arrow with a white edge, **lying flat on the floor**, its tip pointing in the "facing" direction; use them to lay out a route |

A width or height of 0 is calculated from the image's aspect ratio; both 0 = real size (for goals). Helipads, no-landing signs and arrows are floor markers:
- They lie flat, face up, and X, Y is the marker's **center**; width and height 0 = 0.5 m diameter, exactly one field cell. Use a cell center for X and Y (the cell's bottom-left corner + 0.25, e.g. F11 = (1.25, 2.25)) to fit the cell exactly.
- "Facing" = the direction the helipad's N / the arrow tip points: 0 = north (matching the field), 90 = east, 180 = south, 270 = west.
- They are never solid (even with "solid" selected), so the drone can land on them; a thickness of 0.01 m is recommended. Height above ground is usually 0.
- Use them for precise landing practice: after landing, compare "image object [helipad] X / Y" with the drone's position; or place several helipads and no-landing signs and let students decide where to land.

Adding an image: add an entry `{ name: 'Category: name', data: 'data:image/png;base64,…', thumb: thumbnail, size: real width }` to `BUILTIN_IMAGES` in the main page; add `flat: true` to make it a floor marker.

## 3D rings and half ring arches

- **Place 3D ring (tube)**: outer diameter (0.6 m by default), inner diameter (0.4 m), thickness (along the facing direction, 0.2 m), color (blue). The height above ground is that of the ring's lowest edge.
- **Place 3D half ring arch (arched tube)**: half of an elliptical ring, like a bent thick pipe with no vertical posts, its cut ends flat on the floor. Settings: outer base width (1 m by default), outer height (default = base width × 5/4 = 1.25 m; half the base width gives a true semicircle), thickness = width of the arch band (0.2 m), extension length = length along the facing direction (0.5 m), color (red).
- You can fly through the middle of both (the drone is 0.2 m across); collisions and "distance to net or obstacle" follow the real shapes. Once placed, the image object move, rotate, spin, info and remove blocks work on them.
- Example 18 flies through a ring, a half ring arch and a goal in order, then flies back.

## Floor cell checks

- **drone [center position / whole-body position ▾] above floor cell [A1–F12 ▾]?** (Sensing): the floor has 0.5 m cells, A–F west to east and 1–12 south to north, at any height.
- Center position: only checks which cell the center is in (exactly on a line, both cells are true).
- Whole-body position: uses the projection of the drone's outline (0.2 m across); on a grid line both neighboring cells are true, on a corner all four.
- **point X [ ] Y [ ] above floor cell [A1–F12 ▾]?**: which cell any field coordinate falls in (on a grid line, the neighboring cells are all true); use it for target points, image object positions and so on.

## 3D solid cubes, spheres and waiting for objects

- **Place 3D sphere (ellipsoid)**: length (along the facing direction), width (left-right), height, color, position (bottom center + height above ground), facing and solidity. Equal length, width and height = a perfect sphere (e.g. all 0.5 = 0.5 m diameter); different values = an ellipsoid (length 1, width and height 0.45 looks like a rugby ball). Collisions and distance sensing follow the actual ellipsoid surface (exact nearest point).
- **Place 3D cone**: base diameter, height, color, position (base center + height above ground) and solidity; tip up. Collisions follow the actual cone surface; set pitch to 180° with the rotate block to point the tip down, or 90° to lay it over.
- **Place 3D cylinder**: base diameter, height, color, position (base center + height above ground) and solidity; upright. Collisions follow the actual cylinder (side and top); short and wide makes a round platform; set pitch to 90° to lay it down.
- **Place 3D solid cube**: length (along the facing direction), width (left-right), height, color and placement (base center + height above ground), facing and solidity. Use it as an obstacle or platform; collisions and distance sensing follow the actual box.
- **Wait until object … is in the scene (wait up to … s)**: pauses this script until the 3D object with that name appears; 0 s = forever; after the time limit a hint is logged and the script continues. Useful when one script places objects and another waits before flying.

## Timer

- The "Settings" category has timer blocks; when the workspace uses them, a timer panel appears at the top-left of the 3D view (hidden otherwise), showing "min:sec.hundredths" and the state (idle / running / stopped).
- **Timer [start / stop / resume]**: start = count from 00:00.00; stop = freeze the time and keep it on the panel; resume = continue from the stopped time.
- **timer time (s)**: to two decimals, e.g. 12.34. **timer is [running / stopped / idle]?**: checks the state.
- Uses simulation time, shown to 0.01 s; start, stop and resume use the moment the block really continues (waiting blocks end inside a physics substep), so "start → wait 1.5 s → stop" gives exactly 1.50 s. On a very slow computer an extra frame may occasionally appear between blocks.
- Reset to zero on every run; if it is still running when the program ends, it stops automatically and the final time is logged.

## 3D numbers and gate checks

- **Place 3D number**: a number (or short text) as 3D letters, with text height (0.4 m by default), thickness (0.1 m), color (yellow), facing and solidity. Good for gate numbers.
- **Pass detection**: every object (ring, half ring arch, goal, 3D number, image) counts how many times the drone flew through its area, in either direction, measured at the middle plane of the object's thickness.
  - "passed through object …?": true after at least one pass; use it with "if" or "wait until…" to judge a gate.
  - "times object … was passed through"
  - "Reset pass record of object …": empty name = all objects.
  - Every pass logs "🏁 Passed "name" (front→back), #N".
- Example 19 builds a level: three gates with 3D number labels. The main script flies through them in order and finally checks whether all three were passed; a second script uses "wait until passed…" to announce each gate as it is passed.

Example 11 uses this photo (image object name "Man"): after each detection it hovers 1 s so the boxes can be seen, clears them, turns to the target in one go based on the offset (about 0.14° per pixel), and moves the person after centering, 5 times in all.

## YOLO object names

The "built-in object [person ▾]" block lists the 80 objects of the built-in YOLOv8n, which you can drop into the object name slot of "number of … detected", "… detected?" and "… of … object #N"; the model's English output name is what gets used. Drag it away and the slot becomes a text field again (empty = all objects); for custom models, type the names yourself.

## AI SSD object detection (COCO-SSD)

YOLO inference is slow in the browser, so there is also a faster set of **AI SSD** blocks (category "AI SSD", orange) using Google's COCO-SSD (MobileNet-SSD, @tensorflow-models/coco-ssd 2.1.0) to detect the 80 COCO classes. All its block texts contain "SSD"; its boxes on the camera feed are orange with an "SSD" label, and it can be used together with YOLO (cyan) without interference.

| Block | Description |
|---|---|
| Load SSD object detection model (COCO-SSD 80 classes) confidence threshold _ % | Reads the local `lib/cocossd/model/cocossd_model.js` first (loaded with a script tag, so it works even via file://), and downloads lite_mobilenet_v2 from Google only if that fails; loaded once, later calls only update the threshold. A 50% threshold is recommended |
| Load custom SSD model, model.json URL _, class names _, confidence threshold _ % | Loads your own SSD (SSD MobileNet from the TensorFlow Object Detection API, converted to a TF.js graph model with tensorflowjs_converter). The URL may be just the folder; class names are comma-separated in class-id order, and if empty, labels.txt / labels.json / metadata.json in the same folder are read. Supports raw outputs (scores + boxes, NMS done by the platform) and post-processed outputs (detection_boxes / scores / classes). Run "Load SSD object detection model" again to switch back to the built-in COCO-SSD. With file:// the model must use an https URL |
| SSD detect [active camera / leader / follower N] [front / down camera] image | Grabs a 640×480 image (up to 20 objects), sorted by confidence |
| SSD object [person …] | Dropdown of the 80 classes |
| number of _ detected by SSD / SSD detected _ ? | Empty object name = all |
| … of SSD … object #N [class name / confidence / coordinates / center offset…] | Same options as YOLO; coordinates use 640×480 |
| all SSD detection results (text) / SSD last detection time (ms) / Clear SSD detection results | |

- The "AI models" panel has an "SSD object detection" section: threshold, Load SSD, SSD test front / down camera.
- Example 22 "AI SSD: detect while turning, track a person quickly" uses SSD's speed with proportional control through "Hold sticks", detecting while turning (threshold 50%).
- Example 23 "YOLO: aim at a person and approach until the box is 2/3 of the image height": the drone takes off at the south end (0, −2.5) and the man stands at (1, 2.5). It first turns to aim, then moves forward while the box height is below 480 × 2/3 (distance = (target height − box height) × 0.005, limited to 0.15–0.8 m), and lands once 2/3 is reached; in testing it stopped about 1.6 m from the person.

### Manual control (taking over with keyboard / gamepad while a program runs)

| Block | Description |
|---|---|
| 🎮 Manual control [open / locked] | When open, you can fly with the keyboard or gamepad while a program runs. Any input starts a "manual override": the running flight block ends and later flight blocks (including stick output) wait, while other blocks continue; 1.5 s after the keys and sticks are released, control returns to the program, continuing from the next flight block. Locked = taken back at once, program control only |
| manual override active? | Boolean block |

- Hitting the net still fails the mission; an interrupted flight block is not redone, so use "repeat until arrived: fly to (X, Y)" to make sure the target is reached.
- The status bar shows "● Running (manual override allowed)" / "● Manual override".
- Example 25 "Autonomous flight + manual override": flies to the helipad on its own; a pillar is in the way, so take over with the arrow keys to go around it, and the program continues after you let go.

### Takeoff / landing events (🛫 When the drone takes off / 🛬 When the drone has landed)

| Block | Description |
|---|---|
| 🛫 When the drone takes off | Hat block. Runs when the drone rises above 0.15 m (takeoff block, keyboard or gamepad), once per takeoff |
| 🛬 When the drone has landed | Hat block. Runs when the altitude is ≤ 0.13 m, vertical speed is almost 0 and the target altitude is at minimum for 0.3 s; also runs after a crash (touchdown speed ≥ 0.35 m/s) |
| drone state is [flying / landed normally / crashed / on the ground, not yet taken off]? | Boolean block |
| flight log: [this flight time / landing position X / Y / touchdown speed / takeoff count / landing count] | Value block; position and speed are -1 before the first landing |

When a program ends:
- With "When Run is pressed" and a takeoff in the program: after the main program finishes, it waits until the landing event blocks have finished too.
- With "When Run is pressed" but no takeoff, or only event hats: it enters **manual flight mode**; the keyboard (movement keys, T, L), gamepad and takeoff / land buttons all work, the event blocks run automatically on takeoff and landing, and it ends only with "Stop". Hitting the net does not fail the mission in this mode.
- Event blocks can give flight commands too; when they and the main program give commands at the same time, the later one wins, with a red note in the log. If the same event has not finished its previous run, this one is skipped.
- Example 24 "Manual race course": the timer starts at takeoff and the gate records are reset; after landing it checks whether all 5 gates were passed and whether the drone stopped within 0.25 m of the FINISH center, then shows the result.

### Detection boxes hide automatically

The drone's attitude is recorded at detection time; once the drone turns more than 3° or moves more than 0.12 m, YOLO / SSD boxes and TM pose skeletons on the camera feed are hidden automatically so they don't overlap the new image (thresholds in `DET_HIDE`). The detection data is kept and the blocks can still read it until the next detection or "Clear detection results". The built-in YOLO examples 9, 10 and 11 use a "detect → hover 1 s → clear → rotate" flow; the person detection examples (9, 10, 11, 16, 20, 22) all place a person image in the field.
- When a program ends, SSD results and boxes are cleared together with YOLO's.

## QR Code (detection and mission guidance)

The "QR Code" category (after AI SSD, slate gray) uses jsQR to find QR Codes in the front or down camera image. It needs no TensorFlow or model and works offline. The QR content can carry mission guidance.

| Block | Description |
|---|---|
| 🔳 place QR Code object (name, content, position, height, side, front heading, standing / flat, collision) | Turns text into a QR Code (black on white with a quiet zone, not affected by lights or shadows, Chinese supported). Standing = a sign for the front camera; the height is the bottom edge. Flat = stuck on the floor for the down camera; the top of the QR points toward the front heading and it does not collide. Up to 300 characters. Names are shared with image objects |
| 🔳 detect QR in (which drone's) [front / down camera] image | Captures a 640×480 image and finds up to 8 codes, ordered by size (#1 = biggest, usually the closest). Codes get a green outline on the camera view; the red dot is the top-left corner |
| number of QR Codes _ detected / QR Code _ detected? | Empty content = all; text = only codes with exactly that content |
| QR Code #N [content / center X / center Y / offset from image center X / Y / width / height / top-left X / Y / rotation angle / area % of image] | Coordinates in the 640×480 image; -1 and empty content when missing. For a flat QR seen by the down camera: drone heading + rotation angle = the heading the top of the QR points to |
| value of _ in QR content _ | Guidance format "key=value;key=value" (semicolons or new lines, keys not case sensitive) or JSON; numbers come back as numbers, missing keys as empty text |
| center [X / Y] of floor cell _ | Field coordinates of the center of cell A1–F12 (e.g. C5 = (-0.25, -0.75)); plug in a cell name read from a QR. -99 for an invalid name |
| all detected QR content (text) / clear QR detection results | |

- Measured reading range (0.4 m side): front camera about 0.5–1.6 m and up to about 55° off-axis; down camera about 0.5–1.5 m above the floor. A 0.5 m code reads from about 2 m. Fewer characters means bigger modules that are easier to read (placing a code logs the module size and warns when it is too small).
- Several codes in one image: the whole image is decoded first, and each code found is painted white before trying again; then 5 overlapping tiles are decoded, so mismatched finder patterns do not hide codes.
- The "AI models" panel has "QR test front / down camera". The scene editor can add 🔳 QR Code items too (content, standing / flat). QR results and outlines are cleared when a program ends.
- Examples 36 "QR treasure hunt" (the down camera reads the NEXT cell on floor codes, stop by stop until END), 37 "QR signs" (the front camera reads while approaching and dodges signs by MOVE / DIST), 38 "QR delivery order" (the order code "A=Blue zone;B=Red zone" decides where each package goes).
- Libraries: jsQR 1.4.0 (Apache-2.0) `lib/jsqr/jsQR.js`; codes are generated with `lib/qrcode/qrcode.js`. Both fall back to jsDelivr if the local file cannot be read.

## AprilTag (relative position, precision landing, visual positioning)

The "AprilTag" category (after QR Code, dark teal) detects tag36h11 tags (ID 0–586). Besides the image position it works out each tag's **distance, meters ahead / right / up and relative heading** from the drone. The detector is the official AprilTag 3 C library from AprilRobotics, compiled to WebAssembly with zig cc and embedded in `lib/apriltag/apriltag.js`: no model, and it works offline and when the page is opened by double-click.

| Block | Description |
|---|---|
| 🏷 place AprilTag object ID _ side _ (position, height, front heading, flat / standing, collision) | Side = outer black edge (the whole tag with its white border is 1.25 ×). Object name "AprilTag ID", so image-object blocks can move, rotate and remove it; use each ID only once. Flat tags are for the down camera, top toward the front heading, and the drone can land on them |
| 🏷 detect AprilTag in (which drone's) [down / front camera] image | 640×480, ordered nearest first; orange outlines on the camera view, the thick edge is the top of the tag |
| number of AprilTags detected / AprilTag ID _ detected? / ID of AprilTag #N | Empty ID = any tag |
| AprilTag ID _ [distance / meters ahead / right / above / relative heading / bearing / center X / Y / offset from image center X / Y / width / rotation in the image] | Empty ID = the nearest. Ahead / right / above follow the drone's own directions (negative = behind / left / below). Relative heading: for a flat tag, degrees to turn so the nose points like the top of the tag; for a standing tag, degrees to turn to face it squarely |
| move relative to drone forward _ right _ m | Plug in "meters ahead / to the right" to correct the position |
| 🏷 precision land on AprilTag ID _ [and line up heading / without lining up heading] | Automatic "look → correct → descend": lines up at 1.2, 0.6 and 0.35 m, then lands; if the tag is out of view but placed on the field, flies to it first |
| estimate drone [field X / Y / height / heading] from AprilTags | Visual positioning from tags at known positions; -99 when no usable tag was seen |
| set AprilTag real size _ m / clear AprilTag detection results | Size 0 = use the placed size; tags of unknown size count as 0.2 m with a warning in the log |

- When a landing finishes on a flat tag, the log shows "🎯 Landed on AprilTag ID 3, 1.2 cm from its center".
- Measured (0.2 m tags): the down camera reads them from 0.35 to 2.8 m above the floor with about 1–3 cm position error; the front camera reads them from 0.5 to 4 m, accurate in position and heading within 2 m, while angle estimates degrade at 3–4 m (visual positioning errors of about 30–75 cm).
- Examples 39 "AprilTag precision landing" (built step by step: look, correct by ahead / right, descend 0.25 m, four times), 40 "AprilTag docking" (front camera: face the tag, then correct to 1 m in front at the same height), 41 "AprilTag visual positioning" (4 landmarks; estimate the position and compare with the real one).
- The "AI models" panel has "AprilTag test front / down camera"; the scene editor can add 🏷 AprilTag items (ID, flat / standing). Results are cleared when a program ends.
- Rebuilding the WebAssembly: `tools/apriltag/atwrap.c` (wrapper) + the official sources <https://github.com/AprilRobotics/apriltag> , compiled with `python3 -m ziglang cc --target=wasm32-wasi -O2 -mexec-model=reactor` (single-threaded); the .wasm goes into `apriltag.js` as base64.

## Teachable Machine image / pose models

"Load Teachable Machine [image ▾ / pose ▾] model" supports both kinds of Teachable Machine vision projects:

- **Image**: classifies the whole camera image (for example red gate, blue gate, background).
- **Pose**: uses the official Teachable Machine pose library tmPose in the official way: `tmPose.load(model.json, metadata.json)`, then `estimatePose(image)` for the pose and posenetOutput, then `predict(posenetOutput)` for the probability of each pose class (for example standing, hands up, squatting). A yellow skeleton is drawn on the camera feed after classification.
- The actual kind follows the model's `metadata.json`; a wrong choice on the block is corrected automatically with a note in the log. The URL and "Load from files" in the "AI models" panel detect it automatically too.
- Classification results are read with "classification result …", "confidence of class …", "result is …?" and so on.
- Pose-only blocks:
  - "human pose detected?": a person was found in the image (pose confidence ≥ 30%).
  - "pose keypoint [nose ▾] [X ▾ / Y / offset from image center X / confidence %]": coordinates use the 640×480 camera image (top-left 0,0, same as YOLO); left and right are the person's own. Returns -1 when there is no result.
- Example 20 shows a pose model: with the person photo straight ahead, after each classification — "hands up" (confidence ≥ 80%) climbs 0.3 m (up to 2.5 m); "arms crossed" (both hands raised and crossed in an X) leaves the loop, returns to the takeoff position and lands; other poses show the pose name, and "No person seen" when nobody is found. Replace the URL with your pose model and the class names with the names in your model.
- Teachable Machine audio projects need microphone sound, which the simulated drone camera cannot provide, so they are not supported.

## Toolbox

The left side is a continuous toolbox: the blocks of all categories form one long list, clicking a category scrolls to it, and the category highlight follows as you scroll. With "Auto close" ticked, the list closes after you drag out a block.
Category icons are in `png/`, named after the category's `categorystyle` (for example `drone_fly_category.png`); replace an icon by overwriting the file with the same name.

## Scenes

The "Scene" button at the right switches the "backdrop" and the "course layout"; the choice is remembered in the browser.
Backdrops: "City streets (day)" and "Beach resort (day)"; course layouts: "Basic field (no layout)", "Race course (gates 1–5)" and "Slalom practice". Add a file to `scenes/` and a `<script>` line in the main page's scene module section, and it appears in the menu automatically.

- **Backdrop**: the city, sky, fog and light outside the net cage. Only the field is pink; outside uses realistic, varied colors, with different buildings and landmarks in each direction to help image recognition.
- **Beach resort (day)**: the field stands on a wooden deck on the sand, with sunshine and gentle waves. Each direction looks different, so recognition can tell directions apart:
  - North (field +Y): the sea, waves, sailboats, distant islands, a wooden pier, a lifeguard tower, buoy lines
  - South (field −Y): a beach bar (thatched roof, BEACH BAR neon sign, bar stools, cocktails), a white resort hotel, green hills
  - West (field −X): three rows of loungers with striped umbrellas, towels, ice buckets
  - East (field +X): a beach volleyball court, surfboards, coconut palms, a red-and-white lighthouse on a distant cape
  - **No people outside the field**: so YOLO / SSD / TM pose never target people outside and make the drone swing back and forth. The person detection examples (9, 10, 11, 16, 20, 22) switch to the beach backdrop and the basic field automatically. To bring the visitors back, set `SHOW_PEOPLE` in `scenes/outdoor_beach.js` to `true`.
  - Examples can specify `outdoor: 'scene id'` and `indoor: 'layout id'` to switch scenes when loaded.
- **Race course (gates 1–5)** (course layout): take off at START (0, −2.5) in the south, pass 5 gates in order and land at FINISH (0.5, 2.6) in the north. Colored arrows on the floor show the way, and each gate has a number sign above it.

  | Gate | Look | Position and opening | Suggested altitude |
  |---|---|---|---|
  | 1 | Red square gate | Center (0, −1.6), opening 0.9 m wide, 0.4–1.2 m above ground | 0.8 m |
  | 2 | Orange low bar (panel above) | Center (−0.85, −0.3), opening 1.0 m wide, 0–0.55 m above ground | 0.3 m |
  | 3 | Green high ring | Center (0.8, 0.7), inner diameter 0.7 m, center 1.6 m above ground | 1.6 m |
  | 4 | Blue window in a wall (a translucent wall across the field) | Wall at Y = 1.5, window X −0.9 to −0.1, 0.8–1.5 m above ground | 1.15 m |
  | 5 | Purple finish arch (FINISH banner) | Center (0.5, 2.1), opening 0.9 m wide, 0–1.3 m above ground | 0.7 m |

  - Every gate has a pass zone named "Gate 1"–"Gate 5" (「關卡1」–「關卡5」 in Chinese), usable directly with "passed through object [Gate 1]?", "times object [Gate 1] was passed through" and "Reset pass record"; passing logs "🏁 Passed "Gate 1"". When running with "Start from takeoff position" ticked, the pass records reset automatically.
  - Frames, bars, panels, rings, walls, cones, oil drums, crates, tires and flagpoles all have collision boxes; hitting them bounces the drone and triggers the "collision" blocks (with names such as "Gate 2 panel" or "Oil drum").
  - Built-in example 21 "Race course: fly through gates 1–5 in order and land at the finish" flies this course; it switches the course layout automatically when loaded and checks whether all 5 gates were passed.
  - A reference route (tested: all 5 gates, no collisions): set takeoff position (0, −2.5) → take off 0.8 → fly to (0, −1.0) → altitude 0.3 → fly to (−0.85, −0.85) → (−0.85, 0.25) → altitude 1.6 → fly to (0.8, 0.2) → (0.8, 1.1) → altitude 1.15 → fly to (−0.5, 1.1) → (−0.5, 1.85) → altitude 0.7 → fly to (0.5, 1.75) → (0.5, 2.6) → land.
- **Course layout**: a set of objects in the 3 m × 6 m net cage, optionally with collision boxes; the drone bounces off them and triggers the "collision" blocks (what was hit = the object name).

Scene names, object names and messages in the scene files are written in Chinese and wrapped in `L('…')`; the English version shows the English from `lang/en.js`. Names you give your own objects are used as typed.

### Adding a backdrop

```js
DroneScenes.registerOutdoor({
    id: 'night',                    // unique id
    name: L('夜晚城市'),            // name shown in the menu (add "夜晚城市": "Night city" to lang/en.js)
    environment: {                  // sky, fog and light (optional, defaults used otherwise)
        background: 0x0b1020,
        fog: { color: 0x0b1020, near: 30, far: 160 },
        sky: { top: 0x020617, mid: 0x0f172a, horizon: 0x1e293b },
        hemi: { sky: 0x334155, ground: 0x111827, intensity: 0.5 },
        ambient: 0.15,
        sun: { color: 0xc7d2fe, intensity: 0.4 }
    },
    build(ctx) {
        // add everything to ctx.group; the whole group is removed and freed when switching scenes
        const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshStandardMaterial({ color: 0x1f2937 }));
        ground.rotation.x = -Math.PI / 2; ground.position.y = -0.04;
        ctx.group.add(ground);
    }
});
```

### Adding a course layout

Coordinates are field coordinates: X west→east (-1.5–1.5), Y south→north (-3–3), in meters.

```js
DroneScenes.registerIndoor({
    id: 'pillars',
    name: 'Pillar obstacles',
    build(ctx) {
        ctx.addBox({ x: 0, y: 1, w: 0.6, d: 0.6, h: 1.2, color: 0x3b82f6, name: 'Blue pillar' });
        ctx.addBox({ x: -0.8, y: -1, w: 0.4, d: 0.4, h: 0.4, z: 1.6, color: 0xf59e0b, name: 'Floating block' });
    }
});
```

`ctx` provides:

| Name | Description |
|---|---|
| `ctx.addBox({ x, y, w, d, h, z, color, name, collide, opacity })` | Places a box with a collision box (`collide: false` = looks only) |
| `ctx.addCollider({ x, y, w, d, h, z, name })` | Adds a collision box only, for shapes you build yourself |
| `ctx.addGate({ name, x, y, z, w, h, heading })` | A gate's pass zone (invisible, not solid): opening center (x, y), bottom z above ground, width w, height h, heading = facing. Blocks such as "passed through object [name]?" can check it |
| `ctx.group` | Add your own three.js objects here |
| `ctx.toWorld(x, y)` | Field coordinates → three.js world coordinates `{ x, z }` |
| `ctx.field` | `{ width: 3, length: 6, height: 3 }` |
| `ctx.util` | `mulberry32` (reproducible random numbers), `tint` (vertex colors), `canvasTex` (canvas textures), `merge` (merge meshes) |

Programs can also call `SceneManager.setOutdoor(id)` and `SceneManager.setIndoor(id)` to switch scenes, ready to be turned into blocks later.

## Scene editor (course layouts)

"Scene" → "🛠 Scene editor…" enters the built-in edit mode: the left side becomes the editing panel and the 3D view on the right becomes a top-down view (switchable to 3D). It starts with a blank layout; to change an existing layout, use "Open an existing layout…" (the one in use is marked). Objects placed by programs are cleared on entry, so only the layout is visible.

- **Add objects**: cube, sphere, cone, cylinder, ring, half ring arch, 3D number, pass zone, built-in images (people, goals, helipads, no landing, arrows), custom image (choose an image file, stored as base64).
- **Editing**: click to select; drag to move (snap to 5 / 25 / 50 cm or no snap; hold Alt to disable snapping temporarily); drag the green cone or Shift-drag an object to raise/lower it (0–3 m; floating objects show a green dashed line to the floor); drag the orange dot to rotate (15° snapping); drag the blue cube to scale proportionally; the properties panel edits name, position, height above ground, size, facing, pitch, roll, color and solidity.
- **Keyboard**: arrow keys nudge, PageUp / PageDown raise and lower, Q / E rotate 15°, Delete removes, Ctrl+Z / Ctrl+Y undo/redo, Ctrl+D duplicates.
- **Save & apply**: saves to the browser (localStorage `droneScene.user.v1`) and adds it to the course layout menu. **Apply only**: applies to the field for a test flight without saving (the menu name is marked " (unsaved)", gone after reloading). **Export js file**: downloads `indoor_<id>.js`.
- **Import**: "Scene" → "📂 Import scene file…" or the editor's "Open file…". **Only the data format exported by the scene editor is accepted** (`DroneScenes.registerIndoor({...JSON...})`, parsed as JSON and checked field by field; custom images must be png / jpeg / gif / webp base64); files containing code are rejected.
- An exported file can also go into `scenes/` with a line `<script src="scenes/indoor_<id>.js"></script>` in index.html to become a built-in layout; `registerIndoor` in `scene_registry.js` accepts `build()` or an `items` object list, and registering the same id again replaces it.
- **Scene objects and blocks**: scene objects are ordinary 3D objects (ImageObjects marked as scene), so blocks can move, rotate, remove them and check passes by name; before each run they are restored to the layout's positions and angles (removed ones come back, pass counts reset); "Remove all image objects" only clears objects placed by programs. Pass zones are invisible and not solid, shown only in the editor as translucent green frames; "Opening shape" can be rectangle or circle (ellipse), where the circle uses (x/a)² + (y/b)² ≤ 1 to check whether the drone's center passed through.
- The included sample layout `scenes/indoor_slalom.js` "Slalom practice (scene editor example)": a start helipad, 3 cones, red arrows, two cylinders holding a ring, and a finish helipad; open it in the editor with "Open an existing layout" to modify it.

## Fullscreen field view

- The "⛶ Fullscreen" button at the top: the 3D field fills the screen; press **Esc** or "🗗 Restore" to return.
- The "Settings" block "🖥 Field view [fullscreen / restore]": programs can switch it too. Browsers only allow real fullscreen within a few seconds after the user pressed a button, so put it at the start of the program; called too late, it fills the browser window instead (`#simPane.pseudo-full`, also restored with Esc).
- In fullscreen, "▶ Run" and "■ Stop" appear at the top, and the last 4 log messages are shown at the bottom center (`#fsLog`).

## Flight trace recording and analysis

- **Automatic recording**: one record per "Run"; without a program, a manual flight from takeoff (above 0.15 m) to landing (settled for 0.5 s) is one record. 20 samples per second, the last 12 records kept (in memory only, cleared on reload; export to keep them).
- **"〰 Trace" panel**: record list (choose A to analyze, tick B to compare), speed chart, totals (total time, distance, top speed, pauses, manual time, collisions), segment comparison (takeoff → each pass → landing), and automatic suggestions (the slowest segment and why: pauses, detours, speed, collisions).
- **3D trace**: hidden by default (still recorded); switch it with "Show trace" in the panel or the block "〰 3D trace line show / hide" (Settings, kept in sync with the checkbox); color = speed (blue slow → red fast) or control source (blue program / orange manual); green dots = passes, red = collisions, purple = marks; B is drawn in purple.
- **CSV export** (UTF-8 with BOM): samples `run_id, run_type, scene, drone_id, t, x, y, alt, heading, vx, vy, vz, speed, pitch, roll, throttle, stick_roll, stick_pitch, stick_yaw, stick_throttle, control, task, event, cam`; segment stats `segment, name, time_s, path_m, straight_m, avg_speed, max_speed, pause_s, manual_s, collisions`; or all records merged. The state + input columns can be used directly as imitation-learning training data. `drone_id` is `main` (leader) or `s1`–`s6` (followers); followers are recorded in the samples too, but the panel's analysis, segments and suggestions cover the leader only. `cam` is which drone the "active camera" was on (main, s1–s6); the `event` column also records key events (`key:J↓`, `key:J↑`), camera switches (`cam:s1`), broadcasts (`broadcast:found`) and speech (`voice:take off`).
- The block "📈 Trace mark (text)" (Settings) adds a mark to the record; the CSV event column shows `mark:text`.

## Fleet control

- **One leader + up to 6 followers**. The leader can be flown with the keyboard, PS2 gamepad and manual override, and has trace analysis; followers can only be controlled by blocks.
- "▶ When Run is pressed" has a dropdown: **control leader** / **control follower 1–6**. The flight, stick, sensing and collision blocks in that script act on the chosen drone.
- "Fleet" blocks: `🛸 Place follower N at X Y nose heading color`, `position X / position Y / altitude / heading / speed of (drone)`, `distance between A and B`, `follower N is out?`, `hit another drone?`.
- Followers are cleared before each run; a script controlling a follower waits up to 3 s (simulation time) for the follower to be placed, then reports an error.
- Leader only: manual control (keyboard, gamepad, manual control block) and set takeoff position. A follower's "Return to takeoff position" goes back to where it was placed. AI and snapshot blocks can be used in any script (see "Camera switching").
- **Out**: the leader hitting the net = mission failed (all scripts stop, as before); a follower hitting the net = that follower is out, lands automatically and its later flight blocks are skipped, while the other drones continue.
- **Drone-to-drone collisions**: the cages bounce off each other (not a failure), both drones record a collision, and "hit another drone?" becomes true.
- Follower messages in the log start with `[Follower N]`; the "🛸 Fleet" panel at the bottom-left of the 3D view lists each drone's altitude, position and state.
- Example 26: the leader leads, follower 1 flies the same waypoints, follower 2 follows the leader's right rear (triangle formation).

## Light show (tail light color, brightness, effects, glow)

- The leader and every follower have a **tail light** at the center of the body, equally bright from every side; the light blocks in the "Fleet" category change its color, brightness and effect. A lit tail light has a large **glow** (additive sprites, no point lights, so 7 drones stay smooth), the arm lights change color with it, and the cage can follow too.
- Blocks:
  - `💡 (target) tail light color (color) brightness (0–100) %`
  - `💡 (target) tail light brightness (0–100) %`: changes only the brightness and keeps the color; 0 turns it off
  - `💡 (target) light effect steady / blink / breathe / rainbow / off, N per second, delay N s between drones`: a group starts one after another in the order leader → follower 1 → follower 2…, for chasers and waves
  - `💡 (target) glow small 0.3 / medium 0.5 / large 0.8 (default) / extra large 1.2 m, cage keep its color / follow the light`
  - `💡 (target) lights back to normal`
  - The color block (9 colors) and `color red R green G blue B` (0–255 each; use variables for gradients); a color can also be written as `#ff8800`
  - `🌙 scene lighting night / dusk / day`: dims the ambient light and exposure (the glow is not affected) and is reapplied after a scene change
  - `🥅 arena cage hide / show`: temporarily hides the inflatable frame and safety net so they don't block the lights (picture only; the boundary and collisions are unchanged)
  - `🔢 follower numbers hide / show`: temporarily hides the number labels above the followers so only the lights show (the fleet panel and programs still use the numbers)
- Targets: this drone (the one this script controls), all, all followers, leader, follower 1–6 (followers must be placed first).
- Each run or reset restores the original light colors, returns the scene to day and shows the arena cage and follower numbers again.
- Example 42: swarm light show (night, cage and follower numbers hidden, Overview view, V formation, color changes, blinking, breathing wave, chaser, rainbow wave, RGB gradient).

## Starting view

- `🎥 main view Chase / Overview / Free / FPV` (bottom of the "Takeoff & attitude" category): the same as the on-screen View button or the C key. Put it at the start of the program to switch to that view when Run is pressed; use Overview to see everything when there are many objects, a moving person, a formation flight or a light show. It can also be switched while running.
- Example 22 (AI SSD person tracking) and Example 42 (light show) now start in Overview.

## Camera switching (leader / followers)

- Every follower also has front and down cameras. The "active camera" decides which drone is used for: the front / down camera feeds at the top-right, the chase / free / FPV main views, snapshots (keys 1, 2 and blocks), and AI recognition (YOLO, SSD, Teachable Machine). The overview is not affected.
- Switching: the block "📷 Switch camera to leader / follower N" (Fleet), key **N** (leader → placed followers → leader), or clicking a row in the fleet panel at the bottom-left. "active camera is X?" checks it.
- After switching, detection boxes and pose skeletons on screen are hidden (the detection data is kept). The camera feeds are labeled "Follower N" at the top-left with a green outline; the fleet panel marks the current row with 📷.
- The keyboard and gamepad still control the leader only (a hint appears when you watch a follower's camera). A follower must be placed before switching to it; when followers are removed (each run, reset) the camera returns to the leader.
- AI blocks (YOLO, SSD, Teachable Machine, Gemini vision) and snapshot blocks can be used in any script; their first dropdown chooses whose camera: "Active camera" follows switching, or name the leader or follower N directly without switching the view (boxes are only drawn on the active camera's feed). The image is captured the moment the detection block starts, so switching cameras during inference does not affect that result. The manual control block remains leader-only.
- Example 27: follower 1 uses its own camera and SSD to find and aim at a person while turning, then broadcasts "found" to make the leader land.

## Key events

- "Keyboard" category:
  - `⌨ When key X is pressed / released / held down (control leader / follower N)`: hat block. Pressed and released run once per press; held down runs once when pressed, then every 0.1 s (simulation time), skipped if the previous run has not finished.
  - `key X held?`, `seconds key X held`.
- Key menu: A–Z, 0–9, arrow keys, Space, Enter, Shift. Keys that already have a function are labeled " (default: climb)" etc. Esc and Ctrl combinations are not offered.
- **Default functions disabled**: when the program has an event block for a key, or uses "key X held? / seconds key X held", that key's default function (for example W climb, L land, C switch view) is disabled while running and only the blocks get it; it comes back after "Stop".
- Not affected by the keyboard lock of "When Run is pressed". After the main program finishes, key events keep listening until "Stop". Without "When Run is pressed" and only event blocks, the page enters manual flight mode (keys not used by blocks fly as usual).
- When the window loses focus, all held keys count as released (triggering "released"). Typing in a text field does not trigger events.
- Example 28: custom controls (Space takes off / lands, hold I / K for forward / back, J / L to turn). Example 29: two players (player 1 flies the leader with Q + WASD, player 2 flies follower 1 with U + IJKL).

## Broadcast messages

- "Broadcast" category: `📣 Broadcast X` (no waiting), `📣 Broadcast X and wait` (waits until every receiving script finishes), the hat `📣 When I receive X (control leader / follower N)`, and `last broadcast message`.
- The message text must match exactly (leading/trailing spaces ignored). If the receiving script is still running, it runs once more after finishing (nothing lost, nothing piled up). After the main program finishes, the program waits for receiving scripts to finish before ending.

## Speech recognition

- "Voice" category: `🎤 Speech language` (中文, English, 日本語), `🎤 Listen for a sentence, up to N s`, `speech result`, `speech result contains X?`, and the hat `🎤 When I hear X` (listens continuously while running and runs when what it hears contains X).
- Uses the browser's built-in Web Speech API: Chrome / Edge, microphone permission and internet; the page must be opened over https or from a local server. The default language follows the interface language. For testing, call `SPEECH.heard('take off')` in the console to simulate hearing a sentence.
- Example 31: voice commands (take off, forward, turn left, turn right, land).

## View and traces

- While a program runs the chase view follows the drone and the mouse can't turn it; with no program running and the drone stopped or hovering it can be dragged, zoomed and panned with the mouse. The overview can be adjusted with the mouse at any time, including while running, and the free view works as before. Double-click the 3D view to return to the current view's default position.
- Picking A / B or ticking "Show trace" in the trace panel frames the whole trace, ready for close inspection with the mouse. The FPV page works the same way: locked during the race, draggable while waiting or afterwards, and "View this trace" frames the trace.

## Cargo missions (magnet)

- The "Cargo" category (after Image objects): `📦 Place cargo` (name, position, height above ground, side in cm, weight in g, color, drop zone, normal / fragile), `🎯 Place drop zone`, `🧲 Descend and pick up cargo`, `🧲 Auto-align and pick up cargo`, `🧲 Descend and put down cargo: release N cm above what is below`, `🧲 Magnet on / off`, `🧲 Release cargo now`, plus cargo info, cargo state, drop zone info, payload / total weight / magnet limit / max lift, magnet distances, cargo name list, number of cargo, mission score, `🧲 Cargo settings` (magnet limit, weight effect, fragile max drop), `📦 Mission panel` and `📦 Clear…`.
- Pickup conditions: magnet within 3 cm of the cargo top, centered (40% of the side, 2–5 cm), speed < 0.3 m/s, within the magnet limit (default 300 g); failures are explained in the log.
- After pickup the total weight = 300 g drone + cargo: higher hover throttle, slower climbing, longer braking distance, slower turning, faster battery drain; picked up off center, the drone drifts to that side. Brushed motors can't hold about 480 g total, brushless about 1380 g.
- Release: the cargo falls from where it is (keeping the drone's speed) and rests on the ground, a cube platform or another cargo, sliding off if less than half overlaps; fragile cargo breaks when dropped from too high; hitting something faster than 0.8 m/s knocks held cargo off. The drone can also land on cube platforms or cargo.
- Mission score: 10 per delivered cargo + 2 per 100 g; −10 per broken, −3 per knock-off. A mission panel is shown on the left.
- The scene editor can lay out 📦 cargo and 🎯 drop zones; when flying by hand press **K** to toggle the magnet, and a controller can add a 7th value L1. Every follower has its own magnet.
- Examples 33 (pick up and deliver), 34 (sort by weight), 35 (stack tower).
- The FPV gate challenge has cargo missions too: the "Cargo mission" palette group (cargo, fragile cargo, drop zone); press K (or L1) in flight to toggle the magnet; sitting on a cargo doesn't count as landing; courses with cargo need every cargo delivered to finish, +5 s per broken cargo, +2 s per knock-off; two built-in courses "Delivery run" and "High platform stack".

## Gemini

- "AI Gemini" category (listed after AI TM): `✨ Gemini settings` (API key, model, max output tokens, temperature, assistant role), `✨ Ask Gemini` (chat, remembers context), `✨ Gemini vision (which drone) (front / down) (live image / cached image) prompt` (cached image = reuse the screenshot of the last vision analysis for follow-up questions; if none exists, a live image is taken), `Gemini reply`, `✨ Clear Gemini chat history`.
- Rewritten from the original Gemini blocks: the program now waits for the reply and puts it in "Gemini reply", so no callback hat block is needed. It calls `generativelanguage.googleapis.com` directly from the browser.
- The API key is like a password; it is removed by default when saving or sharing. On errors, "Gemini reply" starts with "(Error)" and the log explains why.
- Example 32: a man and a woman stand on the field; vision analysis counts the people, a second vision analysis on the cached image (the same screenshot) asks "Where are they standing?", and the drone hovers 8 s after showing the reply before landing.
- "Say" supports line breaks (type `\n` in the text) and Markdown (bold, italic, headings, lists, code, tables, quotes), so AI replies are shown formatted; multi-line messages appear as a card above the field for 4–15 s depending on length.

## Ghost replay

- Replays a trace record as a translucent purple drone (👻) on the same timeline as this flight (counted from Run or the manual takeoff); the total times are compared when this record ends.
- Panel: choose A in "〰 Trace" → "👻 Ghost (A)"; it starts together with the next run or takeoff; "Stop ghost" cancels.
- Blocks (Settings): `👻 Ghost replay fastest record / previous record / selected record (A)`, `👻 Stop ghost`. "Fastest" and "previous" only consider records that took off from the same position; with no record yet only a hint is shown. A ghost accompanies one record only.
- Example 30: ghost race.

## Project packing and sharing

- "Save" opens "Save / share project": project name, include scene settings (backdrop, course layout; a custom layout is packed in full), include ghost record (record A in the trace panel), remove Gemini API key (ticked by default).
- `⬇ Download project file`: `.json` in the format `{"format":"drone-soccer-project","version":1,"workspace":…,"scene":…,"ghost":[…]}`.
- `🔗 Copy share link`: the project is deflate-compressed and put in the URL as base64url `#project=…`, never passing through a server; opening it asks for confirmation. If the link is too long (many custom images), use a file instead.
- "Open" reads project files and is also compatible with old `.json` files that contain only blocks.
