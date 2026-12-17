<img width="1280" height="640" alt="Gemini_Generated_Image_8bdffdd5a5fcf069" src="https://github.com/user-attachments/assets/f7e696bf-abd3-46d0-8fdb-72a2beed15b8" />

MotionCraft

An animation toolkit panel for EffectCraft.

MotionCraft is a single-file ScriptUI panel (MotionCraft.jsx) that puts easing, anchor points, layer tools and a library of 88 expressions and tools one click away. It docks inside EffectCraft, has a custom dark interface, and reports everything in a status bar with no pop-up dialogs.

Features
Easing
Live cubic-bezier curve preview with draggable handles
Ease Out and Ease In sliders (0 to 100%)
Six one-click presets: Linear, Ease, Ease In, Ease Out, Expo, Overshoot
Read loads the easing of the selected keyframes back into the curve
Optional auto-apply when you release a slider or handle
Anchor Point
3×3 grid: move the anchor to any corner, edge or center of the layer
Uses the layer's real bounds at the current time, so text and shape layers work
Adjusts Position so the layer doesn't move on screen, including scaled, rotated, parented and 3D layers
Shift+Click moves the anchor only
Tools
Tool	What it does
Null	Creates CTRL_Null_# at the center of the selection and parents the unparented layers to it
Clone	Duplicates layers in place and selects the copies
Focus	Isolates the selection with solo and shy; click again to restore
Center	Centers layers in the comp
Stagger	Offsets layers in time by a frame count, top-down or bottom-up
Reverse	Reverses the selected keyframes in time
Spread	Spaces 3+ layers evenly (Shift: vertically)
Trim	Trims layers to their keyframes (Shift: to the work area)
Precomp	Precomposes the selection (Shift: leave attributes)
Unparent	Removes parents without moving layers
Expressions
Excite: inertial bounce after each keyframe, with Amplitude, Frequency and Decay sliders
Loop: loops keyframes as a repeating cycle (Shift: back and forth)
Wiggle: random wiggle with Freq and Amount sliders
Library (88 items)

Ten categories, switched with tabs:

Category	Count	Examples
Motion	12	Smooth Wiggle, Seamless Wiggle, Impact Shake, Orbit, Hover, Figure Eight
Rot/Scale	10	Sway, Pendulum, Spin, Pulse, Heartbeat, Elastic Pop In, Squash & Stretch
Time	12	Loop In, Continue Motion, Delay, Cascade by Index, Speed, Reverse Time
Link	9	Look at Center, Auto Orient, Follow Layer Above, Snap to Grid, Keep in Frame
Color	8	Blink, Auto Fade, Flicker, Breathe, Hue Cycle, Random Color
Text	9	Number Counter, Countdown, Typewriter, Decode, Word by Word
Utility	8	Smooth, Clamp Value, Multiply, Round Values, Random Offset
Align	8 tools	Align Left/Center/Right/Top/Middle/Bottom, Fit to Comp, Fill Comp
Layers	7 tools	Sequence, Shuffle, Rename, Split at Playhead, Adjustment Layer, Scatter
Keys	5 tools	Bake Expressions, Clear Expressions, Expressions On/Off, Keys to Playhead, Hold Keys
fx items add an expression. Their settings appear as named sliders in Effect Controls. Click again to remove it along with its sliders.
run items are one-off actions that can be undone.
MotionCraft never overwrites an expression you wrote yourself.
Interface
Docks in an EffectCraft panel or opens as a floating window
Fills the space it's given and adapts to resizing
Smooth scrolling, sliding sections and a collapsible settings panel
Every action is a single undo step named MotionCraft: <action>
Settings are remembered between sessions where EffectCraft supports it
Installation
Download MotionCraft.jsx from the latest release.
In EffectCraft, run the file with Run Script File…, or however your build loads .jsx scripts. It opens as a floating window.
To dock it, place MotionCraft.jsx in EffectCraft's ScriptUI panels folder if your build has one, restart EffectCraft and open it from the Window menu.

No other files, images or build steps are needed.

Quick start
Select some keyframes and click an easing preset.
Select a layer and click a node in the anchor grid.
Open Library → Motion, select a layer and click Smooth Wiggle. Adjust it with the sliders in Effect Controls.
Watch the status bar at the bottom for feedback.
Settings

Click the gear icon in the header:

Auto-apply easing on release
Stagger bottom to top
Focus uses shy only (no solo)
Smooth animations: turn off if animations stutter on your machine
Notes and limitations
The Overshoot preset only overshoots on single-value properties or Position with separate dimensions. On combined Position it changes speed only.
Anchor compensation for 3D layers rotated on several axes at once assumes a fixed rotation order. 2D layers are exact.
Animations depend on EffectCraft redrawing the panel mid-action. If it doesn't, panels snap open and closed instead.
Hue Cycle and Random Color need a color property selected, such as a Fill effect's color.
Contributing

Bug reports and ideas are welcome. When reporting a problem, please include:

