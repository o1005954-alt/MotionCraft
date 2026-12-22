<p align="center"><img src="assets/banner.jpg" alt="MotionCraft: every animation tool you reach for, one click away. Unofficial community toolkit for EffectCraft." width="100%"></p>

<p align="center">
  <a href="https://github.com/o1005954-alt/MotionCraft/releases/latest"><img alt="Latest release" src="https://img.shields.io/github/v/release/o1005954-alt/MotionCraft?style=flat-square&labelColor=161618&color=3B82F6&label=release"></a>
  <a href="https://github.com/o1005954-alt/MotionCraft/releases"><img alt="Downloads" src="https://img.shields.io/github/downloads/o1005954-alt/MotionCraft/total?style=flat-square&labelColor=161618&color=3B82F6"></a>
  <img alt="150 tools and expressions" src="https://img.shields.io/badge/library-150_tools-8B5CF6?style=flat-square&labelColor=161618">
  <a href="https://github.com/storytold/effectcraft"><img alt="For EffectCraft" src="https://img.shields.io/badge/for-EffectCraft-8B5CF6?style=flat-square&labelColor=161618"></a>
  <a href="LICENSE"><img alt="MIT license" src="https://img.shields.io/github/license/o1005954-alt/MotionCraft?style=flat-square&labelColor=161618&color=3B82F6"></a>
</p>

<p align="center">
  <a href="https://o1005954-alt.github.io/MotionCraft/exam/"><b>Take the Easing Exam</b></a> ·
  <a href="#features">Features</a> ·
  <a href="#installation">Install</a> ·
  <a href="#quick-start">Quick start</a> ·
  <a href="CHANGELOG.md">Changelog</a> ·
  <a href="CONTRIBUTING.md">Contributing</a> ·
  <a href="https://github.com/o1005954-alt/MotionCraft/issues/new/choose">Report a bug</a>
</p>

<p align="center"><img src="assets/stats.svg" alt="150 tools and expressions, 11 categories, 1 .jsx file, 0 dependencies" width="100%"></p>

<p align="center">
  <img src="assets/feature-easing.svg" alt="Easing: drag the curve or pick a preset" width="32%">
  <img src="assets/feature-anchor.svg" alt="Anchor grid: nine points, the layer stays put" width="32%">
  <img src="assets/feature-library.svg" alt="Library: 150 searchable tools and expressions" width="32%">
</p>

<p align="center"><img src="assets/how-it-works.svg" alt="How it works: 1 select layers or keyframes, 2 click a tool or expression, 3 fine-tune with sliders" width="100%"></p>

# MotionCraft

