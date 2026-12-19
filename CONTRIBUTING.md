# Contributing to MotionCraft

Thanks for helping make MotionCraft better! It's an unofficial community toolkit for [EffectCraft](https://github.com/storytold/effectcraft).

## Reporting a bug
Open an issue with the **Bug report** template and include:
- your EffectCraft version and operating system
- the tool or Library item you used
- the message shown in MotionCraft's status bar
- a screenshot if anything looks wrong

## Suggesting a tool
Open an issue with the **Tool idea** template. Describe what it should do and when you'd use it. Ideas for new expressions, layer tools and keyframe tools are all welcome.

## Changing the code
MotionCraft is a single file, `MotionCraft.jsx`, written in ExtendScript (ES3 JavaScript):
- no `let`, `const`, arrow functions, `forEach` or other newer JavaScript features
- wrap every change to a project in `run("<Name>", function () { ... })` so it's one undo step
- report results with `status("...", "ok" | "warn" | "err" | "info")`, never `alert()`
- keep drawing light: EffectCraft redraws the whole panel after every event

New Library items go in the `E(...)` (expressions) and `T(...)` (tools) lists. Please test changes in EffectCraft before opening a pull request.

## Original work only
Contributions must be your own work. Please don't copy code, names, artwork or branding from other plugins or products.