your EffectCraft version and operating system
the tool or library item you used
the message shown in the status bar
a screenshot if it's a layout issue
License

See LICENSE.

MotionCraft is an independent project and isn't affiliated with EffectCraft.
MotionCraft

An animation toolkit panel for EffectCraft.

MotionCraft is a single-file ScriptUI panel (MotionCraft.jsx) that puts easing, anchor points, layer tools and a library of 88 expressions and tools one click away. It docks inside EffectCraft, has a custom dark interface, and reports everything in a status bar with no pop-up dialogs.

Features
Easing
Live cubic-bezier curve preview with draggable handles
Ease Out and Ease In sliders (0 to 100%)
Six one-click presets: Linear, Ease, Ease In, Ease Out, Expo, Overshoot
Read loads the easing of the selected keyframes back into the curve
Optional auto-apply when you release a slider or handle
Anchor Point
3×3 grid: move the anchor to any corner, edge or center of the layer
Uses the layer's real bounds at the current time, so text and shape layers work
Adjusts Position so the layer doesn't move on screen, including scaled, rotated, parented and 3D layers
Shift+Click moves the anchor only
Tools
Tool	What it does
Null	Creates CTRL_Null_# at the center of the selection and parents the unparented layers to it
Clone	Duplicates layers in place and selects the copies
Focus	Isolates the selection with solo and shy; click again to restore
Center	Centers layers in the comp
Stagger	Offsets layers in time by a frame count, top-down or bottom-up
Reverse	Reverses the selected keyframes in time
Spread	Spaces 3+ layers evenly (Shift: vertically)
Trim	Trims layers to their keyframes (Shift: to the work area)
Precomp	Precomposes the selection (Shift: leave attributes)
Unparent	Removes parents without moving layers
Expressions
Excite: inertial bounce after each keyframe, with Amplitude, Frequency and Decay sliders
Loop: loops keyframes as a repeating cycle (Shift: back and forth)
Wiggle: random wiggle with Freq and Amount sliders
Library (88 items)

Ten categories, switched with tabs:

Category	Count	Examples
Motion	12	Smooth Wiggle, Seamless Wiggle, Impact Shake, Orbit, Hover, Figure Eight
Rot/Scale	10	Sway, Pendulum, Spin, Pulse, Heartbeat, Elastic Pop In, Squash & Stretch
Time	12	Loop In, Continue Motion, Delay, Cascade by Index, Speed, Reverse Time
Link	9	Look at Center, Auto Orient, Follow Layer Above, Snap to Grid, Keep in Frame
Color	8	Blink, Auto Fade, Flicker, Breathe, Hue Cycle, Random Color
Text	9	Number Counter, Countdown, Typewriter, Decode, Word by Word
Utility	8	Smooth, Clamp Value, Multiply, Round Values, Random Offset
Align	8 tools	Align Left/Center/Right/Top/Middle/Bottom, Fit to Comp, Fill Comp
Layers	7 tools	Sequence, Shuffle, Rename, Split at Playhead, Adjustment Layer, Scatter
Keys	5 tools	Bake Expressions, Clear Expressions, Expressions On/Off, Keys to Playhead, Hold Keys
fx items add an expression. Their settings appear as named sliders in Effect Controls. Click again to remove it along with its sliders.
run items are one-off actions that can be undone.
MotionCraft never overwrites an expression you wrote yourself.
Interface
Docks in an EffectCraft panel or opens as a floating window
Fills the space it's given and adapts to resizing
Smooth scrolling, sliding sections and a collapsible settings panel
Every action is a single undo step named MotionCraft: <action>
Settings are remembered between sessions where EffectCraft supports it
Installation
Download MotionCraft.jsx from the latest release.
In EffectCraft, run the file with Run Script File…, or however your build loads .jsx scripts. It opens as a floating window.
To dock it, place MotionCraft.jsx in EffectCraft's ScriptUI panels folder if your build has one, restart EffectCraft and open it from the Window menu.

No other files, images or build steps are needed.

Quick start
Select some keyframes and click an easing preset.
Select a layer and click a node in the anchor grid.
Open Library → Motion, select a layer and click Smooth Wiggle. Adjust it with the sliders in Effect Controls.
Watch the status bar at the bottom for feedback.
Settings

Click the gear icon in the header:

Auto-apply easing on release
Stagger bottom to top
Focus uses shy only (no solo)
Smooth animations: turn off if animations stutter on your machine
Notes and limitations
The Overshoot preset only overshoots on single-value properties or Position with separate dimensions. On combined Position it changes speed only.
Anchor compensation for 3D layers rotated on several axes at once assumes a fixed rotation order. 2D layers are exact.
Animations depend on EffectCraft redrawing the panel mid-action. If it doesn't, panels snap open and closed instead.
Hue Cycle and Random Color need a color property selected, such as a Fill effect's color.
Contributing

Bug reports and ideas are welcome. When reporting a problem, please include:

your EffectCraft version and operating system
the tool or library item you used
the message shown in the status bar
a screenshot if it's a layout issue
License

