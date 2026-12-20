<p align="center"><img src="assets/banner.jpg" alt="MotionCraft: every animation tool you reach for, one click away. Unofficial community toolkit for EffectCraft." width="100%"></p>

<p align="center">
  <a href="https://github.com/o1005954-alt/MotionCraft/releases/latest"><img alt="Latest release" src="https://img.shields.io/github/v/release/o1005954-alt/MotionCraft?style=flat-square&labelColor=161618&color=3B82F6&label=release"></a>
  <a href="https://github.com/o1005954-alt/MotionCraft/releases"><img alt="Downloads" src="https://img.shields.io/github/downloads/o1005954-alt/MotionCraft/total?style=flat-square&labelColor=161618&color=3B82F6"></a>
  <img alt="147 tools and expressions" src="https://img.shields.io/badge/library-147_tools-8B5CF6?style=flat-square&labelColor=161618">
  <a href="https://github.com/storytold/effectcraft"><img alt="For EffectCraft" src="https://img.shields.io/badge/for-EffectCraft-8B5CF6?style=flat-square&labelColor=161618"></a>
  <a href="LICENSE"><img alt="MIT license" src="https://img.shields.io/github/license/o1005954-alt/MotionCraft?style=flat-square&labelColor=161618&color=3B82F6"></a>
</p>

<p align="center">
  <a href="#features">Features</a> ·
  <a href="#installation">Install</a> ·
  <a href="#quick-start">Quick start</a> ·
  <a href="CHANGELOG.md">Changelog</a> ·
  <a href="CONTRIBUTING.md">Contributing</a> ·
  <a href="https://github.com/o1005954-alt/MotionCraft/issues/new/choose">Report a bug</a>
</p>

# MotionCraft

**An animation toolkit panel for [EffectCraft](https://github.com/storytold/effectcraft).**

MotionCraft is a single-file ScriptUI panel (`MotionCraft.jsx`) that puts easing, anchor points, layer tools and a searchable library of 147 expressions and tools one click away. It docks inside EffectCraft, has a custom dark interface, and reports everything in a status bar with no pop-up dialogs.

---

## Features

### Easing
- Live cubic-bezier curve preview with **draggable handles**
- **Ease Out** and **Ease In** sliders (0 to 100%)
- Six one-click presets: **Linear, Ease, Ease In, Ease Out, Expo, Overshoot**
- **Read** loads the easing of the selected keyframes back into the curve
- **Save** your own curves as custom presets (up to 6); Shift+Click one to delete it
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

### Expressions
- **Excite**: inertial bounce after each keyframe, with Amplitude, Frequency and Decay sliders
- **Loop**: loops keyframes as a repeating cycle (Shift: back and forth)
- **Wiggle**: random wiggle with Freq and Amount sliders

### Library (147 items)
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
| Keys | 19 tools | Ease All Keys, Nudge, Stretch/Compress, Snap to Frames, Clean Keys, Bake Expressions |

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