**An animation toolkit panel for [EffectCraft](https://github.com/storytold/effectcraft).**

MotionCraft is a single-file ScriptUI panel (`MotionCraft.jsx`) that puts easing, anchor points, layer tools and a searchable library of 150 expressions and tools one click away. It docks inside EffectCraft, has a custom dark interface, and reports everything in a status bar with no pop-up dialogs.

---

## Features

### Easing
- Live cubic-bezier curve preview with **draggable handles**
- **Ease Out** and **Ease In** sliders (0 to 100%)
- Six one-click presets: **Linear, Ease, Ease In, Ease Out, Expo, Overshoot**
- **Read** loads the easing of the selected keyframes back into the curve
- **Save** your own curves as custom presets (up to 6); Shift+Click one to delete it

<p align="center"><img src="assets/demo-easing.svg" alt="Animated demo: the same move with Linear, Ease and Overshoot timing" width="100%"></p>
- Applies automatically when you release a slider or handle

### Anchor Point
- 3×3 grid: move the anchor to any corner, edge or center of the layer
- Uses the layer's real bounds at the current time, so text and shape layers work
- Adjusts Position so the layer **doesn't move on screen**, including scaled, rotated, parented and 3D layers
- **Shift+Click** moves the anchor only

### Tools
| Tool | What it does |
|---|---|
| **Null** | Creates `CTRL_Null_#` at the center of the selection and parents the unparented layers to it |
| **Clone** | Duplicates layers in place and selects the copies |
| **Focus** | Isolates the selection with solo and shy; click again to restore |
| **Center** | Centers layers in the comp |
| **Stagger** | Offsets layers in time by a frame count, top-down or bottom-up |
| **Reverse** | Reverses the selected keyframes in time |
| **Spread** | Spaces 3+ layers evenly (Shift: vertically) |
| **Trim** | Trims layers to their keyframes (Shift: to the work area) |
| **Precomp** | Precomposes the selection (Shift: leave attributes) |
| **Unparent** | Removes parents without moving layers |

### Color & Poses
- **Colour picker:** 12 hues in 5 shades plus a row of greys. Click a square to recolour the selected layers: shape fills, text colour, or a Fill effect on solids and other layers
- **Hex field:** type an exact colour such as `#FF8800`
- **Random** gives each selected layer a different vivid colour
- **Pose A / B / C:** save the selected layers' position, scale, rotation, opacity and anchor, then click to apply the pose again. Animated properties get a keyframe at the playhead, for quick pose-to-pose animation (Shift+Click saves over a slot)

### Expressions
- **Excite**: inertial bounce after each keyframe, with Amplitude, Frequency and Decay sliders
- **Loop**: loops keyframes as a repeating cycle (Shift: back and forth)
- **Wiggle**: random wiggle with Freq and Amount sliders

### Library (150 items)

<p align="center"><img src="assets/categories.svg" alt="Library categories with item counts" width="100%"></p>

Eleven categories plus **Favorites**, **Recent** and **Mine**, switched with tabs:

| Category | Count | Examples |
|---|---|---|
| Motion | 16 | Smooth Wiggle, Seamless Wiggle, Gravity Bounce, Orbit, Noise Drift, Slide In |
| Rot/Scale | 13 | Sway, Pendulum, Spin, Heartbeat, Elastic Pop In, Jelly, Wind Sway, Spin In |
| Time | 15 | Loop In, Ping-Pong Loop, Delay, Cascade by Index, Stutter, Loop Range |
| Link | 12 | Look at Center, Auto Orient, Follow / Orbit / Lag Behind Layer Above |
| Color | 11 | Blink, Auto Fade, Flicker, Beat Flash, Opacity by Speed, Hue Cycle |
| Text | 13 | Number Counter, Countdown, Typewriter, Decode, Clock, Title Case |
| Utility | 8 | Smooth, Clamp Value, Multiply, Round Values, Random Offset |
| Align | 8 tools | Align Left/Center/Right/Top/Middle/Bottom, Fit to Comp, Fill Comp |
| Arrange | 12 tools | Grid, Circle, Spiral, Wave, Line Up, Stack, Match Size, Random Rotation |
| Layers | 20 tools | Sequence, Parent Chain, Reverse Layer Order, Cut at Playhead, Duplicate with Offset |
| Keys | 22 tools | Ease All Keys, Nudge, Stretch/Compress, Snap to Frames, Clean Keys, Bake Expressions |

**Finding things**
- **Find** box: searches names and descriptions across every category
- **Star** any row to add it to **Favorites**
- **Recent** shows the last 8 items you used
- The **Quick bar** at the top of the panel holds up to 6 favorites and recent items, so they're one click away
- **Mine** keeps expressions you save from your own layers: select properties with expressions and click **Save Selected Expressions**, then apply them anywhere (Shift+Click one to delete it)
- The **Repeat** button in the header runs the last tool you used again

**Using items**
- **fx** items add an expression. Their settings appear as named sliders in Effect Controls. Click again to remove it along with its sliders.
- **run** items are one-off actions that can be undone.
- MotionCraft never overwrites an expression you wrote yourself.

### Full catalog

<details>
<summary><b>Motion</b> (16)</summary>

| Item | Type | What it does |
|---|---|---|
| **Smooth Wiggle** | fx | Soft, layered random drift |
| **Wiggle X Only** | fx | Random motion on the horizontal axis |
| **Wiggle Y Only** | fx | Random motion on the vertical axis |
| **Seamless Wiggle** | fx | Wiggle that loops perfectly |
| **Stepped Wiggle** | fx | Choppy, stop-motion wiggle |
| **Jitter** | fx | New random offset every frame |
| **Impact Shake** | fx | Hard shake that settles down |
| **Orbit** | fx | Circles around its position |
| **Hover** | fx | Gentle up-and-down float |
| **Drift** | fx | Moves at a constant speed |
| **Spiral Out** | fx | Orbit with a growing radius |
| **Figure Eight** | fx | Loops along a figure-8 path |
| **Gravity Bounce** | fx | Drops in and bounces to rest |
| **Slide In** | fx | Glides in from the left at the layer start |
| **Sine Wave X** | fx | Swings smoothly left and right |
| **Noise Drift** | fx | Smooth, organic wandering |

</details>

<details>
<summary><b>Rot/Scale</b> (13)</summary>

| Item | Type | What it does |
|---|---|---|
| **Sway** | fx | Rocks back and forth |
| **Pendulum** | fx | Swing that slowly comes to rest |
| **Spin** | fx | Rotates continuously |
| **Pulse** | fx | Breathes bigger and smaller |
| **Heartbeat** | fx | Double thump on a beat |
| **Elastic Pop In** | fx | Scales up from zero with a wobble |
| **Squash & Stretch** | fx | Stretches with movement speed |
| **Uniform Scale** | fx | Locks every axis to X scale |
| **Counter Scale** | fx | Cancels out the parent's scale |
| **Counter Rotate** | fx | Stays upright inside a rotating parent |
| **Jelly** | fx | Squishy wobble on X and Y |
| **Wind Sway** | fx | Gusty, uneven rocking |
| **Spin In** | fx | Spins into place at the layer start |

</details>

<details>
<summary><b>Time</b> (15)</summary>

| Item | Type | What it does |
|---|---|---|
| **Loop In** | fx | Repeats the keys before the first one |
| **Loop Offset** | fx | Repeats and keeps building on itself |
| **Continue Motion** | fx | Keeps going at the last speed |
| **Loop In & Out** | fx | Cycles before and after the keys |
| **Loop Last Keys** | fx | Cycles only the last N keyframes |
| **Delay** | fx | Plays the animation later |
| **Cascade by Index** | fx | Each layer starts a bit later |
| **Speed** | fx | Plays the animation faster or slower |
| **Hold Frames** | fx | Steps the animation at a low frame rate |
| **Reverse Time** | fx | Plays the animation backwards |
| **Random Delay** | fx | Random start offset per layer |
| **Freeze Frame** | fx | Holds the value from one frame |
| **Ping-Pong Loop** | fx | Plays the keys forward then backward |
| **Stutter** | fx | Repeats short chunks of the animation |
| **Loop Range** | fx | Loops between two times you choose |

</details>

<details>
<summary><b>Link</b> (12)</summary>

| Item | Type | What it does |
|---|---|---|
| **Look at Center** | fx | Points toward the comp center |
| **Look at Layer Above** | fx | Points toward the layer above |
| **Auto Orient** | fx | Faces the direction it moves |
| **Follow Layer Above** | fx | Trails the layer above |
| **Copy Layer Above** | fx | Same transform value as the layer above |
| **Mirror Layer Above** | fx | Mirrors the layer above left to right |
| **Snap to Grid** | fx | Rounds the position to a grid |
| **Keep in Frame** | fx | Never leaves the comp edges |
| **Lock to Center** | fx | Pinned to the comp center |
| **Orbit Layer Above** | fx | Circles around the layer above |
| **Lag Behind Layer Above** | fx | Follows the layer above with a soft lag |
| **Scale by Distance** | fx | Smaller toward the edges of the frame |

</details>

<details>
<summary><b>Color</b> (11)</summary>

| Item | Type | What it does |
|---|---|---|
| **Blink** | fx | Switches on and off |
| **Auto Fade** | fx | Fades in and out at the layer ends |
| **Flicker** | fx | Random brightness flicker |
| **Breathe** | fx | Slow fade up and down |
| **Random Strobe** | fx | Randomly on or off |
| **Distance Fade** | fx | Fades out away from the center |
| **Hue Cycle** | fx | Rotates through the color wheel (select a color property) |
| **Random Color** | fx | Different color per layer (select a color property) |
| **Fade In by Index** | fx | Each layer fades in a little later |
| **Beat Flash** | fx | Bright on each beat, then dims |
| **Opacity by Speed** | fx | More visible the faster it moves |

</details>

<details>
<summary><b>Text</b> (13)</summary>

| Item | Type | What it does |
|---|---|---|
| **Number Counter** | fx | Shows a slider value as text |
| **Number with Commas** | fx | 1234567 becomes 1,234,567 |
| **Timecode** | fx | Shows the current timecode |
| **Countdown** | fx | Counts down as m:ss |
| **Typewriter** | fx | Types the text out with a cursor |
| **Decode** | fx | Scrambled letters resolve into the text |
| **Uppercase** | fx | Shows the text in capitals |
| **Word by Word** | fx | Reveals one word at a time |
| **Frame Number** | fx | Shows the current frame |
| **Random Number** | fx | A new random number at a set rate |
| **Today's Date** | fx | Shows the current date (YYYY-MM-DD) |
| **Clock** | fx | Comp time as HH:MM:SS |
| **Title Case** | fx | Capitalizes Every Word |

</details>

<details>
<summary><b>Utility</b> (8)</summary>

| Item | Type | What it does |
|---|---|---|
| **Smooth** | fx | Smooths out jittery animation |
| **Clamp Value** | fx | Keeps the value between Min and Max |
| **Multiply** | fx | Scales the value by a percentage |
| **Offset** | fx | Adds the same amount to every axis |
| **Round Values** | fx | Rounds to whole numbers |
| **Invert Opacity** | fx | 100% becomes 0% and back |
| **Random Offset** | fx | Fixed random offset per layer |
| **Index Step X** | fx | Offsets each layer by its index |

</details>

<details>
<summary><b>Align</b> (8)</summary>

| Item | Type | What it does |
|---|---|---|
| **Align Left** | run | Left edges to the comp (Shift: to the selection) |
| **Align Center** | run | Horizontal centers to the comp (Shift: selection) |
| **Align Right** | run | Right edges to the comp (Shift: to the selection) |
| **Align Top** | run | Top edges to the comp (Shift: to the selection) |
| **Align Middle** | run | Vertical centers to the comp (Shift: selection) |
| **Align Bottom** | run | Bottom edges to the comp (Shift: to the selection) |
| **Fit to Comp** | run | Scales down or up to fit inside and centers |
| **Fill Comp** | run | Scales to cover the whole frame and centers |

</details>

<details>
<summary><b>Arrange</b> (12)</summary>

| Item | Type | What it does |
|---|---|---|
| **Grid** | run | Lays out the selected layers in a centered grid |
| **Circle** | run | Places the selected layers around a circle |
| **Line Up** | run | Spaces layers evenly across the middle |
| **Stack** | run | Spaces layers evenly down the middle |
| **Random Rotation** | run | Rotates each layer randomly, up to 30 degrees (Shift: 180) |
| **Random Scale** | run | Scales each layer randomly between 60 and 140% |
| **Match Size** | run | Scales layers to the width of the top selected layer |
| **Mirror Position** | run | Flips layers to the other side of the comp |
| **Spiral** | run | Arranges layers in a sunflower spiral |
| **Wave** | run | Arranges layers along a sine wave |
| **Rotate Evenly** | run | Spreads rotations evenly around 360 degrees |
| **Jitter Positions** | run | Nudges layers randomly by up to 20px (Shift: 80px) |

</details>

<details>
<summary><b>Layers</b> (20)</summary>

| Item | Type | What it does |
|---|---|---|
| **Sequence** | run | Plays layers one after another (Shift: overlap) |
| **Shuffle** | run | Random order, stagger frames apart |
| **Rename** | run | Numbers layers from the first name (Name 01...) |
| **Split at Playhead** | run | Cuts layers in two at the current time |
| **Background Solid** | run | Adds a dark solid at the bottom |
| **Adjustment Layer** | run | Adds one above the selection |
| **Scatter** | run | Random positions across the comp |
| **Reverse Layer Order** | run | Flips the stacking order of the selected layers |
| **Parent Chain** | run | Parents each selected layer to the one above it |
| **Parent to Layer Above** | run | Parents each layer to whatever is right above it |
| **Extend to Comp** | run | Makes layers last the whole comp |
| **Cut Start at Playhead** | run | Moves the layer start to the current time |
| **Cut End at Playhead** | run | Moves the layer end to the current time |
| **Random Labels** | run | Gives each layer a random label color |
| **Lock / Unlock** | run | Locks the selection, or unlocks it if all are locked |
| **Duplicate with Offset** | run | 4 copies, each later by the stagger frames and offset 20px |
| **Select by Label** | run | Selects every layer with the same label color |
| **Select Children** | run | Adds layers parented to the selection |
| **Reset Transform** | run | Scale 100%, rotation 0, opacity 100% (unanimated only) |
| **Motion Blur On/Off** | run | Toggles motion blur on the selected layers |

</details>

<details>
<summary><b>Keys</b> (22)</summary>

| Item | Type | What it does |
|---|---|---|
| **Bake Expressions** | run | Turns expressions into keyframes |
| **Clear Expressions** | run | Removes expressions from the selection |
| **Expressions On/Off** | run | Switches selected expressions on or off |
| **Keys to Playhead** | run | Moves selected keys to start at the current time |
| **Hold Keys** | run | Toggles hold on the selected keys |
| **Ease All Keys** | run | Applies the current curve to every key on the selection |
| **Select All Keys** | run | Selects every keyframe on the selected properties or layers |
| **Nudge Keys Back** | run | Moves selected keys 1 frame earlier (Shift: 5) |
| **Nudge Keys Forward** | run | Moves selected keys 1 frame later (Shift: 5) |
| **Stretch Keys x2** | run | Doubles the time between selected keys |
| **Compress Keys x0.5** | run | Halves the time between selected keys |
| **Spread Keys Evenly** | run | Spaces 3+ selected keys evenly in time |
| **Ping-Pong Keys** | run | Adds a mirrored copy after the selected keys |
| **Key at Playhead** | run | Adds a keyframe on the selected properties |
| **Clean Keys** | run | Removes keys that don't change anything |
| **Marker at Playhead** | run | Adds a marker on the selected layers (or the comp if none) |
| **Markers from Keys** | run | Adds a layer marker at each selected keyframe |
| **Clear Markers** | run | Removes all markers from the selected layers |
| **Check Expressions** | run | Finds expressions with errors and selects their layers |
| **Snap Keys to Frames** | run | Moves selected keys onto whole frames |
| **Randomize Key Timing** | run | Shifts each selected key by up to 2 frames (Shift: 5) |
| **Delete Keys After Playhead** | run | Removes keys later than the current time |

</details>

### Interface
- Docks in an EffectCraft panel or opens as a floating window
- Fills the space it's given, scrolls with the mouse wheel, and has collapsible sections
- Built to stay light: EffectCraft redraws script panels after every event, so MotionCraft keeps each redraw small
- Every action is a single undo step named `MotionCraft: <action>`
- Favorites, recent items and your last Library tab are remembered between sessions

---

## Installation

1. Download `MotionCraft.jsx` from the [latest release](../../releases/latest).
2. In EffectCraft, run the file with **Run Script File…**, or however your build loads `.jsx` scripts. It opens as a floating window.
3. To dock it, place `MotionCraft.jsx` in EffectCraft's ScriptUI panels folder if your build has one, restart EffectCraft and open it from the **Window** menu.

No other files, images or build steps are needed.

---

## Quick start

1. Select some keyframes and click an easing preset.
2. Select a layer and click a node in the anchor grid.
3. Type "wiggle" in the Library's **Find** box, select a layer and click **Smooth Wiggle**. Adjust it with the sliders in Effect Controls.
4. Click the star on tools you like, and they'll appear in the Quick bar at the top.
5. Watch the status bar at the bottom for feedback.

---

## Notes and limitations

- The **Overshoot** preset only overshoots on single-value properties or Position with separate dimensions. On combined Position it changes speed only.
- Anchor compensation for 3D layers rotated on several axes at once assumes a fixed rotation order. 2D layers are exact.
- EffectCraft adds a thin sideways scrollbar when a script panel scrolls vertically. Collapsing sections you don't use avoids scrolling altogether.
- Shift+Click options (anchor only, ±5 frames, align to selection, and so on) read Shift from the click itself, so they work in EffectCraft.
- **Hue Cycle** and **Random Color** need a color property selected, such as a Fill effect's color.

---

## FAQ

<details>
<summary><b>Is MotionCraft made by the EffectCraft team?</b></summary>

No. MotionCraft is an independent, unofficial community toolkit. For problems with EffectCraft itself, use the [EffectCraft project](https://github.com/storytold/effectcraft/issues).
</details>

<details>
<summary><b>Does it cost anything?</b></summary>

No. MotionCraft is free and open source under the [MIT license](LICENSE).
</details>

<details>
<summary><b>Will it change my project in ways I can't undo?</b></summary>

Every action is a single undo step named `MotionCraft: <action>`, so one **Undo** reverses it. Expressions you wrote yourself are never overwritten.
</details>

<details>
<summary><b>How do I remove an expression MotionCraft added?</b></summary>

Click the same Library item again on the same properties: it removes the expression along with its sliders. **Clear Expressions** (Keys) removes all expressions from the selection.
</details>

<details>
<summary><b>Why is there a thin sideways scrollbar?</b></summary>

EffectCraft adds it when a script panel scrolls vertically. Collapsing sections you don't use avoids scrolling altogether.
</details>

<details>
<summary><b>Can I use my own expressions?</b></summary>

Yes. Select properties that have expressions and click **Library → Mine → Save Selected Expressions**. They stay in the Library for every project.
</details>

## Contributing

Bug reports and ideas are welcome — see [CONTRIBUTING.md](CONTRIBUTING.md). When reporting a problem, please include:
- your EffectCraft version and operating system
- the tool or library item you used
- the message shown in the status bar
- a screenshot if it's a layout issue

---

## License

See [LICENSE](LICENSE).

MotionCraft is an independent project and isn't affiliated with EffectCraft.

---

<p align="center">
  <img src="assets/logo.svg" alt="MotionCraft logo" width="56"><br>
  <b>MotionCraft</b> · every animation tool you reach for, one click away<br>
  <sub>An unofficial community toolkit for <a href="https://github.com/storytold/effectcraft">EffectCraft</a> · <a href="LICENSE">MIT license</a> · <a href="CHANGELOG.md">Changelog</a></sub>
</p>