See LICENSE.

MotionCraft is an independent project and isn't affiliated with EffectCraft.
MotionCraft

An animation toolkit panel for EffectCraft.

MotionCraft is a single-file ScriptUI panel (MotionCraft.jsx) that puts easing, anchor points, layer tools and a library of 88 expressions and tools one click away. It docks inside EffectCraft, has a custom dark interface, and reports everything in a status bar with no pop-up dialogs.

Features
Easing
Live cubic-bezier curve preview with draggable handles
Ease Out and Ease In sliders (0 to 100%)
Six one-click presets: Linear, Ease, Ease In, Ease Out, Expo, Overshoot
Read loads the easing of the selected keyframes back into the curve
Optional auto-apply when you release a slider or handle
Anchor Point
3×3 grid: move the anchor to any corner, edge or center of the layer
Uses the layer's real bounds at the current time, so text and shape layers work
Adjusts Position so the layer doesn't move on screen, including scaled, rotated, parented and 3D layers
Shift+Click moves the anchor only
Tools
Tool	What it does
Null	Creates CTRL_Null_# at the center of the selection and parents the unparented layers to it
Clone	Duplicates layers in place and selects the copies
Focus	Isolates the selection with solo and shy; click again to restore
Center	Centers layers in the comp
Stagger	Offsets layers in time by a frame count, top-down or bottom-up
Reverse	Reverses the selected keyframes in time
Spread	Spaces 3+ layers evenly (Shift: vertically)
Trim	Trims layers to their keyframes (Shift: to the work area)
Precomp	Precomposes the selection (Shift: leave attributes)
Unparent	Removes parents without moving layers
Expressions
Excite: inertial bounce after each keyframe, with Amplitude, Frequency and Decay sliders
Loop: loops keyframes as a repeating cycle (Shift: back and forth)
Wiggle: random wiggle with Freq and Amount sliders
Library (88 items)

Ten categories, switched with tabs:

Category	Count	Examples
Motion	12	Smooth Wiggle, Seamless Wiggle, Impact Shake, Orbit, Hover, Figure Eight
Rot/Scale	10	Sway, Pendulum, Spin, Pulse, Heartbeat, Elastic Pop In, Squash & Stretch
Time	12	Loop In, Continue Motion, Delay, Cascade by Index, Speed, Reverse Time
Link	9	Look at Center, Auto Orient, Follow Layer Above, Snap to Grid, Keep in Frame
Color	8	Blink, Auto Fade, Flicker, Breathe, Hue Cycle, Random Color
Text	9	Number Counter, Countdown, Typewriter, Decode, Word by Word
Utility	8	Smooth, Clamp Value, Multiply, Round Values, Random Offset
Align	8 tools	Align Left/Center/Right/Top/Middle/Bottom, Fit to Comp, Fill Comp
Layers	7 tools	Sequence, Shuffle, Rename, Split at Playhead, Adjustment Layer, Scatter
Keys	5 tools	Bake Expressions, Clear Expressions, Expressions On/Off, Keys to Playhead, Hold Keys
fx items add an expression. Their settings appear as named sliders in Effect Controls. Click again to remove it along with its sliders.
run items are one-off actions that can be undone.
MotionCraft never overwrites an expression you wrote yourself.
Interface
Docks in an EffectCraft panel or opens as a floating window
Fills the space it's given and adapts to resizing
Smooth scrolling, sliding sections and a collapsible settings panel
Every action is a single undo step named MotionCraft: <action>
Settings are remembered between sessions where EffectCraft supports it
Installation
Download MotionCraft.jsx from the latest release.
In EffectCraft, run the file with Run Script File…, or however your build loads .jsx scripts. It opens as a floating window.
To dock it, place MotionCraft.jsx in EffectCraft's ScriptUI panels folder if your build has one, restart EffectCraft and open it from the Window menu.

No other files, images or build steps are needed.

Quick start
Select some keyframes and click an easing preset.
Select a layer and click a node in the anchor grid.
Open Library → Motion, select a layer and click Smooth Wiggle. Adjust it with the sliders in Effect Controls.
Watch the status bar at the bottom for feedback.
Settings

Click the gear icon in the header:

Auto-apply easing on release
Stagger bottom to top
Focus uses shy only (no solo)
Smooth animations: turn off if animations stutter on your machine
Notes and limitations
The Overshoot preset only overshoots on single-value properties or Position with separate dimensions. On combined Position it changes speed only.
Anchor compensation for 3D layers rotated on several axes at once assumes a fixed rotation order. 2D layers are exact.
Animations depend on EffectCraft redrawing the panel mid-action. If it doesn't, panels snap open and closed instead.
Hue Cycle and Random Color need a color property selected, such as a Fill effect's color.
Contributing

Bug reports and ideas are welcome. When reporting a problem, please include:

your EffectCraft version and operating system
the tool or library item you used
the message shown in the status bar
a screenshot if it's a layout issue
License

See LICENSE.

MotionCraft is an independent project and isn't affiliated with EffectCraft.
