/*
 * =============================================================================
 *  MotionCraft 4.5 - Animation toolkit panel for EffectCraft
 *  https://github.com/storytold/effectcraft
 * =============================================================================
 *
 *  HOW TO LOAD IN EFFECTCRAFT
 *  --------------------------
 *  This is a single-file ExtendScript / ScriptUI panel. It needs no images,
 *  libraries or build step.
 *
 *  1. Floating window: run the file from EffectCraft's script runner (the
 *     "Run Script File..." command, or however your EffectCraft build runs
 *     .jsx files). MotionCraft opens as a resizable floating palette.
 *  2. Dockable panel: put MotionCraft.jsx in EffectCraft's ScriptUI panels
 *     folder (if your build has one), restart EffectCraft, then open it from
 *     the Window menu. When EffectCraft passes a Panel object to the script,
 *     MotionCraft draws itself inside it and docks like a native panel.
 *  3. MotionCraft never writes files or touches the network, so it needs no
 *     extra scripting permissions.
 *
 *  The script detects which host objects exist (CompItem, PropertyType,
 *  KeyframeEase...). If something it needs is missing, it reports that in
 *  the status bar instead of crashing.
 *
 *  FEATURES
 *  --------
 *  - Easing: live cubic-bezier preview with draggable handles, Ease Out /
 *    Ease In sliders, six one-click presets (Linear, Ease, Ease In, Ease Out,
 *    Expo, Overshoot), plus Read (pull influence from selected keys).
 *  - Anchor: 3x3 grid. Click moves the anchor point to the layer bounds
 *    (sourceRectAtTime at the current time) and compensates Position through
 *    the layer's scale/rotation/orientation, so nothing moves on screen.
 *    Shift+Click moves the anchor only.
 *  - Tools: Null (parent selection to a centred CTRL_Null_#), Clone,
 *    Focus (solo/shy isolate + restore), Center, Stagger, Reverse keys.
 *  - Excite: inertial bounce expression with Amplitude/Frequency/Decay
 *    sliders on the layer, plus Remove.
 *  - Status bar for all feedback. No alert() popups.
 * =============================================================================
 */

(function MotionCraftPanel(thisObj) {

    var NAME = "MotionCraft";
    // EffectCraft's ScriptUI re-lays out and redraws the whole panel after every
    // script event, so MotionCraft keeps events and drawing to a minimum there.
    var EC_HOST = false;
    try { EC_HOST = (typeof __uiSnapshot === "function"); } catch (eHost) {}
    var SHIFT = false; // Shift state of the click being handled (read from the click event)
    var VERSION = "4.5";
    var SETTINGS_SECTION = "MotionCraft_EffectCraft";
    var EXCITE_TAG = "// MotionCraft Excite";
    var OVERSHOOT_K = 3; // outgoing speed multiplier for the Overshoot preset

    // =========================================================================
    //  Colours & fonts
    // =========================================================================
    function hex(h, a) {
        h = h.replace("#", "");
        function c3(v) { return Math.round(v * 1000) / 1000; }
        return [
            c3(parseInt(h.substr(0, 2), 16) / 255),
            c3(parseInt(h.substr(2, 2), 16) / 255),
            c3(parseInt(h.substr(4, 2), 16) / 255),
            (a === undefined) ? 1 : a
        ];
    }

    var C = {
        bg:        hex("#161618"),
        card:      hex("#222226"),
        cardHi:    hex("#2A2A30"),
        cardDown:  hex("#1B1B1F"),
        border:    hex("#323238"),
        borderHi:  hex("#4A4A53"),
        grid:      hex("#2B2B31"),
        accent:    hex("#3B82F6"),
        accentHi:  hex("#60A5FA"),
        accentDn:  hex("#2563EB"),
        accentDim: hex("#1E3A66"),
        violet:    hex("#8B5CF6"),
        violetDim: hex("#3B2D63"),
        text:      hex("#F4F4F5"),
        muted:     hex("#A1A1AA"),
        faint:     hex("#63636B"),
        ok:        hex("#22C55E"),
        warn:      hex("#F59E0B"),
        err:       hex("#EF4444")
    };

    function mkFont(style, size) {
        try { return ScriptUI.newFont("dialog", style, size); } catch (e) { return null; }
    }
    var F = {
        title: mkFont("BOLD", 12),
        bold:  mkFont("BOLD", 10),
        label: mkFont("REGULAR", 10),
        small: mkFont("REGULAR", 9),
        tiny:  mkFont("BOLD", 8)
    };

    // =========================================================================
    //  Settings (persisted when the host supports app.settings)
    // =========================================================================
    function loadSetting(key, def) {
        try {
            if (app.settings && app.settings.haveSetting(SETTINGS_SECTION, key)) {
                return app.settings.getSetting(SETTINGS_SECTION, key);
            }
        } catch (e) {}
        return def;
    }
    function saveSetting(key, val) {
        try { app.settings.saveSetting(SETTINGS_SECTION, key, String(val)); } catch (e) {}
    }
    function num(v, def) { var n = parseFloat(v); return isNaN(n) ? def : n; }

    var S = {
        easeOut:      num(loadSetting("easeOut", "33"), 33),
        easeIn:       num(loadSetting("easeIn", "33"), 33),
        mode:         loadSetting("mode", "bezier"),           // bezier | linear | overshoot
        preset:       loadSetting("preset", "ease"),
        autoApply:    loadSetting("autoApply", "true") === "true",
        staggerFrames: num(loadSetting("staggerFrames", "2"), 2),
        staggerDesc:  loadSetting("staggerDesc", "false") === "true",
        focusShyOnly: loadSetting("focusShyOnly", "false") === "true",
        smooth:       loadSetting("smooth", "true") === "true",
        nativeScroll: loadSetting("nativeScroll", "true") === "true",
        hover:        loadSetting("hover", "false") === "true",
        lastAnchor:   -1,
        focus:        null,   // { comp, records[], hideShy }
        drag:         null    // curve handle being dragged: "out" | "in"
    };
    if (S.mode !== "bezier" && S.mode !== "linear" && S.mode !== "overshoot") { S.mode = "bezier"; }
    // No settings panel: these behaviours are fixed.
    S.autoApply = true; S.focusShyOnly = false; S.nativeScroll = true; S.hover = false; S.smooth = false;

    function saveEaseState() {
        saveSetting("easeOut", S.easeOut);
        saveSetting("easeIn", S.easeIn);
        saveSetting("mode", S.mode);
        saveSetting("preset", S.preset || "");
    }

    // =========================================================================
    //  Drawing helpers
    // =========================================================================
    function brush(g, c) { return g.newBrush(g.BrushType.SOLID_COLOR, c); }
    function pen(g, c, w) { return g.newPen(g.PenType.SOLID_COLOR, c, w || 1); }

    function q(v) { return Math.round(v * 2) / 2; }
    var DY = 0; // vertical drawing offset for controls trimmed at the scroll edge
    function rrPath(g, x, y, w, h, r) {
        y += DY;
        r = Math.max(0, Math.min(r, w / 2, h / 2));
        g.newPath();
        if (r < 0.75) { g.rectPath(q(x), q(y), q(w), q(h)); return; }
        var seg = 2;
        var cs = [[x + r, y + r, 180], [x + w - r, y + r, 270], [x + w - r, y + h - r, 0], [x + r, y + h - r, 90]];
        for (var c = 0; c < 4; c++) {
            for (var i = 0; i <= seg; i++) {
                var a = (cs[c][2] + 90 * i / seg) * Math.PI / 180;
                var px = cs[c][0] + r * Math.cos(a);
                var py = cs[c][1] + r * Math.sin(a);
                if (c === 0 && i === 0) { g.moveTo(q(px), q(py)); } else { g.lineTo(q(px), q(py)); }
            }
        }
        g.closePath();
    }
    function fillRR(g, x, y, w, h, r, c) { rrPath(g, x, y, w, h, r); g.fillPath(brush(g, c)); }
    function strokeRR(g, x, y, w, h, r, c, lw) { rrPath(g, x + 0.5, y + 0.5, w - 1, h - 1, r); g.strokePath(pen(g, c, lw || 1)); }
    // EffectCraft repaints the panel background itself and rebuilds every drawing on
    // each refresh, so clearing and forced repaints are skipped there (less work per frame).
    function clear(g, w, h) { if (EC_HOST) { return; } g.newPath(); g.rectPath(0, 0, w, h); g.fillPath(brush(g, C.bg)); }

    function poly(g, pts, c, lw, closed) {
        if (!pts.length) { return; }
        g.newPath();
        g.moveTo(q(pts[0][0]), q(pts[0][1] + DY));
        for (var i = 1; i < pts.length; i++) { g.lineTo(q(pts[i][0]), q(pts[i][1] + DY)); }
        if (closed) { g.closePath(); }
        g.strokePath(pen(g, c, lw || 1));
    }
    function circle(g, cx, cy, r, c) { cy += DY; g.newPath(); g.ellipsePath(q(cx - r), q(cy - r), q(r * 2), q(r * 2)); g.fillPath(brush(g, c)); }
    function ring(g, cx, cy, r, c, lw) { cy += DY; g.newPath(); g.ellipsePath(q(cx - r), q(cy - r), q(r * 2), q(r * 2)); g.strokePath(pen(g, c, lw || 1)); }

    function measure(g, s, f) {
        try {
            var m = f ? g.measureString(s, f) : g.measureString(s);
            return [m[0] !== undefined ? m[0] : m.width, m[1] !== undefined ? m[1] : m.height];
        } catch (e) { return [s.length * 6, 12]; }
    }
    function txt(g, s, c, x, y, f) {
        y = q(y + DY); x = q(x);
        var p = pen(g, c, 1);
        if (f) { g.drawString(s, p, x, y, f); } else { g.drawString(s, p, x, y); }
    }
    function txtC(g, s, c, cx, cy, f) { var m = measure(g, s, f); txt(g, s, c, cx - m[0] / 2, cy - m[1] / 2, f); }

    function bez(p1x, p1y, p2x, p2y, t) {
        var u = 1 - t;
        return [3 * u * u * t * p1x + 3 * u * t * t * p2x + t * t * t,
                3 * u * u * t * p1y + 3 * u * t * t * p2y + t * t * t];
    }

    // Forces a ScriptUI control to redraw (changing its text invalidates it).
    function repaint(el) {
        if (!el || EC_HOST) { return; }
        try { el.__tick = !el.__tick; el.text = el.__tick ? " " : ""; } catch (e) {}
    }

    function al(el, h, v) { el.__al = [h, v]; try { el.alignment = [h, v]; } catch (e) {} }

    // Drag tracking that only listens to mouse moves while a drag is active
    // (each listened event triggers a full panel refresh in EffectCraft).
    function attachDrag(el, onStart, onMove, onEnd) {
        var active = false;
        function move(e) { if (active) { onMove(e); } }
        function end() {
            if (!active) { return; }
            active = false;
            try { el.removeEventListener("mousemove", move); } catch (e1) {}
            try { el.removeEventListener("mouseup", end); } catch (e2) {}
            try { el.removeEventListener("mouseout", end); } catch (e3) {}
            onEnd();
        }
        el.addEventListener("mousedown", function (e) {
            if (onStart(e) === false) { return; }
            active = true;
            el.addEventListener("mousemove", move);
            el.addEventListener("mouseup", end);
            el.addEventListener("mouseout", end);
        });
    }

    // False if the control or any container above it is hidden (no need to draw it).
    function shownChain(el) {
        while (el) {
            try { if (el.visible === false) { return false; } } catch (e) { return true; }
            el = el.parent;
        }
        return true;
    }

    // Custom-drawn interactive control (a button whose drawing we own).
    function mkCtl(parent, w, h, drawFn, tip) {
        var b = parent.add("button", undefined, "");
        b.preferredSize = [w, h];
        b.__ps = [w, h];
        b.__hover = false;
        b.__down = false;
        if (tip && !EC_HOST) { b.helpTip = tip; }
        b.onDraw = function (ds) {
            if (!shownChain(this)) { return; }
            var hov = this.__hover || !!(ds && ds.mouseOver);
            var dn = this.__down || !!(ds && ds.leftButtonPressed);
            var cut = this.__cut || 0, fh = this.__fullH || this.size[1];
            DY = -cut;
            try { drawFn.call(this, this.graphics, this.size[0], fh, hov, dn); } catch (e) {}
            DY = 0;
        };
        // Every listener costs a full panel refresh per event in EffectCraft, so
        // hover/press highlights are optional there.
        if (!EC_HOST || S.hover) {
            b.addEventListener("mouseover", function () { b.__hover = true; repaint(b); });
            b.addEventListener("mouseout", function () { b.__hover = false; b.__down = false; repaint(b); });
        }
        if (!EC_HOST) {
            b.addEventListener("mousedown", function () { b.__down = true; repaint(b); });
            b.addEventListener("mouseup", function () { b.__down = false; repaint(b); });
        }
        b.addEventListener("click", function (e) {
            if (typeof b.__action !== "function") { return; }
            SHIFT = !!(e && e.shiftKey);
            try { b.__action(e); } catch (err) { status("Error: " + (err.message || err), "err"); }
            SHIFT = false;
        });
        return b;
    }

    // Static custom-drawn area (no interaction).
    function mkStatic(parent, w, h, drawFn) {
        var g = parent.add("group");
        g.preferredSize = [w, h];
        g.__ps = [w, h];
        g.onDraw = function () {
            if (!shownChain(this)) { return; }
            var cut = this.__cut || 0, fh = this.__fullH || this.size[1];
            DY = -cut;
            try { drawFn.call(this, this.graphics, this.size[0], fh); } catch (e) {}
            DY = 0;
        };
        return g;
    }

    // Standard button face: kind = "primary" | "tool" | "ghost"
    function drawFace(g, w, h, hov, dn, kind, active) {
        clear(g, w, h);
        var R = 8;
        if (kind === "primary") {
            fillRR(g, 0, 0, w, h, R, dn ? C.accentDn : (hov ? C.accentHi : C.accent));
            // soft sheen on the top half, fading toward violet at the bottom edge
            fillRR(g, 1, 1, w - 2, h / 2, R - 1, [1, 1, 1, dn ? 0.04 : 0.12]);
            fillRR(g, 1, h - 3, w - 2, 2, 1, [C.violet[0], C.violet[1], C.violet[2], 0.55]);
            return;
        }
        var fill = dn ? C.cardDown : (hov ? C.cardHi : C.card);
        if (active) { fill = dn ? C.cardDown : C.accentDim; }
        fillRR(g, 0, 0, w, h, R, fill);
        strokeRR(g, 0, 0, w, h, R, active ? C.accent : (hov ? C.borderHi : C.border), 1);
        // 1px top highlight for a subtle raised look
        poly(g, [[R, 1.5], [w - R, 1.5]], [1, 1, 1, active ? 0.10 : 0.05], 1);
    }

    // =========================================================================
    //  Icons (drawn around cx, cy; ~16px box)
    // =========================================================================
    function drawIcon(g, name, cx, cy, c) {
        var i;
        switch (name) {
            case "null":
                strokeRR(g, cx - 7, cy - 7, 14, 14, 3, c, 1.5);
                poly(g, [[cx - 3, cy], [cx + 3, cy]], C.violet, 1.5);
                poly(g, [[cx, cy - 3], [cx, cy + 3]], C.violet, 1.5);
                break;
            case "clone":
                strokeRR(g, cx - 8, cy - 8, 11, 11, 3, C.faint, 1.5);
                fillRR(g, cx - 3, cy - 3, 11, 11, 3, C.bg);
                strokeRR(g, cx - 3, cy - 3, 11, 11, 3, c, 1.5);
                break;
            case "focus":
                ring(g, cx, cy, 7, c, 1.5);
                circle(g, cx, cy, 2.5, C.violet);
                break;
            case "center":
                poly(g, [[cx - 8, cy - 4], [cx - 8, cy - 8], [cx - 4, cy - 8]], c, 1.5);
                poly(g, [[cx + 4, cy - 8], [cx + 8, cy - 8], [cx + 8, cy - 4]], c, 1.5);
                poly(g, [[cx + 8, cy + 4], [cx + 8, cy + 8], [cx + 4, cy + 8]], c, 1.5);
                poly(g, [[cx - 4, cy + 8], [cx - 8, cy + 8], [cx - 8, cy + 4]], c, 1.5);
                circle(g, cx, cy, 2.5, C.violet);
                break;
            case "stagger":
                for (i = 0; i < 3; i++) { fillRR(g, cx - 8 + i * 4, cy - 7 + i * 5, 8, 3.5, 1.5, i === 1 ? C.violet : c); }
                break;
            case "reverse":
                poly(g, [[cx - 7, cy - 3], [cx + 7, cy - 3]], c, 1.5);
                poly(g, [[cx + 3, cy - 6.5], [cx + 7, cy - 3], [cx + 3, cy + 0.5]], c, 1.5);
                poly(g, [[cx + 7, cy + 4], [cx - 7, cy + 4]], C.violet, 1.5);
                poly(g, [[cx - 3, cy + 0.5], [cx - 7, cy + 4], [cx - 3, cy + 7.5]], C.violet, 1.5);
                break;
            case "undo":
                var pts = [];
                for (i = 0; i <= 10; i++) {
                    var a = (200 - i * 23) * Math.PI / 180;
                    pts.push([cx + 5.5 * Math.cos(a), cy + 1 - 5.5 * Math.sin(a)]);
                }
                poly(g, pts, c, 1.5);
                poly(g, [[cx - 8.5, cy - 2.5], [cx - 5.2, cy + 3], [cx - 1, cy - 1]], c, 1.5);
                break;
            case "gear":
                ring(g, cx, cy, 3.5, c, 1.5);
                for (i = 0; i < 8; i++) {
                    var b2 = i * Math.PI / 4;
                    poly(g, [[cx + 5.5 * Math.cos(b2), cy + 5.5 * Math.sin(b2)], [cx + 7.5 * Math.cos(b2), cy + 7.5 * Math.sin(b2)]], c, 2);
                }
                break;
            case "loop":
                var lp = [];
                for (i = 0; i <= 14; i++) {
                    var la = (40 + i * 20) * Math.PI / 180;
                    lp.push([cx + 6.5 * Math.cos(la), cy + 6.5 * Math.sin(la)]);
                }
                poly(g, lp, c, 1.5);
                poly(g, [[cx + 7.5, cy - 6.5], [cx + 5, cy - 3.5], [cx + 1.5, cy - 5.5]], C.violet, 1.5);
                break;
            case "wiggle":
                poly(g, [[cx - 8, cy + 1], [cx - 5, cy - 4], [cx - 2, cy + 5], [cx + 1, cy - 6], [cx + 4, cy + 3], [cx + 8, cy - 2]], c, 1.5);
                break;
            case "spread":
                fillRR(g, cx - 8, cy - 4, 4, 8, 1.5, c);
                fillRR(g, cx - 2, cy - 4, 4, 8, 1.5, C.violet);
                fillRR(g, cx + 4, cy - 4, 4, 8, 1.5, c);
                poly(g, [[cx - 8, cy + 7], [cx + 8, cy + 7]], C.faint, 1);
                break;
            case "trim":
                poly(g, [[cx - 4, cy - 7], [cx - 7, cy - 7], [cx - 7, cy + 7], [cx - 4, cy + 7]], c, 1.5);
                poly(g, [[cx + 4, cy - 7], [cx + 7, cy - 7], [cx + 7, cy + 7], [cx + 4, cy + 7]], c, 1.5);
                fillRR(g, cx - 4, cy - 1.5, 8, 3, 1.5, C.violet);
                break;
            case "precomp":
                strokeRR(g, cx - 8, cy - 8, 16, 16, 3, c, 1.5);
                fillRR(g, cx - 3.5, cy - 3.5, 7, 7, 2, C.violet);
                break;
            case "unparent":
                ring(g, cx - 4, cy + 2, 3.5, c, 1.5);
                ring(g, cx + 4, cy - 2, 3.5, c, 1.5);
                poly(g, [[cx - 7, cy - 7], [cx + 7, cy + 7]], C.err, 1.5);
                break;
            case "excite":
                var p2 = [];
                for (i = 0; i <= 24; i++) {
                    var tt = i / 24;
                    p2.push([cx - 8 + 16 * tt, cy - 6 * Math.sin(tt * 4 * Math.PI) * Math.exp(-3 * tt)]);
                }
                poly(g, p2, c, 1.5);
                break;
        }
    }

    // =========================================================================
    //  Host helpers
    // =========================================================================
    function hostOK() {
        try { return (typeof app !== "undefined") && !!app.project; } catch (e) { return false; }
    }

    function activeComp() {
        try {
            if (!hostOK()) { return null; }
            var it = app.project.activeItem;
            if (!it) { return null; }
            if (typeof CompItem !== "undefined" && it instanceof CompItem) { return it; }
            if (it.layers && it.frameDuration && typeof it.numLayers === "number") { return it; }
        } catch (e) {}
        return null;
    }

    function needComp() {
        if (!hostOK()) { status("No EffectCraft project found", "err"); return null; }
        var c = activeComp();
        if (!c) { status("Open a composition first", "warn"); }
        return c;
    }

    function selLayers(comp) {
        var out = [], s = comp.selectedLayers;
        for (var i = 0; i < s.length; i++) { out.push(s[i]); }
        return out;
    }

    function run(undoName, fn) {
        var opened = false;
        try {
            app.beginUndoGroup(NAME + ": " + undoName);
            opened = true;
            fn();
        } catch (e) {
            status(undoName + " failed: " + (e.message || e), "err");
        } finally {
            if (opened) { try { app.endUndoGroup(); } catch (e2) {} }
        }
    }

    function isLeaf(p) {
        try {
            if (typeof PropertyType !== "undefined") { return p.propertyType === PropertyType.PROPERTY; }
        } catch (e) {}
        return typeof p.numKeys === "number";
    }

    function isSpatial(p) {
        try {
            var t = p.propertyValueType;
            return t === PropertyValueType.TwoD_SPATIAL || t === PropertyValueType.ThreeD_SPATIAL;
        } catch (e) { return false; }
    }

    function easeDims(p) {
        try {
            var t = p.propertyValueType;
            if (t === PropertyValueType.TwoD) { return 2; }
            if (t === PropertyValueType.ThreeD) { return 3; }
        } catch (e) {}
        return 1;
    }

    function selectedKeyProps(comp, minKeys) {
        var out = [], sp = comp.selectedProperties;
        for (var i = 0; i < sp.length; i++) {
            var p = sp[i];
            try {
                if (isLeaf(p) && p.numKeys > 0) {
                    var sk = p.selectedKeys;
                    if (sk && sk.length >= minKeys) { out.push(p); }
                }
            } catch (e) {}
        }
        return out;
    }

    function layerOfProp(p) { return p.propertyGroup(p.propertyDepth); }

    function propPath(p) {
        var path = [], cur = p;
        while (cur && cur.propertyDepth > 0) { path.unshift(cur.propertyIndex); cur = cur.parentProperty; }
        return path;
    }
    function resolvePath(layer, path) {
        var cur = layer;
        for (var i = 0; i < path.length; i++) { cur = cur.property(path[i]); }
        return cur;
    }

    function walkProps(group, fn) {
        var n = 0;
        try { n = group.numProperties; } catch (e) { return; }
        for (var i = 1; i <= n; i++) {
            var p = group.property(i);
            if (!p) { continue; }
            if (isLeaf(p)) { fn(p); } else { walkProps(p, fn); }
        }
    }

    function trySet(obj, key, val) { try { obj[key] = val; return true; } catch (e) { return false; } }
    function tryGet(obj, key, def) { try { var v = obj[key]; return (v === undefined) ? def : v; } catch (e) { return def; } }

    function makeEase(speed, infl) { return new KeyframeEase(speed, Math.max(0.1, Math.min(100, infl))); }
    function repeatEase(e, n) { var a = []; for (var i = 0; i < n; i++) { a.push(makeEase(e.speed, e.influence)); } return a; }

    // Sets temporal ease, retrying with other dimension counts if the host disagrees.
    function setEase(p, k, inArr, outArr) {
        try { p.setTemporalEaseAtKey(k, inArr, outArr); return true; } catch (e) {}
        var tries = [1, 2, 3];
        for (var i = 0; i < tries.length; i++) {
            try { p.setTemporalEaseAtKey(k, repeatEase(inArr[0], tries[i]), repeatEase(outArr[0], tries[i])); return true; } catch (e2) {}
        }
        return false;
    }

    // =========================================================================
    //  Vector / matrix maths (y-down comp space)
    // =========================================================================
    function pad3(v) {
        if (typeof v === "number") { return [v, 0, 0]; }
        return [v[0] || 0, v[1] || 0, (v.length > 2 ? v[2] : 0) || 0];
    }
    function addVec(v, d) {
        if (typeof v === "number") { return v + d[0]; }
        var o = [];
        for (var i = 0; i < v.length; i++) { o.push(v[i] + (d[i] || 0)); }
        return o;
    }
    function rotX(a) { var c = Math.cos(a), s = Math.sin(a); return [[1, 0, 0], [0, c, -s], [0, s, c]]; }
    function rotY(a) { var c = Math.cos(a), s = Math.sin(a); return [[c, 0, s], [0, 1, 0], [-s, 0, c]]; }
    function rotZ(a) { var c = Math.cos(a), s = Math.sin(a); return [[c, -s, 0], [s, c, 0], [0, 0, 1]]; }
    function mm(a, b) {
        var o = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
        for (var i = 0; i < 3; i++) { for (var j = 0; j < 3; j++) { o[i][j] = a[i][0] * b[0][j] + a[i][1] * b[1][j] + a[i][2] * b[2][j]; } }
        return o;
    }
    function mv(m, v) {
        return [m[0][0] * v[0] + m[0][1] * v[1] + m[0][2] * v[2],
                m[1][0] * v[0] + m[1][1] * v[1] + m[1][2] * v[2],
                m[2][0] * v[0] + m[2][1] * v[1] + m[2][2] * v[2]];
    }
    function ident() { return [[1, 0, 0], [0, 1, 0], [0, 0, 1]]; }
    function inv3(m) {
        var a = m[0][0], b = m[0][1], c = m[0][2], d = m[1][0], e = m[1][1], f = m[1][2], g = m[2][0], h = m[2][1], k = m[2][2];
        var A = e * k - f * h, B = -(d * k - f * g), Cc = d * h - e * g;
        var det = a * A + b * B + c * Cc;
        if (Math.abs(det) < 1e-10) { return null; }
        var id = 1 / det;
        return [[A * id, -(b * k - c * h) * id, (b * f - c * e) * id],
                [B * id, (a * k - c * g) * id, -(a * f - c * d) * id],
                [Cc * id, -(a * h - b * g) * id, (a * e - b * d) * id]];
    }
    function deg(v) { return v * Math.PI / 180; }
    function rotXYZ(x, y, z) { return mm(rotZ(deg(z)), mm(rotY(deg(y)), rotX(deg(x)))); }

    function propVal(p, t) { return p.valueAtTime(t, false); }

    // Rotation * Scale part of a layer's own transform.
    function layerLinear(L, t) {
        var tr = L.transform;
        var s = pad3(propVal(tr.scale, t));
        if (!(tr.scale.value instanceof Array) || tr.scale.value.length < 3) { s[2] = 100; }
        var Sm = [[s[0] / 100, 0, 0], [0, s[1] / 100, 0], [0, 0, s[2] / 100]];
        var R;
        if (L.threeDLayer) {
            var o = pad3(propVal(tr.orientation, t));
            var rx = propVal(tr.property("ADBE Rotate X"), t);
            var ry = propVal(tr.property("ADBE Rotate Y"), t);
            var rz = propVal(tr.property("ADBE Rotate Z"), t);
            R = mm(rotXYZ(o[0], o[1], o[2]), rotXYZ(rx, ry, rz));
        } else {
            R = rotZ(deg(propVal(tr.rotation, t)));
        }
        return mm(R, Sm);
    }

    function getPos(L, t) {
        var tr = L.transform;
        var sep = false;
        try { sep = tr.position.dimensionsSeparated; } catch (e) {}
        if (sep) {
            return [propVal(tr.property("ADBE Position_0"), t),
                    propVal(tr.property("ADBE Position_1"), t),
                    L.threeDLayer ? propVal(tr.property("ADBE Position_2"), t) : 0];
        }
        return pad3(propVal(tr.position, t));
    }

    function shiftProp(p, d) {
        if (p.numKeys > 0) {
            for (var k = 1; k <= p.numKeys; k++) { p.setValueAtKey(k, addVec(p.keyValue(k), d)); }
        } else {
            p.setValue(addVec(p.value, d));
        }
    }

    function shiftPosition(L, d) {
        var tr = L.transform;
        var sep = false;
        try { sep = tr.position.dimensionsSeparated; } catch (e) {}
        if (sep) {
            shiftProp(tr.property("ADBE Position_0"), [d[0]]);
            shiftProp(tr.property("ADBE Position_1"), [d[1]]);
            if (L.threeDLayer) { shiftProp(tr.property("ADBE Position_2"), [d[2]]); }
        } else {
            shiftProp(tr.position, d);
        }
    }

    function hasRect(L) {
        try { return typeof L.sourceRectAtTime === "function" && !!L.transform.anchorPoint; } catch (e) { return false; }
    }

    // Layer-space point -> parent space -> ... -> comp space.
    function layerPointToComp(L, pt, t) {
        var q;
        try {
            var a = pad3(propVal(L.transform.anchorPoint, t));
            var M = layerLinear(L, t);
            q = mv(M, [pt[0] - a[0], pt[1] - a[1], pt[2] - a[2]]);
            var p = getPos(L, t);
            q = [q[0] + p[0], q[1] + p[1], q[2] + p[2]];
        } catch (e) {
            q = getPos(L, t); // cameras / lights
        }
        if (L.parent) { return layerPointToComp(L.parent, q, t); }
        return q;
    }

    // Linear part mapping a layer's parent space into comp space.
    function parentChainLinear(L, t) {
        var M = ident(), cur = L.parent;
        while (cur) {
            try { M = mm(layerLinear(cur, t), M); } catch (e) {}
            cur = cur.parent;
        }
        return M;
    }

    function layerCenterComp(L, t) {
        if (hasRect(L)) {
            var r = L.sourceRectAtTime(t, false);
            return layerPointToComp(L, [r.left + r.width / 2, r.top + r.height / 2, 0], t);
        }
        return layerPointToComp(L, [0, 0, 0], t);
    }

    // =========================================================================
    //  Actions: Easing
    // =========================================================================
    function avgSpeed(p, k, dims, spatial) {
        if (k >= p.numKeys) { return null; }
        var v0 = p.keyValue(k), v1 = p.keyValue(k + 1);
        var dt = p.keyTime(k + 1) - p.keyTime(k);
        if (dt <= 0) { return null; }
        if (typeof v0 === "number") { return [(v1 - v0) / dt]; }
        var i, out = [];
        if (spatial) {
            var s = 0;
            for (i = 0; i < v0.length; i++) { s += (v1[i] - v0[i]) * (v1[i] - v0[i]); }
            return [Math.sqrt(s) / dt];
        }
        if (dims > 1) {
            for (i = 0; i < dims; i++) { out.push((v1[i] - v0[i]) / dt); }
            return out;
        }
        return null;
    }

    function applyEasing(quiet) {
        var comp = activeComp();
        if (!comp) { if (!quiet) { needComp(); } return; }
        if (typeof KeyframeEase === "undefined") { status("This build has no KeyframeEase support", "err"); return; }
        var props = selectedKeyProps(comp, 1);
        if (!props.length) {
            if (quiet) { status("Curve set. Select keyframes to apply it.", "info"); }
            else { status("Select at least 1 keyframe", "warn"); }
            return;
        }
        var keyCount = 0, skipped = 0;
        run("Easing", function () {
            for (var i = 0; i < props.length; i++) {
                var p = props[i];
                var ks = p.selectedKeys;
                var spatial = isSpatial(p);
                var dims = easeDims(p);
                for (var j = 0; j < ks.length; j++) {
                    var k = ks[j];
                    try {
                        if (S.mode === "linear") {
                            p.setInterpolationTypeAtKey(k, KeyframeInterpolationType.LINEAR, KeyframeInterpolationType.LINEAR);
                            keyCount++;
                            continue;
                        }
                        if (!p.isInterpolationTypeValid(KeyframeInterpolationType.BEZIER)) { skipped++; continue; }
                        p.setInterpolationTypeAtKey(k, KeyframeInterpolationType.BEZIER, KeyframeInterpolationType.BEZIER);
                        var inArr = [], outArr = [], d;
                        var outSpeeds = null;
                        if (S.mode === "overshoot") { outSpeeds = avgSpeed(p, k, dims, spatial); }
                        var n = spatial ? 1 : dims;
                        for (d = 0; d < n; d++) {
                            inArr.push(makeEase(0, S.easeIn));
                            var sp = (outSpeeds && outSpeeds[d] !== undefined) ? outSpeeds[d] * OVERSHOOT_K : 0;
                            outArr.push(makeEase(sp, S.easeOut));
                        }
                        if (setEase(p, k, inArr, outArr)) { keyCount++; } else { skipped++; }
                    } catch (e) { skipped++; }
                }
            }
        });
        var label = (S.mode === "linear") ? "Linear" : (S.mode === "overshoot" ? "Overshoot" : ("Out " + Math.round(S.easeOut) + "% / In " + Math.round(S.easeIn) + "%"));
        if (keyCount) {
            status(label + " applied to " + keyCount + " key" + (keyCount === 1 ? "" : "s") + (skipped ? " (" + skipped + " skipped)" : ""), "ok");
        } else {
            status("These keyframes can't take easing (hold/text keys?)", "warn");
        }
    }

    function readEasing() {
        var comp = needComp();
        if (!comp) { return; }
        var props = selectedKeyProps(comp, 1);
        if (!props.length) { status("Select keyframes to read their easing", "warn"); return; }
        try {
            var p = props[0], ks = p.selectedKeys;
            var kOut = ks[0], kIn = ks.length > 1 ? ks[1] : ks[0];
            if (p.keyOutInterpolationType(kOut) === KeyframeInterpolationType.LINEAR) {
                S.mode = "linear"; S.preset = "linear";
                status("Read: Linear", "ok");
            } else {
                S.easeOut = Math.round(p.keyOutTemporalEase(kOut)[0].influence);
                S.easeIn = Math.round(p.keyInTemporalEase(kIn)[0].influence);
                S.mode = "bezier"; S.preset = null;
                status("Read: Out " + S.easeOut + "% / In " + S.easeIn + "%", "ok");
            }
            saveEaseState();
            repaintEase();
        } catch (e) { status("Couldn't read easing: " + (e.message || e), "err"); }
    }

    // =========================================================================
    //  Actions: Anchor
    // =========================================================================
    function doAnchor(idx, compensate) {
        var comp = needComp();
        if (!comp) { return; }
        var layers = selLayers(comp);
        if (!layers.length) { status("Select at least 1 layer", "warn"); return; }
        var fx = (idx % 3) / 2, fy = Math.floor(idx / 3) / 2;
        var moved = 0, locked = 0, unsupported = 0;
        var t = comp.time;
        run("Anchor", function () {
            for (var i = 0; i < layers.length; i++) {
                var L = layers[i];
                if (L.locked) { locked++; continue; }
                if (!hasRect(L)) { unsupported++; continue; }
                var r = L.sourceRectAtTime(t, false);
                var ap = L.transform.anchorPoint;
                var a = pad3(propVal(ap, t));
                var dA = [r.left + r.width * fx - a[0], r.top + r.height * fy - a[1], 0];
                if (Math.abs(dA[0]) < 1e-6 && Math.abs(dA[1]) < 1e-6) { moved++; continue; }
                if (compensate) {
                    var dP = mv(layerLinear(L, t), dA);
                    if (!L.threeDLayer) { dP[2] = 0; }
                    shiftProp(ap, dA);
                    shiftPosition(L, dP);
                } else {
                    shiftProp(ap, dA);
                }
                moved++;
            }
        });
        S.lastAnchor = idx;
        var names = ["Top Left", "Top Center", "Top Right", "Middle Left", "Center", "Middle Right", "Bottom Left", "Bottom Center", "Bottom Right"];
        var extra = [];
        if (locked) { extra.push(locked + " locked"); }
        if (unsupported) { extra.push(unsupported + " without bounds"); }
        if (moved) {
            status("Anchor moved to " + names[idx] + (compensate ? "" : " (no compensation)") + (moved > 1 ? " on " + moved + " layers" : "") + (extra.length ? " - skipped " + extra.join(", ") : ""), "ok");
        } else {
            status("Nothing moved - skipped " + extra.join(", "), "warn");
        }
    }

    // =========================================================================
    //  Actions: Tools
    // =========================================================================
    function nextNullName(comp) {
        var max = 0;
        for (var i = 1; i <= comp.numLayers; i++) {
            var m = /^CTRL_Null_(\d+)$/.exec(comp.layer(i).name);
            if (m) { max = Math.max(max, parseInt(m[1], 10)); }
        }
        return "CTRL_Null_" + (max + 1);
    }

    function doNull() {
        var comp = needComp();
        if (!comp) { return; }
        var layers = selLayers(comp);
        if (!layers.length) { status("Select at least 1 layer", "warn"); return; }
        var t = comp.time, parented = 0, name = "";
        run("Null", function () {
            var sum = [0, 0, 0], any3D = false, topLayer = null, i;
            for (i = 0; i < layers.length; i++) {
                var c = layerCenterComp(layers[i], t);
                sum[0] += c[0]; sum[1] += c[1]; sum[2] += c[2];
                if (layers[i].threeDLayer) { any3D = true; }
                if (!topLayer || layers[i].index < topLayer.index) { topLayer = layers[i]; }
            }
            var n = layers.length;
            var ctr = [sum[0] / n, sum[1] / n, sum[2] / n];
            var nl = comp.layers.addNull();
            name = nextNullName(comp);
            nl.name = name;
            if (any3D) { trySet(nl, "threeDLayer", true); }
            var cur = nl.transform.position.value;
            var len = (cur instanceof Array) ? cur.length : 2;
            nl.transform.position.setValue(len > 2 ? [ctr[0], ctr[1], any3D ? ctr[2] : 0] : [ctr[0], ctr[1]]);
            nl.moveBefore(topLayer);
            for (i = 0; i < layers.length; i++) {
                var L = layers[i];
                if (!L.parent && !L.locked) {
                    try { L.parent = nl; parented++; } catch (e) {}
                }
            }
            for (i = 0; i < layers.length; i++) { trySet(layers[i], "selected", false); }
            nl.selected = true;
        });
        if (name) { status(name + " created, " + parented + " layer" + (parented === 1 ? "" : "s") + " parented", "ok"); }
    }

    function doClone() {
        var comp = needComp();
        if (!comp) { return; }
        var layers = selLayers(comp);
        if (!layers.length) { status("Select at least 1 layer", "warn"); return; }
        var clones = [], failed = 0;
        run("Clone", function () {
            var i;
            for (i = 0; i < layers.length; i++) {
                try { clones.push(layers[i].duplicate()); } catch (e) { failed++; }
            }
            for (i = 0; i < layers.length; i++) { trySet(layers[i], "selected", false); }
            for (i = 0; i < clones.length; i++) { trySet(clones[i], "selected", true); }
        });
        if (clones.length) { status("Cloned " + clones.length + " layer" + (clones.length === 1 ? "" : "s") + (failed ? " (" + failed + " failed)" : ""), "ok"); }
        else { status("Couldn't clone the selection", "warn"); }
    }

    function restoreFocus() {
        var f = S.focus;
        S.focus = null;
        if (!f) { return false; }
        run("Focus Restore", function () {
            for (var i = 0; i < f.records.length; i++) {
                var r = f.records[i];
                try {
                    if (r.solo !== undefined) { trySet(r.layer, "solo", r.solo); }
                    trySet(r.layer, "shy", r.shy);
                } catch (e) {} // layer may have been deleted
            }
            try { f.comp.hideShyLayers = f.hideShy; } catch (e2) {}
        });
        repaint(UI.focusBtn);
        return f;
    }

    function doFocus() {
        var comp = needComp();
        if (!comp) { return; }
        if (S.focus) {
            var old = restoreFocus();
            if (old && old.comp === comp) { status("Focus off - visibility restored", "ok"); return; }
        }
        var layers = selLayers(comp);
        if (!layers.length) { status("Select at least 1 layer to focus", "warn"); return; }
        var shyOnly = S.focusShyOnly;
        run("Focus", function () {
            var rec = [];
            for (var i = 1; i <= comp.numLayers; i++) {
                var L = comp.layer(i);
                var r = { layer: L, solo: tryGet(L, "solo", undefined), shy: tryGet(L, "shy", false) };
                rec.push(r);
                if (L.selected) {
                    trySet(L, "shy", false);
                    if (!shyOnly) { trySet(L, "solo", true); }
                } else {
                    trySet(L, "shy", true);
                    if (!shyOnly) { trySet(L, "solo", false); }
                }
            }
            S.focus = { comp: comp, records: rec, hideShy: comp.hideShyLayers };
            comp.hideShyLayers = true;
        });
        repaint(UI.focusBtn);
        status("Focus on " + layers.length + " layer" + (layers.length === 1 ? "" : "s") + " - click Focus again to restore", "ok");
    }

    function doCenter() {
        var comp = needComp();
        if (!comp) { return; }
        var layers = selLayers(comp);
        if (!layers.length) { status("Select at least 1 layer", "warn"); return; }
        var t = comp.time, n = 0, locked = 0;
        run("Center", function () {
            for (var i = 0; i < layers.length; i++) {
                var L = layers[i];
                if (L.locked) { locked++; continue; }
                var c = layerCenterComp(L, t);
                var d = [comp.width / 2 - c[0], comp.height / 2 - c[1], 0];
                var inv = inv3(parentChainLinear(L, t));
                var pd = inv ? mv(inv, d) : d;
                if (!L.threeDLayer) { pd[2] = 0; }
                shiftPosition(L, pd);
                n++;
            }
        });
        status(n ? ("Centered " + n + " layer" + (n === 1 ? "" : "s") + (locked ? " (" + locked + " locked skipped)" : "")) : "Selected layers are locked", n ? "ok" : "warn");
    }

    function doStagger() {
        var comp = needComp();
        if (!comp) { return; }
        var layers = selLayers(comp);
        if (layers.length < 2) { status("Select at least 2 layers to stagger", "warn"); return; }
        layers.sort(function (a, b) { return a.index - b.index; });
        if (S.staggerDesc) { layers.reverse(); }
        var off = S.staggerFrames * comp.frameDuration;
        var minIn = Infinity, i, n = 0, locked = 0;
        for (i = 0; i < layers.length; i++) { minIn = Math.min(minIn, layers[i].inPoint); }
        run("Stagger", function () {
            for (i = 0; i < layers.length; i++) {
                var L = layers[i];
                if (L.locked) { locked++; continue; }
                L.startTime += (minIn + i * off) - L.inPoint;
                n++;
            }
        });
        status("Staggered " + n + " layers by " + S.staggerFrames + "f (" + (S.staggerDesc ? "bottom to top" : "top to bottom") + ")" + (locked ? ", " + locked + " locked skipped" : ""), "ok");
    }

    function flipEase(arr, spatial) {
        var o = [];
        for (var i = 0; i < arr.length; i++) { o.push(new KeyframeEase(spatial ? arr[i].speed : -arr[i].speed, arr[i].influence)); }
        return o;
    }

    // Moves the selected keys of p to mapFn(time, tmin, tmax); flip=true reverses their direction.
    function moveKeys(p, mapFn, flip) {
        var sk = p.selectedKeys, ks = [], i;
        for (i = 0; i < sk.length; i++) { ks.push(sk[i]); }
        var spatial = isSpatial(p);
        var tmin = Infinity, tmax = -Infinity, data = [];
        for (i = 0; i < ks.length; i++) {
            var k = ks[i];
            var d = { t: p.keyTime(k), v: p.keyValue(k) };
            tmin = Math.min(tmin, d.t); tmax = Math.max(tmax, d.t);
            try { d.inI = p.keyInInterpolationType(k); d.outI = p.keyOutInterpolationType(k); } catch (e1) {}
            try { d.inE = p.keyInTemporalEase(k); d.outE = p.keyOutTemporalEase(k); } catch (e2) {}
            try { d.tc = p.keyTemporalContinuous(k); d.ta = p.keyTemporalAutoBezier(k); } catch (e3) {}
            if (spatial) {
                try {
                    d.inT = p.keyInSpatialTangent(k); d.outT = p.keyOutSpatialTangent(k);
                    d.sc = p.keySpatialContinuous(k); d.sa = p.keySpatialAutoBezier(k); d.rov = p.keyRoving(k);
                } catch (e4) {}
            }
            data.push(d);
        }
        ks.sort(function (a, b) { return b - a; });
        for (i = 0; i < ks.length; i++) { p.removeKey(ks[i]); }
        for (i = 0; i < data.length; i++) {
            data[i].nt = mapFn(data[i].t, tmin, tmax);
            p.setValueAtTime(data[i].nt, data[i].v);
        }
        for (i = 0; i < data.length; i++) {
            var dd = data[i];
            var idx = p.nearestKeyIndex(dd.nt);
            try { if (dd.inI !== undefined) { if (flip) { p.setInterpolationTypeAtKey(idx, dd.outI, dd.inI); } else { p.setInterpolationTypeAtKey(idx, dd.inI, dd.outI); } } } catch (e5) {}
            try { if (dd.inE) { if (flip) { p.setTemporalEaseAtKey(idx, flipEase(dd.outE, spatial), flipEase(dd.inE, spatial)); } else { p.setTemporalEaseAtKey(idx, dd.inE, dd.outE); } } } catch (e6) {}
            try { if (dd.tc !== undefined) { p.setTemporalContinuousAtKey(idx, dd.tc); p.setTemporalAutoBezierAtKey(idx, dd.ta); } } catch (e7) {}
            if (spatial && dd.inT) {
                try { if (flip) { p.setSpatialTangentsAtKey(idx, dd.outT, dd.inT); } else { p.setSpatialTangentsAtKey(idx, dd.inT, dd.outT); } } catch (e8) {}
                try { p.setSpatialContinuousAtKey(idx, dd.sc); p.setSpatialAutoBezierAtKey(idx, dd.sa); } catch (e9) {}
                try { p.setRovingAtKey(idx, dd.rov); } catch (e10) {}
            }
            try { p.setSelectedAtKey(idx, true); } catch (e11) {}
        }
        return data.length;
    }
    function reverseKeys(p) { return moveKeys(p, function (t, a, b) { return a + b - t; }, true); }

    function doReverse() {
        var comp = needComp();
        if (!comp) { return; }
        var props = selectedKeyProps(comp, 2);
        if (!props.length) { status("Select 2+ keyframes on a property", "warn"); return; }
        var total = 0, nprops = 0;
        run("Reverse Keys", function () {
            for (var i = 0; i < props.length; i++) {
                try {
                    if (layerOfProp(props[i]).locked) { continue; }
                    total += reverseKeys(props[i]);
                    nprops++;
                } catch (e) {}
            }
        });
        status(total ? ("Reversed " + total + " keys on " + nprops + " propert" + (nprops === 1 ? "y" : "ies")) : "Couldn't reverse (locked layer?)", total ? "ok" : "warn");
    }

    // =========================================================================
    //  Actions: Excite
    // =========================================================================
    var EXCITE_SLIDERS = [["Excite Amplitude", 5], ["Excite Frequency", 2.5], ["Excite Decay", 6]];

    function exciteExpression() {
        return [
            EXCITE_TAG + " - inertial bounce for EffectCraft",
            "// Tweak with the Excite sliders in Effect Controls.",
            "var amp = effect(\"Excite Amplitude\")(1) / 100;",
            "var freq = effect(\"Excite Frequency\")(1);",
            "var decay = effect(\"Excite Decay\")(1);",
            "var result = value;",
            "if (numKeys > 0) {",
            "    var n = nearestKey(time).index;",
            "    if (key(n).time > time) { n--; }",
            "    if (n > 0) {",
            "        var t = time - key(n).time;",
            "        if (t > 0) {",
            "            var v = velocityAtTime(key(n).time - thisComp.frameDuration / 10);",
            "            result = add(value, mul(v, amp * Math.sin(freq * t * 2 * Math.PI) / Math.exp(decay * t)));",
            "        }",
            "    }",
            "}",
            "result;"
        ].join("\n");
    }

    function ensureSliders(L) {
        var fx = L.property("ADBE Effect Parade");
        for (var i = 0; i < EXCITE_SLIDERS.length; i++) {
            var existing = null;
            try { existing = fx.property(EXCITE_SLIDERS[i][0]); } catch (e) {}
            if (!existing) {
                var s = fx.addProperty("ADBE Slider Control");
                s.name = EXCITE_SLIDERS[i][0];
                s.property(1).setValue(EXCITE_SLIDERS[i][1]);
            }
        }
    }

    function isExcite(p) {
        try { return p.expression.indexOf(EXCITE_TAG) === 0; } catch (e) { return false; }
    }

    function doExcite() {
        var comp = needComp();
        if (!comp) { return; }
        var targets = [], i, sp = comp.selectedProperties;
        for (i = 0; i < sp.length; i++) {
            var p = sp[i];
            try {
                if (isLeaf(p) && p.canSetExpression && p.numKeys > 0) {
                    targets.push({ layer: layerOfProp(p), path: propPath(p) });
                }
            } catch (e) {}
        }
        if (!targets.length) {
            var layers = selLayers(comp);
            for (i = 0; i < layers.length; i++) {
                var L = layers[i], tr = L.transform, cand = [], sep = false;
                try { sep = tr.position.dimensionsSeparated; } catch (e2) {}
                if (sep) {
                    cand.push(tr.property("ADBE Position_0"), tr.property("ADBE Position_1"));
                    if (L.threeDLayer) { cand.push(tr.property("ADBE Position_2")); }
                } else { cand.push(tr.position); }
                cand.push(tr.scale, tr.rotation);
                for (var j = 0; j < cand.length; j++) {
                    try { if (cand[j] && cand[j].numKeys > 0) { targets.push({ layer: L, path: propPath(cand[j]) }); } } catch (e3) {}
                }
            }
        }
        if (!targets.length) { status("Select animated properties, or layers with Position/Scale/Rotation keys", "warn"); return; }
        var applied = 0, kept = 0, locked = 0;
        run("Excite", function () {
            var done = [];
            for (i = 0; i < targets.length; i++) {
                var lay = targets[i].layer, seen = false;
                for (var d = 0; d < done.length; d++) { if (done[d] === lay) { seen = true; break; } }
                if (!seen && !lay.locked) { ensureSliders(lay); done.push(lay); }
            }
            for (i = 0; i < targets.length; i++) {
                if (targets[i].layer.locked) { locked++; continue; }
                var pr = resolvePath(targets[i].layer, targets[i].path);
                if (pr.expression && pr.expression !== "" && !isExcite(pr)) { kept++; continue; }
                pr.expression = exciteExpression();
                trySet(pr, "expressionEnabled", true);
                applied++;
            }
        });
        var extra = [];
        if (kept) { extra.push(kept + " with existing expressions kept"); }
        if (locked) { extra.push(locked + " locked"); }
        status("Excite applied to " + applied + " propert" + (applied === 1 ? "y" : "ies") + (extra.length ? " (" + extra.join(", ") + ")" : ""), applied ? "ok" : "warn");
    }

    function doRemoveExcite() {
        var comp = needComp();
        if (!comp) { return; }
        var layers = selLayers(comp);
        if (!layers.length) { status("Select layers to remove Excite from", "warn"); return; }
        var cleared = 0;
        run("Remove Excite", function () {
            for (var i = 0; i < layers.length; i++) {
                var L = layers[i];
                if (L.locked) { continue; }
                walkProps(L, function (p) {
                    if (isExcite(p)) { p.expression = ""; cleared++; }
                });
                var fx = L.property("ADBE Effect Parade");
                for (var k = fx.numProperties; k >= 1; k--) {
                    var nm = fx.property(k).name;
                    for (var s = 0; s < EXCITE_SLIDERS.length; s++) {
                        if (nm === EXCITE_SLIDERS[s][0]) { fx.property(k).remove(); break; }
                    }
                }
            }
        });
        status(cleared ? ("Excite removed from " + cleared + " propert" + (cleared === 1 ? "y" : "ies")) : "No Excite expressions on the selected layers", cleared ? "ok" : "info");
    }

    // =========================================================================
    //  Actions: more tools
    // =========================================================================
    function shiftDown() {
        if (SHIFT) { return true; }
        try { return !!ScriptUI.environment.keyboardState.shiftKey; } catch (e) { return false; }
    }

    function ensureSliderSet(L, defs) {
        var fx = L.property("ADBE Effect Parade");
        for (var i = 0; i < defs.length; i++) {
            var existing = null;
            try { existing = fx.property(defs[i][0]); } catch (e) {}
            if (!existing) {
                var s = fx.addProperty("ADBE Slider Control");
                s.name = defs[i][0];
                s.property(1).setValue(defs[i][1]);
            }
        }
    }
    function removeSliderSet(L, defs) {
        var fx = L.property("ADBE Effect Parade");
        for (var k = fx.numProperties; k >= 1; k--) {
            var nm = fx.property(k).name;
            for (var s = 0; s < defs.length; s++) {
                if (nm === defs[s][0]) { fx.property(k).remove(); break; }
            }
        }
    }
    function layerHasTag(L, tag) {
        var found = false;
        walkProps(L, function (p) { if (!found) { try { if (p.expression.indexOf(tag) === 0) { found = true; } } catch (e) {} } });
        return found;
    }

    function selectedExprTargets(comp, minKeys) {
        var out = [], sp = comp.selectedProperties;
        for (var i = 0; i < sp.length; i++) {
            var p = sp[i];
            try {
                if (isLeaf(p) && p.canSetExpression && p.numKeys >= minKeys) {
                    out.push({ layer: layerOfProp(p), path: propPath(p) });
                }
            } catch (e) {}
        }
        return out;
    }
    function transformTargets(layers, minKeys, names) {
        var out = [];
        for (var i = 0; i < layers.length; i++) {
            var L = layers[i], tr = L.transform, cand = [], sep = false, j;
            for (j = 0; j < names.length; j++) {
                if (names[j] === "position") {
                    try { sep = tr.position.dimensionsSeparated; } catch (e) {}
                    if (sep) {
                        cand.push(tr.property("ADBE Position_0"), tr.property("ADBE Position_1"));
                        if (L.threeDLayer) { cand.push(tr.property("ADBE Position_2")); }
                    } else { cand.push(tr.position); }
                } else if (names[j] === "sourceText") {
                    try { var tp = L.property("ADBE Text Properties"); if (tp) { cand.push(tp.property("ADBE Text Document")); } } catch (eT) {}
                } else {
                    cand.push(tr[names[j]]);
                }
            }
            for (j = 0; j < cand.length; j++) {
                try { if (cand[j] && cand[j].numKeys >= minKeys) { out.push({ layer: L, path: propPath(cand[j]) }); } } catch (e2) {}
            }
        }
        return out;
    }

    // Applies (or, if every target already has it, removes) a tagged expression.
    function exprTool(undoName, targets, sliders, exprText, tag, sameFn) {
        var res = { n: 0, kept: 0, locked: 0, removed: false };
        var all = true, i;
        for (i = 0; i < targets.length; i++) {
            try {
                var pr0 = resolvePath(targets[i].layer, targets[i].path);
                if (!sameFn(pr0)) { all = false; break; }
            } catch (e) { all = false; break; }
        }
        res.removed = all;
        run(undoName, function () {
            var layersSeen = [], d, seen;
            function addSeen(L) {
                for (d = 0; d < layersSeen.length; d++) { if (layersSeen[d] === L) { return; } }
                layersSeen.push(L);
            }
            for (i = 0; i < targets.length; i++) { if (!targets[i].layer.locked) { addSeen(targets[i].layer); } }
            if (!all && sliders) {
                for (d = 0; d < layersSeen.length; d++) { ensureSliderSet(layersSeen[d], sliders); }
            }
            for (i = 0; i < targets.length; i++) {
                if (targets[i].layer.locked) { res.locked++; continue; }
                var pr = resolvePath(targets[i].layer, targets[i].path);
                if (all) { pr.expression = ""; res.n++; continue; }
                var ex = "";
                try { ex = pr.expression; } catch (e1) {}
                if (ex && ex.indexOf(tag) !== 0) { res.kept++; continue; }
                pr.expression = exprText;
                trySet(pr, "expressionEnabled", true);
                res.n++;
            }
            if (all && sliders) {
                for (d = 0; d < layersSeen.length; d++) {
                    if (!layerHasTag(layersSeen[d], tag)) { removeSliderSet(layersSeen[d], sliders); }
                }
            }
        });
        return res;
    }
    function plural(n, one, many) { return n + " " + (n === 1 ? one : many); }
    function exprReport(res, what) {
        if (res.removed) { status(what + " removed from " + plural(res.n, "property", "properties"), "ok"); return; }
        var extra = [];
        if (res.kept) { extra.push(res.kept + " with other expressions kept"); }
        if (res.locked) { extra.push(res.locked + " locked"); }
        status(what + " applied to " + plural(res.n, "property", "properties") + (extra.length ? " (" + extra.join(", ") + ")" : ""), res.n ? "ok" : "warn");
    }

    var LOOP_TAG = "// MotionCraft Loop";
    function doLoop() {
        var comp = needComp();
        if (!comp) { return; }
        var type = shiftDown() ? "pingpong" : "cycle";
        var targets = selectedExprTargets(comp, 2);
        if (!targets.length) { targets = transformTargets(selLayers(comp), 2, ["position", "scale", "rotation", "opacity"]); }
        if (!targets.length) { status("Select properties (or layers) with 2+ keyframes to loop", "warn"); return; }
        var res = exprTool("Loop", targets, null, LOOP_TAG + " (" + type + ")\nloopOut(\"" + type + "\");", LOOP_TAG,
            function (p) { try { return p.expression.indexOf(LOOP_TAG + " (" + type + ")") === 0; } catch (e) { return false; } });
        exprReport(res, "Loop " + type);
    }

    var WIGGLE_TAG = "// MotionCraft Wiggle";
    var WIGGLE_SLIDERS = [["Wiggle Freq", 2], ["Wiggle Amount", 30]];
    function doWiggle() {
        var comp = needComp();
        if (!comp) { return; }
        var targets = selectedExprTargets(comp, 0);
        if (!targets.length) { targets = transformTargets(selLayers(comp), 0, ["position"]); }
        if (!targets.length) { status("Select layers or properties to wiggle", "warn"); return; }
        var ex = WIGGLE_TAG + " - tweak with the Wiggle sliders\nwiggle(effect(\"Wiggle Freq\")(1), effect(\"Wiggle Amount\")(1));";
        var res = exprTool("Wiggle", targets, WIGGLE_SLIDERS, ex, WIGGLE_TAG, function (p) { return hasTagged(p, WIGGLE_TAG); });
        exprReport(res, "Wiggle");
    }
    function hasTagged(p, tag) { try { return p.expression.indexOf(tag) === 0; } catch (e) { return false; } }

    function doTrim() {
        var comp = needComp();
        if (!comp) { return; }
        var layers = selLayers(comp);
        if (!layers.length) { status("Select at least 1 layer", "warn"); return; }
        var toWork = shiftDown(), n = 0, noKeys = 0, locked = 0;
        run("Trim", function () {
            for (var i = 0; i < layers.length; i++) {
                var L = layers[i];
                if (L.locked) { locked++; continue; }
                var a, b;
                if (toWork) {
                    a = comp.workAreaStart; b = comp.workAreaStart + comp.workAreaDuration;
                } else {
                    a = Infinity; b = -Infinity;
                    walkProps(L, function (p) {
                        try {
                            if (p.numKeys > 0) { a = Math.min(a, p.keyTime(1)); b = Math.max(b, p.keyTime(p.numKeys)); }
                        } catch (e) {}
                    });
                    if (!(b > a)) { noKeys++; continue; }
                    b += comp.frameDuration;
                }
                if (a >= L.outPoint) { L.outPoint = b; L.inPoint = a; } else { L.inPoint = a; L.outPoint = b; }
                n++;
            }
        });
        var extra = [];
        if (noKeys) { extra.push(noKeys + " without keys"); }
        if (locked) { extra.push(locked + " locked"); }
        status("Trimmed " + plural(n, "layer", "layers") + (toWork ? " to the work area" : " to their keyframes") + (extra.length ? " - skipped " + extra.join(", ") : ""), n ? "ok" : "warn");
    }

    function doSpread() {
        var comp = needComp();
        if (!comp) { return; }
        var layers = selLayers(comp);
        if (layers.length < 3) { status("Select at least 3 layers to spread", "warn"); return; }
        var axis = shiftDown() ? 1 : 0, t = comp.time, i;
        var items = [];
        for (i = 0; i < layers.length; i++) { items.push({ L: layers[i], c: layerCenterComp(layers[i], t) }); }
        items.sort(function (p, q) { return p.c[axis] - q.c[axis]; });
        var first = items[0].c[axis], last = items[items.length - 1].c[axis];
        var n = 0;
        run("Spread", function () {
            for (i = 1; i < items.length - 1; i++) {
                var it = items[i];
                if (it.L.locked) { continue; }
                var target = first + (last - first) * i / (items.length - 1);
                var d = [0, 0, 0];
                d[axis] = target - it.c[axis];
                var inv = inv3(parentChainLinear(it.L, t));
                var pd = inv ? mv(inv, d) : d;
                if (!it.L.threeDLayer) { pd[2] = 0; }
                shiftPosition(it.L, pd);
                n++;
            }
        });
        status("Spread " + layers.length + " layers evenly " + (axis ? "top to bottom" : "left to right"), "ok");
    }

    function doPrecomp() {
        var comp = needComp();
        if (!comp) { return; }
        var layers = selLayers(comp);
        if (!layers.length) { status("Select at least 1 layer", "warn"); return; }
        if (typeof comp.layers.precompose !== "function") { status("Precompose isn't available to scripts in this build", "warn"); return; }
        var idx = [], i;
        for (i = 0; i < layers.length; i++) { idx.push(layers[i].index); }
        idx.sort(function (a, b) { return a - b; });
        var moveAll = !shiftDown();
        var name = layers[0].name + " Comp";
        var made = false;
        run("Precomp", function () {
            comp.layers.precompose(idx, name, moveAll);
            made = true;
            try { comp.layer(idx[0]).selected = true; } catch (e) {}
        });
        if (made) { status("Precomposed " + plural(layers.length, "layer", "layers") + " into \"" + name + "\"", "ok"); }
    }

    function doUnparent() {
        var comp = needComp();
        if (!comp) { return; }
        var layers = selLayers(comp);
        if (!layers.length) { status("Select at least 1 layer", "warn"); return; }
        var n = 0;
        run("Unparent", function () {
            for (var i = 0; i < layers.length; i++) {
                if (layers[i].parent && !layers[i].locked) { layers[i].parent = null; n++; }
            }
        });
        status(n ? ("Unparented " + plural(n, "layer", "layers")) : "Selected layers have no parent", n ? "ok" : "info");
    }

    // =========================================================================
    //  Library: scripted tools (Align, Layers, Keys)
    // =========================================================================
    function compBounds(L, t) {
        var b = [Infinity, Infinity, -Infinity, -Infinity], i, c;
        if (!hasRect(L)) {
            c = layerPointToComp(L, [0, 0, 0], t);
            return [c[0], c[1], c[0], c[1]];
        }
        var r = L.sourceRectAtTime(t, false);
        var pts = [[r.left, r.top, 0], [r.left + r.width, r.top, 0], [r.left, r.top + r.height, 0], [r.left + r.width, r.top + r.height, 0]];
        for (i = 0; i < 4; i++) {
            c = layerPointToComp(L, pts[i], t);
            b[0] = Math.min(b[0], c[0]); b[1] = Math.min(b[1], c[1]);
            b[2] = Math.max(b[2], c[0]); b[3] = Math.max(b[3], c[1]);
        }
        return b;
    }
    function moveCompDelta(L, d, t) {
        var inv = inv3(parentChainLinear(L, t));
        var pd = inv ? mv(inv, d) : d;
        if (!L.threeDLayer) { pd[2] = 0; }
        shiftPosition(L, pd);
    }
    function unlockedSel(comp) {
        var out = [], all = selLayers(comp);
        for (var i = 0; i < all.length; i++) { if (!all[i].locked) { out.push(all[i]); } }
        return out;
    }
    function needLayers(comp, min) {
        var layers = unlockedSel(comp);
        if (layers.length < (min || 1)) {
            status("Select at least " + plural(min || 1, "unlocked layer", "unlocked layers"), "warn");
            return null;
        }
        return layers;
    }

    function doAlign(mode) {
        var comp = needComp(); if (!comp) { return; }
        var layers = needLayers(comp, 1); if (!layers) { return; }
        var t = comp.time, toSel = shiftDown() && layers.length > 1, i;
        var R = [0, 0, comp.width, comp.height];
        if (toSel) {
            R = [Infinity, Infinity, -Infinity, -Infinity];
            for (i = 0; i < layers.length; i++) {
                var bb = compBounds(layers[i], t);
                R[0] = Math.min(R[0], bb[0]); R[1] = Math.min(R[1], bb[1]);
                R[2] = Math.max(R[2], bb[2]); R[3] = Math.max(R[3], bb[3]);
            }
        }
        run("Align", function () {
            for (i = 0; i < layers.length; i++) {
                var b = compBounds(layers[i], t), d = [0, 0, 0];
                if (mode === "left") { d[0] = R[0] - b[0]; }
                else if (mode === "hcenter") { d[0] = (R[0] + R[2]) / 2 - (b[0] + b[2]) / 2; }
                else if (mode === "right") { d[0] = R[2] - b[2]; }
                else if (mode === "top") { d[1] = R[1] - b[1]; }
                else if (mode === "vmiddle") { d[1] = (R[1] + R[3]) / 2 - (b[1] + b[3]) / 2; }
                else if (mode === "bottom") { d[1] = R[3] - b[3]; }
                moveCompDelta(layers[i], d, t);
            }
        });
        status("Aligned " + plural(layers.length, "layer", "layers") + " (" + mode + ") to " + (toSel ? "the selection" : "the comp"), "ok");
    }

    function scaleBy(p, f) {
        function m(v) {
            if (typeof v === "number") { return v * f; }
            var o = [];
            for (var i = 0; i < v.length; i++) { o.push(i < 2 ? v[i] * f : v[i]); }
            return o;
        }
        if (p.numKeys > 0) { for (var k = 1; k <= p.numKeys; k++) { p.setValueAtKey(k, m(p.keyValue(k))); } }
        else { p.setValue(m(p.value)); }
    }
    function doFit(fill) {
        var comp = needComp(); if (!comp) { return; }
        var layers = needLayers(comp, 1); if (!layers) { return; }
        var t = comp.time, n = 0;
        run(fill ? "Fill Comp" : "Fit to Comp", function () {
            for (var i = 0; i < layers.length; i++) {
                var L = layers[i];
                if (!hasRect(L)) { continue; }
                var b = compBounds(L, t), bw = b[2] - b[0], bh = b[3] - b[1];
                if (bw <= 0.01 || bh <= 0.01) { continue; }
                var f = fill ? Math.max(comp.width / bw, comp.height / bh) : Math.min(comp.width / bw, comp.height / bh);
                scaleBy(L.transform.scale, f);
                var b2 = compBounds(L, t);
                moveCompDelta(L, [comp.width / 2 - (b2[0] + b2[2]) / 2, comp.height / 2 - (b2[1] + b2[3]) / 2, 0], t);
                n++;
            }
        });
        status((fill ? "Filled" : "Fitted") + " " + plural(n, "layer", "layers") + " to the comp", n ? "ok" : "warn");
    }

    function orderedSel(layers) {
        layers.sort(function (a, b) { return a.index - b.index; });
        if (S.staggerDesc) { layers.reverse(); }
        return layers;
    }
    function doSequence() {
        var comp = needComp(); if (!comp) { return; }
        var layers = needLayers(comp, 2); if (!layers) { return; }
        orderedSel(layers);
        var overlap = shiftDown() ? S.staggerFrames * comp.frameDuration : 0;
        run("Sequence", function () {
            for (var i = 1; i < layers.length; i++) {
                var L = layers[i];
                L.startTime += (layers[i - 1].outPoint - overlap) - L.inPoint;
            }
        });
        status("Sequenced " + layers.length + " layers end to end" + (overlap ? " with " + S.staggerFrames + "f overlap" : ""), "ok");
    }
    function doShuffle() {
        var comp = needComp(); if (!comp) { return; }
        var layers = needLayers(comp, 2); if (!layers) { return; }
        for (var i = layers.length - 1; i > 0; i--) {
            var j = Math.floor(Math.random() * (i + 1));
            var tmp = layers[i]; layers[i] = layers[j]; layers[j] = tmp;
        }
        var minIn = Infinity, off = S.staggerFrames * comp.frameDuration;
        for (i = 0; i < layers.length; i++) { minIn = Math.min(minIn, layers[i].inPoint); }
        run("Shuffle", function () {
            for (var k = 0; k < layers.length; k++) { layers[k].startTime += (minIn + k * off) - layers[k].inPoint; }
        });
        status("Shuffled " + layers.length + " layers in random order, " + S.staggerFrames + "f apart", "ok");
    }
    function doRename() {
        var comp = needComp(); if (!comp) { return; }
        var layers = needLayers(comp, 1); if (!layers) { return; }
        layers.sort(function (a, b) { return a.index - b.index; });
        var base = layers[0].name.replace(/[\s_\-]*\d+$/, "");
        if (!base) { base = "Layer"; }
        run("Rename", function () {
            for (var i = 0; i < layers.length; i++) {
                layers[i].name = base + " " + (i < 9 ? "0" : "") + (i + 1);
            }
        });
        status("Renamed " + layers.length + " layers to \"" + base + " 01...\"", "ok");
    }
    function doSplit() {
        var comp = needComp(); if (!comp) { return; }
        var layers = needLayers(comp, 1); if (!layers) { return; }
        var t = comp.time, n = 0;
        run("Split", function () {
            for (var i = 0; i < layers.length; i++) {
                var L = layers[i];
                if (t <= L.inPoint || t >= L.outPoint) { continue; }
                var d = L.duplicate();
                L.outPoint = t;
                d.inPoint = t;
                n++;
            }
        });
        status(n ? ("Split " + plural(n, "layer", "layers") + " at the current time") : "The current time isn't inside the selected layers", n ? "ok" : "warn");
    }
    function doBgSolid() {
        var comp = needComp(); if (!comp) { return; }
        run("Background", function () {
            var L = comp.layers.addSolid([C.bg[0], C.bg[1], C.bg[2]], "BG", comp.width, comp.height, comp.pixelAspect, comp.duration);
            L.moveToEnd();
        });
        status("Background solid added at the bottom", "ok");
    }
    function doAdjust() {
        var comp = needComp(); if (!comp) { return; }
        var sel = selLayers(comp), top = null;
        for (var i = 0; i < sel.length; i++) { if (!top || sel[i].index < top.index) { top = sel[i]; } }
        run("Adjustment Layer", function () {
            var L = comp.layers.addSolid([1, 1, 1], "Adjustment", comp.width, comp.height, comp.pixelAspect, comp.duration);
            L.adjustmentLayer = true;
            if (top) { L.moveBefore(top); }
        });
        status("Adjustment layer added" + (top ? " above the selection" : ""), "ok");
    }
    function doScatter() {
        var comp = needComp(); if (!comp) { return; }
        var layers = needLayers(comp, 1); if (!layers) { return; }
        var t = comp.time, mx = comp.width * 0.1, my = comp.height * 0.1;
        run("Scatter", function () {
            for (var i = 0; i < layers.length; i++) {
                var c = layerCenterComp(layers[i], t);
                var tx = mx + Math.random() * (comp.width - 2 * mx);
                var ty = my + Math.random() * (comp.height - 2 * my);
                moveCompDelta(layers[i], [tx - c[0], ty - c[1], 0], t);
            }
        });
        status("Scattered " + plural(layers.length, "layer", "layers") + " across the comp", "ok");
    }

    // Properties with an expression: the selected ones, or every one on the selected layers.
    function exprProps(comp) {
        var out = [], sp = comp.selectedProperties, i;
        for (i = 0; i < sp.length; i++) {
            try { if (isLeaf(sp[i]) && sp[i].canSetExpression && sp[i].expression !== "") { out.push(sp[i]); } } catch (e) {}
        }
        if (out.length) { return out; }
        var layers = unlockedSel(comp);
        for (i = 0; i < layers.length; i++) {
            walkProps(layers[i], function (p) {
                try { if (p.canSetExpression && p.expression !== "") { out.push(p); } } catch (e2) {}
            });
        }
        return out;
    }
    function doBake() {
        var comp = needComp(); if (!comp) { return; }
        var props = exprProps(comp);
        if (!props.length) { status("No expressions on the selection to bake", "warn"); return; }
        var n = 0, fd = comp.frameDuration;
        run("Bake Expressions", function () {
            for (var i = 0; i < props.length; i++) {
                var p = props[i];
                if (!p.expressionEnabled) { continue; }
                var L = layerOfProp(p);
                var t0 = Math.max(0, L.inPoint), t1 = Math.min(comp.duration, L.outPoint);
                var times = [], vals = [], t;
                for (t = t0; t < t1 && times.length < 5000; t += fd) { times.push(t); vals.push(p.valueAtTime(t, false)); }
                if (!times.length) { continue; }
                for (var k = p.numKeys; k >= 1; k--) { p.removeKey(k); }
                p.expressionEnabled = false;
                p.setValuesAtTimes(times, vals);
                n++;
            }
        });
        status("Baked " + plural(n, "expression", "expressions") + " to keyframes (expressions kept, switched off)", n ? "ok" : "warn");
    }
    function doClearExpr() {
        var comp = needComp(); if (!comp) { return; }
        var props = exprProps(comp);
        if (!props.length) { status("No expressions on the selection", "info"); return; }
        run("Clear Expressions", function () { for (var i = 0; i < props.length; i++) { props[i].expression = ""; } });
        status("Removed " + plural(props.length, "expression", "expressions"), "ok");
    }
    function doToggleExpr() {
        var comp = needComp(); if (!comp) { return; }
        var props = exprProps(comp), anyOn = false, i;
        if (!props.length) { status("No expressions on the selection", "info"); return; }
        for (i = 0; i < props.length; i++) { if (props[i].expressionEnabled) { anyOn = true; break; } }
        run("Toggle Expressions", function () { for (i = 0; i < props.length; i++) { trySet(props[i], "expressionEnabled", !anyOn); } });
        status(plural(props.length, "expression", "expressions") + " switched " + (anyOn ? "off" : "on"), "ok");
    }
    function doKeysToCTI() {
        var comp = needComp(); if (!comp) { return; }
        var props = selectedKeyProps(comp, 1), i;
        if (!props.length) { status("Select keyframes to move", "warn"); return; }
        var gmin = Infinity;
        for (i = 0; i < props.length; i++) {
            var sk = props[i].selectedKeys;
            for (var j = 0; j < sk.length; j++) { gmin = Math.min(gmin, props[i].keyTime(sk[j])); }
        }
        var off = comp.time - gmin, n = 0;
        if (Math.abs(off) < 1e-6) { status("Keys already start at the current time", "info"); return; }
        run("Keys to Playhead", function () {
            for (i = 0; i < props.length; i++) {
                if (layerOfProp(props[i]).locked) { continue; }
                n += moveKeys(props[i], function (t) { return t + off; }, false);
            }
        });
        status("Moved " + plural(n, "key", "keys") + " to start at the current time", "ok");
    }
    function doHold() {
        var comp = needComp(); if (!comp) { return; }
        var props = selectedKeyProps(comp, 1), i, j, allHold = true;
        if (!props.length) { status("Select keyframes", "warn"); return; }
        var HOLD = KeyframeInterpolationType.HOLD;
        for (i = 0; i < props.length && allHold; i++) {
            var sk = props[i].selectedKeys;
            for (j = 0; j < sk.length; j++) { if (props[i].keyOutInterpolationType(sk[j]) !== HOLD) { allHold = false; break; } }
        }
        var n = 0;
        run("Hold Keys", function () {
            for (i = 0; i < props.length; i++) {
                var p = props[i], ks = p.selectedKeys;
                for (j = 0; j < ks.length; j++) {
                    try {
                        p.setInterpolationTypeAtKey(ks[j], p.keyInInterpolationType(ks[j]), allHold ? KeyframeInterpolationType.LINEAR : HOLD);
                        n++;
                    } catch (e) {}
                }
            }
        });
        status(plural(n, "key", "keys") + (allHold ? " set back to linear" : " set to hold"), "ok");
    }

    // =========================================================================
    //  Library v4: more keyframe, layer and arrange tools
    // =========================================================================
    function sameVal(a, b) {
        if (typeof a === "number" || typeof b === "number") { return Math.abs(a - b) < 1e-6; }
        if (!(a instanceof Array) || !(b instanceof Array) || a.length !== b.length) { return false; }
        for (var i = 0; i < a.length; i++) { if (Math.abs(a[i] - b[i]) > 1e-6) { return false; } }
        return true;
    }
    function keyPropsOrWarn(comp, min, msg) {
        var props = selectedKeyProps(comp, min);
        if (!props.length) { status(msg, "warn"); }
        return props;
    }
    function mapSelectedKeys(undoName, comp, mapFn, msg) {
        var props = keyPropsOrWarn(comp, 1, "Select keyframes first"), n = 0;
        if (!props.length) { return; }
        run(undoName, function () {
            for (var i = 0; i < props.length; i++) {
                if (layerOfProp(props[i]).locked) { continue; }
                n += moveKeys(props[i], mapFn, false);
            }
        });
        status(msg.replace("#", plural(n, "key", "keys")), "ok");
    }
    function doNudgeKeys(dir) {
        var comp = needComp(); if (!comp) { return; }
        var f = (shiftDown() ? 5 : 1) * dir, off = f * comp.frameDuration;
        mapSelectedKeys("Nudge Keys", comp, function (t) { return t + off; }, "Nudged # by " + f + "f");
    }
    function doScaleKeys(factor) {
        var comp = needComp(); if (!comp) { return; }
        mapSelectedKeys("Scale Key Timing", comp, function (t, a) { return a + (t - a) * factor; },
            (factor > 1 ? "Stretched" : "Compressed") + " # (x" + factor + ")");
    }
    function doSpreadKeys() {
        var comp = needComp(); if (!comp) { return; }
        var props = keyPropsOrWarn(comp, 3, "Select 3+ keyframes on a property"), n = 0;
        if (!props.length) { return; }
        run("Spread Keys", function () {
            for (var i = 0; i < props.length; i++) {
                var p = props[i], sk = p.selectedKeys, times = [], j;
                for (j = 0; j < sk.length; j++) { times.push(p.keyTime(sk[j])); }
                times.sort(function (a, b) { return a - b; });
                var cnt = times.length;
                n += moveKeys(p, function (t, a, b) {
                    var k = 0;
                    for (var m = 0; m < cnt; m++) { if (Math.abs(times[m] - t) < 1e-6) { k = m; break; } }
                    return a + (b - a) * k / (cnt - 1);
                }, false);
            }
        });
        status("Spaced " + plural(n, "key", "keys") + " evenly in time", "ok");
    }
    function doPingPongKeys() {
        var comp = needComp(); if (!comp) { return; }
        var props = keyPropsOrWarn(comp, 2, "Select 2+ keyframes to mirror"), n = 0;
        if (!props.length) { return; }
        run("Ping-Pong Keys", function () {
            for (var i = 0; i < props.length; i++) {
                var p = props[i], sk = p.selectedKeys, data = [], tmax = -Infinity, j;
                for (j = 0; j < sk.length; j++) {
                    data.push({ t: p.keyTime(sk[j]), v: p.keyValue(sk[j]) });
                    tmax = Math.max(tmax, p.keyTime(sk[j]));
                }
                for (j = 0; j < data.length; j++) {
                    if (Math.abs(data[j].t - tmax) < 1e-6) { continue; }
                    p.setValueAtTime(tmax + (tmax - data[j].t), data[j].v);
                    n++;
                }
            }
        });
        status("Added " + plural(n, "mirrored key", "mirrored keys") + " after the selection", "ok");
    }
    function doAddKeyHere() {
        var comp = needComp(); if (!comp) { return; }
        var sp = comp.selectedProperties, n = 0;
        run("Add Keyframe", function () {
            for (var i = 0; i < sp.length; i++) {
                var p = sp[i];
                try {
                    if (!isLeaf(p) || !p.canVaryOverTime || layerOfProp(p).locked) { continue; }
                    p.setValueAtTime(comp.time, p.valueAtTime(comp.time, true));
                    n++;
                } catch (e) {}
            }
        });
        status(n ? ("Added a keyframe on " + plural(n, "property", "properties")) : "Select properties (not just layers) to key", n ? "ok" : "warn");
    }
    function doCleanKeys() {
        var comp = needComp(); if (!comp) { return; }
        var props = [], sp = comp.selectedProperties, i, n = 0;
        for (i = 0; i < sp.length; i++) { try { if (isLeaf(sp[i]) && sp[i].numKeys > 2) { props.push(sp[i]); } } catch (e) {} }
        if (!props.length) {
            var layers = unlockedSel(comp);
            for (i = 0; i < layers.length; i++) { walkProps(layers[i], function (p) { try { if (p.numKeys > 2) { props.push(p); } } catch (e2) {} }); }
        }
        if (!props.length) { status("Nothing to clean (needs 3+ keys)", "info"); return; }
        run("Clean Keys", function () {
            for (var j = 0; j < props.length; j++) {
                var p = props[j];
                for (var k = p.numKeys - 1; k >= 2; k--) {
                    if (sameVal(p.keyValue(k), p.keyValue(k - 1)) && sameVal(p.keyValue(k), p.keyValue(k + 1))) { p.removeKey(k); n++; }
                }
            }
        });
        status(n ? ("Removed " + plural(n, "redundant key", "redundant keys")) : "No redundant keys found", n ? "ok" : "info");
    }
    function doSelectAllKeys(thenEase) {
        var comp = needComp(); if (!comp) { return; }
        var sp = comp.selectedProperties, props = [], i;
        for (i = 0; i < sp.length; i++) { try { if (isLeaf(sp[i]) && sp[i].numKeys > 0) { props.push(sp[i]); } } catch (e) {} }
        if (!props.length) {
            var layers = selLayers(comp);
            for (i = 0; i < layers.length; i++) { walkProps(layers[i], function (p) { try { if (p.numKeys > 0) { props.push(p); } } catch (e2) {} }); }
        }
        if (!props.length) { status("No keyframes on the selection", "warn"); return; }
        var n = 0;
        for (i = 0; i < props.length; i++) {
            for (var k = 1; k <= props[i].numKeys; k++) { try { props[i].setSelectedAtKey(k, true); n++; } catch (e3) {} }
        }
        if (thenEase) { applyEasing(false); } else { status("Selected " + plural(n, "key", "keys"), "ok"); }
    }

    // ---- Arrange ----
    function arrangeTargets(comp, min) {
        var layers = needLayers(comp, min);
        if (!layers) { return null; }
        layers.sort(function (a, b) { return a.index - b.index; });
        return layers;
    }
    function moveCenterTo(L, x, y, t) {
        var c = layerCenterComp(L, t);
        moveCompDelta(L, [x - c[0], y - c[1], 0], t);
    }
    function doGrid() {
        var comp = needComp(); if (!comp) { return; }
        var layers = arrangeTargets(comp, 2); if (!layers) { return; }
        var t = comp.time, n = layers.length, cols = Math.ceil(Math.sqrt(n)), rows = Math.ceil(n / cols), cw = 0, ch = 0, i;
        for (i = 0; i < n; i++) { var b = compBounds(layers[i], t); cw = Math.max(cw, b[2] - b[0]); ch = Math.max(ch, b[3] - b[1]); }
        var gap = 24, sx = cw + gap, sy = ch + gap;
        var x0 = comp.width / 2 - (cols - 1) * sx / 2, y0 = comp.height / 2 - (rows - 1) * sy / 2;
        run("Grid", function () {
            for (i = 0; i < n; i++) { moveCenterTo(layers[i], x0 + (i % cols) * sx, y0 + Math.floor(i / cols) * sy, t); }
        });
        status("Arranged " + n + " layers in a " + cols + " x " + rows + " grid", "ok");
    }
    function doCircle() {
        var comp = needComp(); if (!comp) { return; }
        var layers = arrangeTargets(comp, 2); if (!layers) { return; }
        var t = comp.time, n = layers.length, r = Math.min(comp.width, comp.height) * 0.35;
        run("Circle", function () {
            for (var i = 0; i < n; i++) {
                var a = -Math.PI / 2 + i * 2 * Math.PI / n;
                moveCenterTo(layers[i], comp.width / 2 + Math.cos(a) * r, comp.height / 2 + Math.sin(a) * r, t);
            }
        });
        status("Arranged " + n + " layers in a circle", "ok");
    }
    function doLine(vertical) {
        var comp = needComp(); if (!comp) { return; }
        var layers = arrangeTargets(comp, 2); if (!layers) { return; }
        var t = comp.time, n = layers.length, span = (vertical ? comp.height : comp.width) * 0.8;
        run(vertical ? "Stack" : "Line Up", function () {
            for (var i = 0; i < n; i++) {
                var p = (vertical ? comp.height : comp.width) * 0.1 + (n > 1 ? span * i / (n - 1) : span / 2);
                if (vertical) { moveCenterTo(layers[i], comp.width / 2, p, t); } else { moveCenterTo(layers[i], p, comp.height / 2, t); }
            }
        });
        status((vertical ? "Stacked " : "Lined up ") + n + " layers", "ok");
    }
    function setStatic(p, fn) {
        if (p.numKeys > 0) { for (var k = 1; k <= p.numKeys; k++) { p.setValueAtKey(k, fn(p.keyValue(k))); } }
        else { p.setValue(fn(p.value)); }
    }
    function doRandomRotation() {
        var comp = needComp(); if (!comp) { return; }
        var layers = needLayers(comp, 1); if (!layers) { return; }
        var range = shiftDown() ? 180 : 30;
        run("Random Rotation", function () {
            for (var i = 0; i < layers.length; i++) {
                var d = (Math.random() * 2 - 1) * range;
                setStatic(layers[i].transform.rotation, function (v) { return v + d; });
            }
        });
        status("Rotated " + plural(layers.length, "layer", "layers") + " randomly (up to " + range + " degrees)", "ok");
    }
    function doRandomScale() {
        var comp = needComp(); if (!comp) { return; }
        var layers = needLayers(comp, 1); if (!layers) { return; }
        run("Random Scale", function () {
            for (var i = 0; i < layers.length; i++) { scaleBy(layers[i].transform.scale, 0.6 + Math.random() * 0.8); }
        });
        status("Scaled " + plural(layers.length, "layer", "layers") + " randomly (60-140%)", "ok");
    }
    function doMatchSize() {
        var comp = needComp(); if (!comp) { return; }
        var layers = arrangeTargets(comp, 2); if (!layers) { return; }
        var t = comp.time, ref = compBounds(layers[0], t), rw = ref[2] - ref[0], n = 0;
        if (rw <= 0.01) { status("The top layer has no width to match", "warn"); return; }
        run("Match Size", function () {
            for (var i = 1; i < layers.length; i++) {
                var b = compBounds(layers[i], t), bw = b[2] - b[0];
                if (bw <= 0.01) { continue; }
                var c = layerCenterComp(layers[i], t);
                scaleBy(layers[i].transform.scale, rw / bw);
                moveCenterTo(layers[i], c[0], c[1], t);
                n++;
            }
        });
        status("Matched " + plural(n, "layer", "layers") + " to the width of \"" + layers[0].name + "\"", "ok");
    }
    function doMirrorX() {
        var comp = needComp(); if (!comp) { return; }
        var layers = needLayers(comp, 1); if (!layers) { return; }
        var t = comp.time;
        run("Mirror Position", function () {
            for (var i = 0; i < layers.length; i++) {
                var c = layerCenterComp(layers[i], t);
                moveCenterTo(layers[i], comp.width - c[0], c[1], t);
            }
        });
        status("Mirrored " + plural(layers.length, "layer", "layers") + " across the center", "ok");
    }

    // ---- Layers ----
    function doReverseOrder() {
        var comp = needComp(); if (!comp) { return; }
        var layers = arrangeTargets(comp, 2); if (!layers) { return; }
        var top = layers[0];
        run("Reverse Layer Order", function () {
            var rev = layers.slice(0).reverse();
            rev[0].moveBefore(top);
            for (var i = 1; i < rev.length; i++) { rev[i].moveAfter(rev[i - 1]); }
        });
        status("Reversed the order of " + layers.length + " layers", "ok");
    }
    function doParentChain() {
        var comp = needComp(); if (!comp) { return; }
        var layers = arrangeTargets(comp, 2); if (!layers) { return; }
        var n = 0;
        run("Parent Chain", function () {
            for (var i = 1; i < layers.length; i++) { try { layers[i].parent = layers[i - 1]; n++; } catch (e) {} }
        });
        status("Chained " + plural(n, "layer", "layers") + " to the one above", "ok");
    }
    function doParentAbove() {
        var comp = needComp(); if (!comp) { return; }
        var layers = needLayers(comp, 1); if (!layers) { return; }
        var n = 0;
        run("Parent to Layer Above", function () {
            for (var i = 0; i < layers.length; i++) {
                var L = layers[i];
                if (L.index > 1) { try { L.parent = comp.layer(L.index - 1); n++; } catch (e) {} }
            }
        });
        status(n ? ("Parented " + plural(n, "layer", "layers") + " to the layer above") : "Nothing above to parent to", n ? "ok" : "warn");
    }
    function doInOut(mode) {
        var comp = needComp(); if (!comp) { return; }
        var layers = needLayers(comp, 1); if (!layers) { return; }
        var t = comp.time, n = 0;
        run(mode === "extend" ? "Extend to Comp" : "Cut at Playhead", function () {
            for (var i = 0; i < layers.length; i++) {
                var L = layers[i];
                try {
                    if (mode === "extend") { L.inPoint = 0; L.outPoint = comp.duration; }
                    else if (mode === "start") { if (t < L.outPoint) { L.inPoint = t; } else { continue; } }
                    else { if (t > L.inPoint) { L.outPoint = t; } else { continue; } }
                    n++;
                } catch (e) {}
            }
        });
        var what = mode === "extend" ? "Extended # to the full comp" : (mode === "start" ? "Cut the start of # at the playhead" : "Cut the end of # at the playhead");
        status(what.replace("#", plural(n, "layer", "layers")), n ? "ok" : "warn");
    }
    function doRandomLabels() {
        var comp = needComp(); if (!comp) { return; }
        var layers = needLayers(comp, 1); if (!layers) { return; }
        run("Random Labels", function () {
            for (var i = 0; i < layers.length; i++) { trySet(layers[i], "label", 1 + Math.floor(Math.random() * 16)); }
        });
        status("Gave " + plural(layers.length, "layer", "layers") + " random label colors", "ok");
    }
    function doToggleLock() {
        var comp = needComp(); if (!comp) { return; }
        var layers = selLayers(comp), anyUnlocked = false, i;
        if (!layers.length) { status("Select at least 1 layer", "warn"); return; }
        for (i = 0; i < layers.length; i++) { if (!layers[i].locked) { anyUnlocked = true; break; } }
        run("Lock / Unlock", function () { for (i = 0; i < layers.length; i++) { trySet(layers[i], "locked", anyUnlocked); } });
        status(plural(layers.length, "layer", "layers") + (anyUnlocked ? " locked" : " unlocked"), "ok");
    }

    // =========================================================================
    //  Library v5 tools
    // =========================================================================
    function doCheckExpr() {
        var comp = needComp(); if (!comp) { return; }
        var layers = selLayers(comp), i, bad = [], checked = 0;
        if (!layers.length) { for (i = 1; i <= comp.numLayers; i++) { layers.push(comp.layer(i)); } }
        for (i = 0; i < layers.length; i++) {
            var L = layers[i], hit = false;
            walkProps(L, function (p) {
                try {
                    if (p.canSetExpression && p.expression !== "" && p.expressionEnabled) {
                        checked++;
                        if (p.expressionError && p.expressionError !== "") {
                            bad.push(L.name + " > " + p.name);
                            hit = true;
                        }
                    }
                } catch (e) {}
            });
            trySet(L, "selected", hit);
        }
        if (!checked) { status("No active expressions to check", "info"); return; }
        if (!bad.length) { status("All " + plural(checked, "expression", "expressions") + " OK", "ok"); return; }
        status(plural(bad.length, "broken expression", "broken expressions") + " (layers selected): " + bad.slice(0, 3).join(", ") + (bad.length > 3 ? "..." : ""), "err");
    }

    // =========================================================================
    //  v4.4: color palettes, poses, markers
    // =========================================================================
    // Colour picker: 12 hues x 5 shades, plus a row of greys (72 colours).
    function hslRgb(h, sat, l) {
        function f(n) {
            var k = (n + h / 30) % 12, a = sat * Math.min(l, 1 - l);
            return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
        }
        return [Math.round(f(0) * 1000) / 1000, Math.round(f(8) * 1000) / 1000, Math.round(f(4) * 1000) / 1000];
    }
    function rgbHex(c) {
        var out = "#";
        for (var i = 0; i < 3; i++) { var v = Math.round(c[i] * 255).toString(16).toUpperCase(); out += (v.length < 2 ? "0" : "") + v; }
        return out;
    }
    var SHADES = [0.82, 0.68, 0.54, 0.4, 0.26];
    function spectrumColor(col, row) {
        if (row === SHADES.length) { var g = 1 - col / 11; return [g, g, g]; }
        return hslRgb(col * 30, 0.85, SHADES[row]);
    }
    function rgbOf(hexStr) { var h = hex(hexStr); return [h[0], h[1], h[2]]; }
    function setAtTime(p, v, t) {
        if (p.numKeys > 0) { p.setValueAtTime(t, v); } else { p.setValue(v); }
    }
    // Recolors one layer: shape fills, a text layer's fill, or a Fill effect on anything else.
    function colorLayer(L, rgb, t) {
        var done = 0;
        try {
            var tp = L.property("ADBE Text Properties");
            if (tp) {
                var doc = tp.property("ADBE Text Document"), td = doc.valueAtTime(t, true);
                td.applyFill = true;
                td.fillColor = rgb;
                setAtTime(doc, td, t);
                return 1;
            }
        } catch (eT) {}
        try {
            var contents = L.property("ADBE Root Vectors Group");
            if (contents) {
                walkProps(contents, function (p) {
                    try { if (p.matchName === "ADBE Vector Fill Color") { setAtTime(p, rgb.concat([1]), t); done++; } } catch (e1) {}
                });
                if (done) { return done; }
            }
        } catch (eS) {}
        try {
            var fx = L.property("ADBE Effect Parade"), fill = null;
            for (var i = 1; i <= fx.numProperties; i++) { if (fx.property(i).matchName === "ADBE Fill") { fill = fx.property(i); break; } }
            if (!fill) { fill = fx.addProperty("ADBE Fill"); }
            var col = null;
            try { col = fill.property("ADBE Fill-0002"); } catch (e2) {}
            if (!col) { try { col = fill.property("Color"); } catch (e3) {} }
            if (col) { setAtTime(col, rgb.concat([1]), t); return 1; }
        } catch (eF) {}
        return 0;
    }
    function doColor(rgb) {
        var comp = needComp(); if (!comp) { return; }
        var layers = needLayers(comp, 1); if (!layers) { return; }
        var n = 0, t = comp.time, label = rgbHex(rgb);
        S.color = rgb; saveSetting("color", label); try { UI.hexIn.text = label; repaint(UI.colorBar); } catch (eC) {}
        run("Color", function () { for (var i = 0; i < layers.length; i++) { if (colorLayer(layers[i], rgb, t)) { n++; } } });
        status(n ? ("Colored " + plural(n, "layer", "layers") + " " + label) : "Couldn't recolor these layers", n ? "ok" : "warn");
    }
    function doRandomColors() {
        var comp = needComp(); if (!comp) { return; }
        var layers = needLayers(comp, 1); if (!layers) { return; }
        var n = 0, t = comp.time;
        run("Random Colors", function () {
            for (var i = 0; i < layers.length; i++) {
                if (colorLayer(layers[i], hslRgb(Math.random() * 360, 0.75 + Math.random() * 0.2, 0.45 + Math.random() * 0.2), t)) { n++; }
            }
        });
        status("Gave " + plural(n, "layer", "layers") + " random colors", n ? "ok" : "warn");
    }

    // Poses: transform snapshots of the selected layers, kept for this session.
    var POSES = [null, null, null];
    var POSE_PROPS = ["anchorPoint", "scale", "rotation", "opacity"];
    function readPose(L, t) {
        var tr = L.transform, v = { name: L.name, index: L.index, pos: getPos(L, t), sep: false };
        try { v.sep = tr.position.dimensionsSeparated; } catch (e) {}
        for (var i = 0; i < POSE_PROPS.length; i++) { try { v[POSE_PROPS[i]] = tr[POSE_PROPS[i]].valueAtTime(t, true); } catch (e2) {} }
        return v;
    }
    function writeVal(p, v, t, asKey) { if (asKey || p.numKeys > 0) { p.setValueAtTime(t, v); } else { p.setValue(v); } }
    function writePose(L, v, t, asKey) {
        var tr = L.transform;
        if (v.sep) {
            writeVal(tr.property("ADBE Position_0"), v.pos[0], t, asKey);
            writeVal(tr.property("ADBE Position_1"), v.pos[1], t, asKey);
            if (L.threeDLayer) { writeVal(tr.property("ADBE Position_2"), v.pos[2], t, asKey); }
        } else {
            var cur = tr.position.value, pv = (cur instanceof Array && cur.length > 2) ? v.pos : [v.pos[0], v.pos[1]];
            writeVal(tr.position, pv, t, asKey);
        }
        for (var i = 0; i < POSE_PROPS.length; i++) {
            if (v[POSE_PROPS[i]] === undefined) { continue; }
            try { writeVal(tr[POSE_PROPS[i]], v[POSE_PROPS[i]], t, asKey); } catch (e) {}
        }
    }
    function doPose(slot) {
        var comp = needComp(); if (!comp) { return; }
        var t = comp.time, label = "Pose " + "ABC".charAt(slot);
        if (!POSES[slot] || shiftDown()) {
            var layers = selLayers(comp);
            if (!layers.length) { status("Select layers, then click " + label + " to save their pose", "warn"); return; }
            var snap = [];
            for (var i = 0; i < layers.length; i++) { snap.push(readPose(layers[i], t)); }
            POSES[slot] = snap;
            status(label + " saved from " + plural(snap.length, "layer", "layers") + ". Click it to apply, Shift+Click to save over it", "ok");
            return;
        }
        var n = 0, missing = 0, saved = POSES[slot];
        run(label, function () {
            for (var j = 0; j < saved.length; j++) {
                var v = saved[j], L = null;
                try { var c = comp.layer(v.index); if (c && c.name === v.name) { L = c; } } catch (e) {}
                if (!L) { for (var k = 1; k <= comp.numLayers; k++) { if (comp.layer(k).name === v.name) { L = comp.layer(k); break; } } }
                if (!L || L.locked) { missing++; continue; }
                writePose(L, v, t, false);
                n++;
            }
        });
        status(label + " applied to " + plural(n, "layer", "layers") + (missing ? " (" + missing + " not found)" : "") + ". Animated properties got a keyframe", n ? "ok" : "warn");
    }

    // Markers
    function newMarker(text) {
        if (typeof MarkerValue === "undefined") { return null; }
        try { return new MarkerValue(text || ""); } catch (e) { return null; }
    }
    function markerProp(L) { try { return L.property("ADBE Marker"); } catch (e) { return null; } }
    function doMarkerHere() {
        var comp = needComp(); if (!comp) { return; }
        var mv = newMarker(""); if (!mv) { status("Markers aren't available to scripts in this build", "warn"); return; }
        var layers = unlockedSel(comp), n = 0;
        run("Marker", function () {
            if (layers.length) {
                for (var i = 0; i < layers.length; i++) { var mp = markerProp(layers[i]); if (mp) { mp.setValueAtTime(comp.time, newMarker("")); n++; } }
            } else {
                try { comp.markerProperty.setValueAtTime(comp.time, mv); n = 1; } catch (e) {}
            }
        });
        status(n ? (layers.length ? "Added a marker on " + plural(n, "layer", "layers") : "Added a comp marker") + " at the playhead" : "Couldn't add a marker here", n ? "ok" : "warn");
    }
    function doMarkersFromKeys() {
        var comp = needComp(); if (!comp) { return; }
        if (!newMarker("")) { status("Markers aren't available to scripts in this build", "warn"); return; }
        var props = keyPropsOrWarn(comp, 1, "Select keyframes to mark"), n = 0;
        if (!props.length) { return; }
        run("Markers from Keys", function () {
            for (var i = 0; i < props.length; i++) {
                var L = layerOfProp(props[i]), mp = markerProp(L), sk = props[i].selectedKeys;
                if (!mp || L.locked) { continue; }
                for (var j = 0; j < sk.length; j++) { mp.setValueAtTime(props[i].keyTime(sk[j]), newMarker(props[i].name)); n++; }
            }
        });
        status("Added " + plural(n, "marker", "markers") + " at the selected keys", n ? "ok" : "warn");
    }
    function doClearMarkers() {
        var comp = needComp(); if (!comp) { return; }
        var layers = needLayers(comp, 1); if (!layers) { return; }
        var n = 0;
        run("Clear Markers", function () {
            for (var i = 0; i < layers.length; i++) {
                var mp = markerProp(layers[i]);
                if (!mp) { continue; }
                for (var k = mp.numKeys; k >= 1; k--) { mp.removeKey(k); n++; }
            }
        });
        status(n ? ("Removed " + plural(n, "marker", "markers")) : "No markers on the selected layers", n ? "ok" : "info");
    }

    function doSnapKeys() {
        var comp = needComp(); if (!comp) { return; }
        var fd = comp.frameDuration;
        mapSelectedKeys("Snap Keys to Frames", comp, function (t) { return Math.round(t / fd) * fd; }, "Snapped # to whole frames");
    }
    function doJitterKeys() {
        var comp = needComp(); if (!comp) { return; }
        var range = (shiftDown() ? 5 : 2) * comp.frameDuration, fd = comp.frameDuration;
        mapSelectedKeys("Randomize Key Timing", comp, function (t) {
            return Math.max(0, Math.round((t + (Math.random() * 2 - 1) * range) / fd) * fd);
        }, "Randomized the timing of #");
    }
    function doDeleteKeysAfter() {
        var comp = needComp(); if (!comp) { return; }
        var sp = comp.selectedProperties, props = [], i, n = 0, t = comp.time;
        for (i = 0; i < sp.length; i++) { try { if (isLeaf(sp[i]) && sp[i].numKeys > 0) { props.push(sp[i]); } } catch (e) {} }
        if (!props.length) {
            var layers = unlockedSel(comp);
            for (i = 0; i < layers.length; i++) { walkProps(layers[i], function (p) { try { if (p.numKeys > 0) { props.push(p); } } catch (e2) {} }); }
        }
        if (!props.length) { status("No keyframes on the selection", "warn"); return; }
        run("Delete Keys After Playhead", function () {
            for (var j = 0; j < props.length; j++) {
                var p = props[j];
                if (layerOfProp(p).locked) { continue; }
                for (var k = p.numKeys; k >= 1; k--) { if (p.keyTime(k) > t + 1e-6) { p.removeKey(k); n++; } }
            }
        });
        status(n ? ("Deleted " + plural(n, "key", "keys") + " after the playhead") : "No keys after the playhead", n ? "ok" : "info");
    }
    function doDuplicateOffset() {
        var comp = needComp(); if (!comp) { return; }
        var layers = needLayers(comp, 1); if (!layers) { return; }
        var off = Math.max(1, S.staggerFrames) * comp.frameDuration, made = 0, t = comp.time;
        run("Duplicate with Offset", function () {
            for (var i = 0; i < layers.length; i++) {
                var prev = layers[i];
                for (var c = 1; c <= 4; c++) {
                    var d = prev.duplicate();
                    d.startTime += off;
                    moveCompDelta(d, [20, 20, 0], t);
                    prev = d;
                    made++;
                }
            }
        });
        status("Made " + plural(made, "copy", "copies") + ", each " + Math.max(1, S.staggerFrames) + "f later and offset 20px", "ok");
    }
    function doSelectByLabel() {
        var comp = needComp(); if (!comp) { return; }
        var sel = selLayers(comp);
        if (!sel.length) { status("Select a layer to match its label color", "warn"); return; }
        var lab = sel[0].label, n = 0;
        for (var i = 1; i <= comp.numLayers; i++) {
            var L = comp.layer(i), on = (L.label === lab);
            trySet(L, "selected", on);
            if (on) { n++; }
        }
        status("Selected " + plural(n, "layer", "layers") + " with the same label color", "ok");
    }
    function doSelectChildren() {
        var comp = needComp(); if (!comp) { return; }
        var sel = selLayers(comp), n = 0, i, j;
        if (!sel.length) { status("Select parent layers first", "warn"); return; }
        for (i = 1; i <= comp.numLayers; i++) {
            var L = comp.layer(i);
            for (j = 0; j < sel.length; j++) { if (L.parent === sel[j]) { trySet(L, "selected", true); n++; break; } }
        }
        status(n ? ("Added " + plural(n, "child layer", "child layers") + " to the selection") : "The selection has no child layers", n ? "ok" : "info");
    }
    function doResetTransform() {
        var comp = needComp(); if (!comp) { return; }
        var layers = needLayers(comp, 1); if (!layers) { return; }
        var skipped = 0;
        run("Reset Transform", function () {
            for (var i = 0; i < layers.length; i++) {
                var tr = layers[i].transform;
                var sc = tr.scale, ro = tr.rotation, op = tr.opacity;
                if (sc.numKeys === 0) { var v = sc.value, o = []; for (var k = 0; k < v.length; k++) { o.push(100); } sc.setValue(o); } else { skipped++; }
                if (ro.numKeys === 0) { ro.setValue(0); } else { skipped++; }
                if (op.numKeys === 0) { op.setValue(100); } else { skipped++; }
            }
        });
        status("Reset scale, rotation and opacity on " + plural(layers.length, "layer", "layers") + (skipped ? " (animated properties left alone)" : ""), "ok");
    }
    function doMotionBlur() {
        var comp = needComp(); if (!comp) { return; }
        var layers = needLayers(comp, 1); if (!layers) { return; }
        var anyOff = false, i;
        for (i = 0; i < layers.length; i++) { if (!tryGet(layers[i], "motionBlur", false)) { anyOff = true; break; } }
        run("Motion Blur", function () {
            for (i = 0; i < layers.length; i++) { trySet(layers[i], "motionBlur", anyOff); }
            if (anyOff) { trySet(comp, "motionBlur", true); }
        });
        status("Motion blur " + (anyOff ? "on" : "off") + " for " + plural(layers.length, "layer", "layers"), "ok");
    }
    function doSpiral() {
        var comp = needComp(); if (!comp) { return; }
        var layers = arrangeTargets(comp, 2); if (!layers) { return; }
        var t = comp.time, n = layers.length, maxR = Math.min(comp.width, comp.height) * 0.4;
        run("Spiral", function () {
            for (var i = 0; i < n; i++) {
                var k = (i + 1) / n, a = i * 2.4; // golden-angle steps
                moveCenterTo(layers[i], comp.width / 2 + Math.cos(a) * maxR * Math.sqrt(k), comp.height / 2 + Math.sin(a) * maxR * Math.sqrt(k), t);
            }
        });
        status("Arranged " + n + " layers in a spiral", "ok");
    }
    function doWave() {
        var comp = needComp(); if (!comp) { return; }
        var layers = arrangeTargets(comp, 2); if (!layers) { return; }
        var t = comp.time, n = layers.length, amp = comp.height * 0.15;
        run("Wave", function () {
            for (var i = 0; i < n; i++) {
                var x = comp.width * 0.1 + comp.width * 0.8 * i / (n - 1);
                moveCenterTo(layers[i], x, comp.height / 2 + Math.sin(i / (n - 1) * 2 * Math.PI) * amp, t);
            }
        });
        status("Arranged " + n + " layers along a wave", "ok");
    }
    function doRotateEvenly() {
        var comp = needComp(); if (!comp) { return; }
        var layers = arrangeTargets(comp, 2); if (!layers) { return; }
        var n = layers.length;
        run("Rotate Evenly", function () {
            for (var i = 0; i < n; i++) {
                var ang = i * 360 / n;
                setStatic(layers[i].transform.rotation, function () { return ang; });
            }
        });
        status("Rotated " + n + " layers evenly around 360 degrees", "ok");
    }
    function doJitterPositions() {
        var comp = needComp(); if (!comp) { return; }
        var layers = needLayers(comp, 1); if (!layers) { return; }
        var t = comp.time, a = shiftDown() ? 80 : 20;
        run("Jitter Positions", function () {
            for (var i = 0; i < layers.length; i++) {
                moveCompDelta(layers[i], [(Math.random() * 2 - 1) * a, (Math.random() * 2 - 1) * a, 0], t);
            }
        });
        status("Nudged " + plural(layers.length, "layer", "layers") + " randomly by up to " + a + "px", "ok");
    }

    // =========================================================================
    //  Library: expressions
    //  $(Label) becomes a reference to the slider "<Item name> - <Label>".
    // =========================================================================
    var TXT = "var s = (typeof value === \"string\") ? value : (value.text !== undefined ? value.text : \"\" + value);";
    var LIB = [];
    function E(cat, name, desc, props, keys, sliders, lines) {
        LIB.push({ kind: "expr", cat: cat, name: name, desc: desc, props: props, keys: keys, sliders: sliders, lines: lines });
    }
    function T(cat, name, desc, fn) {
        LIB.push({ kind: "tool", cat: cat, name: name, desc: desc, run: fn });
    }
    var P = ["position"], R = ["rotation"], SC_ = ["scale"], O = ["opacity"], TX = ["sourceText"], NONE = [];

    // ---- Motion (12)
    E("motion", "Smooth Wiggle", "Soft, layered random drift", P, 0, [["Freq", 1.5], ["Amount", 40]],
        ["wiggle($(Freq), $(Amount), 3, 0.5);"]);
    E("motion", "Wiggle X Only", "Random motion on the horizontal axis", P, 0, [["Freq", 2], ["Amount", 40]],
        ["var w = wiggle($(Freq), $(Amount));", "var v = value;", "v[0] = w[0];", "v;"]);
    E("motion", "Wiggle Y Only", "Random motion on the vertical axis", P, 0, [["Freq", 2], ["Amount", 40]],
        ["var w = wiggle($(Freq), $(Amount));", "var v = value;", "v[1] = w[1];", "v;"]);
    E("motion", "Seamless Wiggle", "Wiggle that loops perfectly", P, 0, [["Freq", 2], ["Amount", 40], ["Loop Seconds", 3]],
        ["var f = $(Freq), a = $(Amount), L = Math.max(0.1, $(Loop Seconds));",
         "var t = time % L;",
         "var w1 = wiggle(f, a, 1, 0.5, t);",
         "var w2 = wiggle(f, a, 1, 0.5, t - L);",
         "linear(t, 0, L, w1, w2);"]);
    E("motion", "Stepped Wiggle", "Choppy, stop-motion wiggle", P, 0, [["Freq", 3], ["Amount", 40], ["FPS", 8]],
        ["posterizeTime($(FPS));", "wiggle($(Freq), $(Amount));"]);
    E("motion", "Jitter", "New random offset every frame", P, 0, [["Amount", 6], ["FPS", 24]],
        ["var a = $(Amount);",
         "seedRandom(index * 31 + Math.floor(time * $(FPS)), true);",
         "var result;",
         "if (value instanceof Array) {",
         "    result = [];",
         "    for (var i = 0; i < value.length; i++) { result.push(value[i] + random(-a, a)); }",
         "} else { result = value + random(-a, a); }",
         "result;"]);
    E("motion", "Impact Shake", "Hard shake that settles down", P, 0, [["Freq", 12], ["Amount", 60], ["Decay", 4]],
        ["var t = Math.max(0, time - inPoint);", "wiggle($(Freq), $(Amount) * Math.exp(-$(Decay) * t));"]);
    E("motion", "Orbit", "Circles around its position", P, 0, [["Radius", 100], ["Turns per Sec", 0.5]],
        ["var a = (time - inPoint) * $(Turns per Sec) * 2 * Math.PI;",
         "var r = $(Radius);",
         "var o = [Math.cos(a) * r, Math.sin(a) * r];",
         "if (value.length > 2) { o.push(0); }",
         "add(value, o);"]);
    E("motion", "Hover", "Gentle up-and-down float", P, 0, [["Height", 20], ["Cycles per Sec", 0.5]],
        ["var o = value;", "o[1] += Math.sin((time - inPoint) * $(Cycles per Sec) * 2 * Math.PI) * $(Height);", "o;"]);
    E("motion", "Drift", "Moves at a constant speed", P, 0, [["Speed X", 50], ["Speed Y", 0]],
        ["var t = time - inPoint;", "var o = value;", "o[0] += t * $(Speed X);", "o[1] += t * $(Speed Y);", "o;"]);
    E("motion", "Spiral Out", "Orbit with a growing radius", P, 0, [["Grow per Sec", 40], ["Turns per Sec", 0.5]],
        ["var t = Math.max(0, time - inPoint);",
         "var a = t * $(Turns per Sec) * 2 * Math.PI, r = t * $(Grow per Sec);",
         "var o = [Math.cos(a) * r, Math.sin(a) * r];",
         "if (value.length > 2) { o.push(0); }",
         "add(value, o);"]);
    E("motion", "Figure Eight", "Loops along a figure-8 path", P, 0, [["Size", 120], ["Cycles per Sec", 0.3]],
        ["var a = (time - inPoint) * $(Cycles per Sec) * 2 * Math.PI;",
         "var o = value;", "o[0] += Math.sin(a) * $(Size);", "o[1] += Math.sin(2 * a) * $(Size) / 2;", "o;"]);

    // ---- Rotation & Scale (10)
    E("rotscale", "Sway", "Rocks back and forth", R, 0, [["Angle", 10], ["Cycles per Sec", 0.5]],
        ["value + Math.sin((time - inPoint) * $(Cycles per Sec) * 2 * Math.PI) * $(Angle);"]);
    E("rotscale", "Pendulum", "Swing that slowly comes to rest", R, 0, [["Angle", 30], ["Cycles per Sec", 1], ["Decay", 0.8]],
        ["var t = Math.max(0, time - inPoint);",
         "value + $(Angle) * Math.sin(t * $(Cycles per Sec) * 2 * Math.PI) * Math.exp(-$(Decay) * t);"]);
    E("rotscale", "Spin", "Rotates continuously", R, 0, [["Degrees per Sec", 90]],
        ["value + (time - inPoint) * $(Degrees per Sec);"]);
    E("rotscale", "Pulse", "Breathes bigger and smaller", SC_, 0, [["Amount", 10], ["Cycles per Sec", 1]],
        ["mul(value, 1 + Math.sin((time - inPoint) * $(Cycles per Sec) * 2 * Math.PI) * $(Amount) / 100);"]);
    E("rotscale", "Heartbeat", "Double thump on a beat", SC_, 0, [["Amount", 12], ["BPM", 70]],
        ["var p = ((time - inPoint) * $(BPM) / 60) % 1;",
         "var b = Math.exp(-Math.pow((p - 0.08) * 30, 2)) + 0.6 * Math.exp(-Math.pow((p - 0.28) * 30, 2));",
         "mul(value, 1 + b * $(Amount) / 100);"]);
    E("rotscale", "Elastic Pop In", "Scales up from zero with a wobble", SC_, 0, [["Freq", 3], ["Decay", 5]],
        ["var t = Math.max(0, time - inPoint);",
         "mul(value, 1 - Math.exp(-$(Decay) * t) * Math.cos($(Freq) * t * 2 * Math.PI));"]);
    E("rotscale", "Squash & Stretch", "Stretches with movement speed", SC_, 0, [["Amount", 30]],
        ["var v = length(transform.position.velocity);",
         "var k = Math.min(0.5, v / 2000 * $(Amount) / 100);",
         "var s = value;", "s[0] = value[0] * (1 + k);", "s[1] = value[1] * (1 - k);", "s;"]);
    E("rotscale", "Uniform Scale", "Locks every axis to X scale", SC_, 0, [],
        ["var s = value;", "for (var i = 1; i < s.length; i++) { s[i] = s[0]; }", "s;"]);
    E("rotscale", "Counter Scale", "Cancels out the parent's scale", SC_, 0, [],
        ["var s = value;",
         "if (hasParent) {",
         "    var ps = parent.transform.scale.value;",
         "    for (var i = 0; i < s.length; i++) { var d = (i < ps.length && ps[i] != 0) ? ps[i] : 100; s[i] = s[i] * 100 / d; }",
         "}",
         "s;"]);
    E("rotscale", "Counter Rotate", "Stays upright inside a rotating parent", R, 0, [],
        ["hasParent ? value - parent.transform.rotation : value;"]);

    // ---- Time & Loop (12)
    E("time", "Loop In", "Repeats the keys before the first one", NONE, 2, [], ["loopIn(\"cycle\");"]);
    E("time", "Loop Offset", "Repeats and keeps building on itself", NONE, 2, [], ["loopOut(\"offset\");"]);
    E("time", "Continue Motion", "Keeps going at the last speed", NONE, 2, [], ["loopOut(\"continue\");"]);
    E("time", "Loop In & Out", "Cycles before and after the keys", NONE, 2, [],
        ["var r = value;", "if (numKeys > 1) { r = (time < key(1).time) ? loopIn(\"cycle\") : loopOut(\"cycle\"); }", "r;"]);
    E("time", "Loop Last Keys", "Cycles only the last N keyframes", NONE, 2, [["Keys", 2]],
        ["loopOut(\"cycle\", Math.max(1, Math.round($(Keys))));"]);
    E("time", "Delay", "Plays the animation later", NONE, 0, [["Frames", 5]],
        ["valueAtTime(time - framesToTime($(Frames)));"]);
    E("time", "Cascade by Index", "Each layer starts a bit later", NONE, 0, [["Frames per Layer", 3]],
        ["valueAtTime(time - framesToTime((index - 1) * $(Frames per Layer)));"]);
    E("time", "Speed", "Plays the animation faster or slower", NONE, 0, [["Speed %", 50]],
        ["valueAtTime(inPoint + (time - inPoint) * $(Speed %) / 100);"]);
    E("time", "Hold Frames", "Steps the animation at a low frame rate", NONE, 0, [["FPS", 8]],
        ["posterizeTime($(FPS));", "value;"]);
    E("time", "Reverse Time", "Plays the animation backwards", NONE, 0, [],
        ["valueAtTime(inPoint + outPoint - time);"]);
    E("time", "Random Delay", "Random start offset per layer", NONE, 0, [["Max Frames", 10]],
        ["seedRandom(index, true);", "valueAtTime(time - framesToTime(random(0, $(Max Frames))));"]);
    E("time", "Freeze Frame", "Holds the value from one frame", NONE, 0, [["Frame", 0]],
        ["valueAtTime(framesToTime($(Frame)));"]);

    // ---- Link & Layout (9)
    E("link", "Look at Center", "Points toward the comp center", R, 0, [["Offset", 0]],
        ["var p = toComp(anchorPoint);",
         "radiansToDegrees(Math.atan2(thisComp.height / 2 - p[1], thisComp.width / 2 - p[0])) + $(Offset);"]);
    E("link", "Look at Layer Above", "Points toward the layer above", R, 0, [["Offset", 0]],
        ["var r = value;",
         "if (index > 1) {",
         "    var L = thisComp.layer(index - 1);",
         "    var p = toComp(anchorPoint), q = L.toComp(L.anchorPoint);",
         "    r = radiansToDegrees(Math.atan2(q[1] - p[1], q[0] - p[0])) + $(Offset);",
         "}",
         "r;"]);
    E("link", "Auto Orient", "Faces the direction it moves", R, 0, [["Offset", 0]],
        ["var v = transform.position.velocity;",
         "(length(v) > 0.5) ? radiansToDegrees(Math.atan2(v[1], v[0])) + $(Offset) : value;"]);
    E("link", "Follow Layer Above", "Trails the layer above", P, 0, [["Delay Frames", 4]],
        ["var r = value;",
         "if (index > 1) { r = thisComp.layer(index - 1).transform.position.valueAtTime(time - framesToTime($(Delay Frames))); }",
         "r;"]);
    E("link", "Copy Layer Above", "Same transform value as the layer above", P, 0, [],
        ["var r = value;",
         "if (index > 1) { r = thisComp.layer(index - 1)(\"ADBE Transform Group\")(thisProperty.propertyIndex).value; }",
         "r;"]);
    E("link", "Mirror Layer Above", "Mirrors the layer above left to right", P, 0, [],
        ["var r = value;",
         "if (index > 1) {",
         "    var p = thisComp.layer(index - 1).transform.position.value;",
         "    r[0] = thisComp.width - p[0];",
         "    r[1] = p[1];",
         "}",
         "r;"]);
    E("link", "Snap to Grid", "Rounds the position to a grid", P, 0, [["Grid", 50]],
        ["var g = Math.max(1, $(Grid));", "var r = value;",
         "for (var i = 0; i < r.length; i++) { r[i] = Math.round(r[i] / g) * g; }", "r;"]);
    E("link", "Keep in Frame", "Never leaves the comp edges", P, 0, [],
        ["var r = value;", "r[0] = clamp(r[0], 0, thisComp.width);", "r[1] = clamp(r[1], 0, thisComp.height);", "r;"]);
    E("link", "Lock to Center", "Pinned to the comp center", P, 0, [],
        ["var r = value;", "r[0] = thisComp.width / 2;", "r[1] = thisComp.height / 2;", "r;"]);

    // ---- Opacity & Color (8)
    E("color", "Blink", "Switches on and off", O, 0, [["Blinks per Sec", 2]],
        ["(Math.floor((time - inPoint) * $(Blinks per Sec) * 2) % 2) ? 0 : value;"]);
    E("color", "Auto Fade", "Fades in and out at the layer ends", O, 0, [["Frames", 10]],
        ["var f = framesToTime($(Frames));",
         "Math.min(linear(time, inPoint, inPoint + f, 0, value), linear(time, outPoint - f, outPoint, value, 0));"]);
    E("color", "Flicker", "Random brightness flicker", O, 0, [["Rate", 15], ["Amount", 60]],
        ["seedRandom(index * 7 + Math.floor(time * $(Rate)), true);", "value * random(1 - $(Amount) / 100, 1);"]);
    E("color", "Breathe", "Slow fade up and down", O, 0, [["Amount", 50], ["Cycles per Sec", 0.5]],
        ["value * (1 - $(Amount) / 100 * (0.5 + 0.5 * Math.sin((time - inPoint) * $(Cycles per Sec) * 2 * Math.PI)));"]);
    E("color", "Random Strobe", "Randomly on or off", O, 0, [["Rate", 12], ["Chance %", 50]],
        ["seedRandom(index * 13 + Math.floor(time * $(Rate)), true);", "(random() < $(Chance %) / 100) ? value : 0;"]);
    E("color", "Distance Fade", "Fades out away from the center", O, 0, [["Inner", 200], ["Outer", 600]],
        ["var p = toComp(anchorPoint);",
         "var d = length([p[0], p[1]], [thisComp.width / 2, thisComp.height / 2]);",
         "linear(d, $(Inner), $(Outer), value, 0);"]);
    E("color", "Hue Cycle", "Rotates through the color wheel (select a color property)", NONE, 0, [["Cycles per Sec", 0.2]],
        ["var h = rgbToHsl(value);", "h[0] = ((h[0] + (time - inPoint) * $(Cycles per Sec)) % 1 + 1) % 1;", "hslToRgb(h);"]);
    E("color", "Random Color", "Different color per layer (select a color property)", NONE, 0, [["Saturation", 70], ["Lightness", 55]],
        ["seedRandom(index, true);", "hslToRgb([random(), $(Saturation) / 100, $(Lightness) / 100, 1]);"]);

    // ---- Text (9) - applied to Source Text
    E("text", "Number Counter", "Shows a slider value as text", TX, 0, [["Value", 0], ["Decimals", 0]],
        ["var d = Math.max(0, Math.min(6, Math.round($(Decimals))));", "$(Value).toFixed(d);"]);
    E("text", "Number with Commas", "1234567 becomes 1,234,567", TX, 0, [["Value", 1000]],
        ["var n = Math.round($(Value));",
         "var s = Math.abs(n).toString().replace(/\\B(?=(\\d{3})+(?!\\d))/g, \",\");",
         "(n < 0 ? \"-\" : \"\") + s;"]);
    E("text", "Timecode", "Shows the current timecode", TX, 0, [], ["timeToTimecode(time);"]);
    E("text", "Countdown", "Counts down as m:ss", TX, 0, [["Seconds", 60]],
        ["var s = Math.max(0, Math.ceil($(Seconds) - (time - inPoint)));",
         "var m = Math.floor(s / 60), r = s % 60;",
         "m + \":\" + (r < 10 ? \"0\" : \"\") + r;"]);
    E("text", "Typewriter", "Types the text out with a cursor", TX, 0, [["Chars per Sec", 15]],
        [TXT,
         "var n = Math.floor(Math.max(0, time - inPoint) * $(Chars per Sec));",
         "var cur = (n < s.length && Math.floor(time * 2) % 2 == 0) ? \"|\" : \"\";",
         "s.substr(0, n) + cur;"]);
    E("text", "Decode", "Scrambled letters resolve into the text", TX, 0, [["Chars per Sec", 12]],
        [TXT,
         "var n = Math.floor(Math.max(0, time - inPoint) * $(Chars per Sec));",
         "var pool = \"ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#$%&\";",
         "seedRandom(Math.floor(time * 30), true);",
         "var o = \"\";",
         "for (var i = 0; i < s.length; i++) {",
         "    var ch = s.charAt(i);",
         "    o += (i < n || ch == \" \") ? ch : pool.charAt(Math.floor(random(pool.length)));",
         "}",
         "o;"]);
    E("text", "Uppercase", "Shows the text in capitals", TX, 0, [], [TXT, "s.toUpperCase();"]);
    E("text", "Word by Word", "Reveals one word at a time", TX, 0, [["Words per Sec", 3]],
        [TXT, "var w = s.split(\" \");", "w.slice(0, Math.floor(Math.max(0, time - inPoint) * $(Words per Sec)) + 1).join(\" \");"]);
    E("text", "Frame Number", "Shows the current frame", TX, 0, [], ["\"\" + timeToFrames(time);"]);

    // ---- Utility (8) - work on any selected property
    E("utility", "Smooth", "Smooths out jittery animation", P, 0, [["Width", 0.2], ["Samples", 5]],
        ["smooth($(Width), Math.max(2, Math.round($(Samples))));"]);
    E("utility", "Clamp Value", "Keeps the value between Min and Max", O, 0, [["Min", 0], ["Max", 100]],
        ["clamp(value, $(Min), $(Max));"]);
    E("utility", "Multiply", "Scales the value by a percentage", SC_, 0, [["Percent", 100]],
        ["mul(value, $(Percent) / 100);"]);
    E("utility", "Offset", "Adds the same amount to every axis", P, 0, [["Amount", 0]],
        ["var a = $(Amount);", "var r;",
         "if (value instanceof Array) { r = []; for (var i = 0; i < value.length; i++) { r.push(value[i] + a); } } else { r = value + a; }",
         "r;"]);
    E("utility", "Round Values", "Rounds to whole numbers", P, 0, [],
        ["var r;",
         "if (value instanceof Array) { r = []; for (var i = 0; i < value.length; i++) { r.push(Math.round(value[i])); } } else { r = Math.round(value); }",
         "r;"]);
    E("utility", "Invert Opacity", "100% becomes 0% and back", O, 0, [], ["100 - value;"]);
    E("utility", "Random Offset", "Fixed random offset per layer", P, 0, [["Amount", 50]],
        ["seedRandom(index, true);", "var a = $(Amount);", "var r;",
         "if (value instanceof Array) { r = []; for (var i = 0; i < value.length; i++) { r.push(value[i] + random(-a, a)); } } else { r = value + random(-a, a); }",
         "r;"]);
    E("utility", "Index Step X", "Offsets each layer by its index", P, 0, [["Step", 20]],
        ["var st = (index - 1) * $(Step);", "var r = value;",
         "if (r instanceof Array) { r[0] += st; } else { r += st; }", "r;"]);

    // ---- Tools (20)
    T("align", "Align Left", "Left edges to the comp (Shift: to the selection)", function () { doAlign("left"); });
    T("align", "Align Center", "Horizontal centers to the comp (Shift: selection)", function () { doAlign("hcenter"); });
    T("align", "Align Right", "Right edges to the comp (Shift: to the selection)", function () { doAlign("right"); });
    T("align", "Align Top", "Top edges to the comp (Shift: to the selection)", function () { doAlign("top"); });
    T("align", "Align Middle", "Vertical centers to the comp (Shift: selection)", function () { doAlign("vmiddle"); });
    T("align", "Align Bottom", "Bottom edges to the comp (Shift: to the selection)", function () { doAlign("bottom"); });
    T("align", "Fit to Comp", "Scales down or up to fit inside and centers", function () { doFit(false); });
    T("align", "Fill Comp", "Scales to cover the whole frame and centers", function () { doFit(true); });
    T("layers", "Sequence", "Plays layers one after another (Shift: overlap)", doSequence);
    T("layers", "Shuffle", "Random order, stagger frames apart", doShuffle);
    T("layers", "Rename", "Numbers layers from the first name (Name 01...)", doRename);
    T("layers", "Split at Playhead", "Cuts layers in two at the current time", doSplit);
    T("layers", "Background Solid", "Adds a dark solid at the bottom", doBgSolid);
    T("layers", "Adjustment Layer", "Adds one above the selection", doAdjust);
    T("layers", "Scatter", "Random positions across the comp", doScatter);
    T("keys", "Bake Expressions", "Turns expressions into keyframes", doBake);
    T("keys", "Clear Expressions", "Removes expressions from the selection", doClearExpr);
    T("keys", "Expressions On/Off", "Switches selected expressions on or off", doToggleExpr);
    T("keys", "Keys to Playhead", "Moves selected keys to start at the current time", doKeysToCTI);
    T("keys", "Hold Keys", "Toggles hold on the selected keys", doHold);


    // ---- v4 additions: expressions (8)
    E("motion", "Gravity Bounce", "Drops in and bounces to rest", P, 0, [["Height", 400], ["Gravity", 3000], ["Bounciness", 50]],
        ["var t = Math.max(0, time - inPoint);",
         "var h = Math.max(1, $(Height)), g = Math.max(1, $(Gravity)), e = clamp($(Bounciness) / 100, 0, 0.95);",
         "var tFall = Math.sqrt(2 * h / g), y = 0;",
         "if (t < tFall) { y = -h + 0.5 * g * t * t; } else {",
         "    t -= tFall;",
         "    var vb = Math.sqrt(2 * g * h) * e;",
         "    for (var i = 0; i < 16; i++) {",
         "        var tb = 2 * vb / g;",
         "        if (t < tb) { y = -(vb * t - 0.5 * g * t * t); break; }",
         "        t -= tb; vb *= e;",
         "    }",
         "}",
         "var r = value;", "r[1] += y;", "r;"]);
    E("motion", "Slide In", "Glides in from the left at the layer start", P, 0, [["Distance", 300], ["Seconds", 0.6]],
        ["var k = Math.min(1, Math.max(0, time - inPoint) / Math.max(0.01, $(Seconds)));",
         "var e = 1 - Math.pow(1 - k, 3);",
         "var r = value;", "r[0] -= (1 - e) * $(Distance);", "r;"]);
    E("rotscale", "Jelly", "Squishy wobble on X and Y", SC_, 0, [["Amount", 8], ["Cycles per Sec", 2]],
        ["var a = Math.sin((time - inPoint) * $(Cycles per Sec) * 2 * Math.PI) * $(Amount) / 100;",
         "var s = value;", "s[0] = value[0] * (1 + a);", "s[1] = value[1] * (1 - a);", "s;"]);
    E("time", "Ping-Pong Loop", "Plays the keys forward then backward", NONE, 2, [], ["loopOut(\"pingpong\");"]);
    E("link", "Orbit Layer Above", "Circles around the layer above", P, 0, [["Radius", 150], ["Turns per Sec", 0.3]],
        ["var r = value;",
         "if (index > 1) {",
         "    var c = thisComp.layer(index - 1).transform.position.value;",
         "    var a = (time - inPoint) * $(Turns per Sec) * 2 * Math.PI;",
         "    r[0] = c[0] + Math.cos(a) * $(Radius);",
         "    r[1] = c[1] + Math.sin(a) * $(Radius);",
         "}",
         "r;"]);
    E("color", "Fade In by Index", "Each layer fades in a little later", O, 0, [["Delay Frames", 4], ["Fade Frames", 10]],
        ["var st = inPoint + framesToTime((index - 1) * $(Delay Frames));",
         "linear(time, st, st + framesToTime(Math.max(1, $(Fade Frames))), 0, value);"]);
    E("text", "Random Number", "A new random number at a set rate", TX, 0, [["Min", 0], ["Max", 100], ["Per Sec", 4]],
        ["seedRandom(index * 17 + Math.floor(time * Math.max(0.01, $(Per Sec))), true);",
         "\"\" + Math.floor(random($(Min), $(Max) + 1));"]);
    E("text", "Today's Date", "Shows the current date (YYYY-MM-DD)", TX, 0, [],
        ["var d = new Date();",
         "function two(n) { return (n < 10 ? \"0\" : \"\") + n; }",
         "d.getFullYear() + \"-\" + two(d.getMonth() + 1) + \"-\" + two(d.getDate());"]);

    // ---- v4 additions: keyframe tools (10)
    T("keys", "Ease All Keys", "Applies the current curve to every key on the selection", function () { doSelectAllKeys(true); });
    T("keys", "Select All Keys", "Selects every keyframe on the selected properties or layers", function () { doSelectAllKeys(false); });
    T("keys", "Nudge Keys Back", "Moves selected keys 1 frame earlier (Shift: 5)", function () { doNudgeKeys(-1); });
    T("keys", "Nudge Keys Forward", "Moves selected keys 1 frame later (Shift: 5)", function () { doNudgeKeys(1); });
    T("keys", "Stretch Keys x2", "Doubles the time between selected keys", function () { doScaleKeys(2); });
    T("keys", "Compress Keys x0.5", "Halves the time between selected keys", function () { doScaleKeys(0.5); });
    T("keys", "Spread Keys Evenly", "Spaces 3+ selected keys evenly in time", doSpreadKeys);
    T("keys", "Ping-Pong Keys", "Adds a mirrored copy after the selected keys", doPingPongKeys);
    T("keys", "Key at Playhead", "Adds a keyframe on the selected properties", doAddKeyHere);
    T("keys", "Clean Keys", "Removes keys that don't change anything", doCleanKeys);

    // ---- v4 additions: arrange (8)
    T("arrange", "Grid", "Lays out the selected layers in a centered grid", doGrid);
    T("arrange", "Circle", "Places the selected layers around a circle", doCircle);
    T("arrange", "Line Up", "Spaces layers evenly across the middle", function () { doLine(false); });
    T("arrange", "Stack", "Spaces layers evenly down the middle", function () { doLine(true); });
    T("arrange", "Random Rotation", "Rotates each layer randomly, up to 30 degrees (Shift: 180)", doRandomRotation);
    T("arrange", "Random Scale", "Scales each layer randomly between 60 and 140%", doRandomScale);
    T("arrange", "Match Size", "Scales layers to the width of the top selected layer", doMatchSize);
    T("arrange", "Mirror Position", "Flips layers to the other side of the comp", doMirrorX);

    // ---- v4 additions: layer tools (8)
    T("layers", "Reverse Layer Order", "Flips the stacking order of the selected layers", doReverseOrder);
    T("layers", "Parent Chain", "Parents each selected layer to the one above it", doParentChain);
    T("layers", "Parent to Layer Above", "Parents each layer to whatever is right above it", doParentAbove);
    T("layers", "Extend to Comp", "Makes layers last the whole comp", function () { doInOut("extend"); });
    T("layers", "Cut Start at Playhead", "Moves the layer start to the current time", function () { doInOut("start"); });
    T("layers", "Cut End at Playhead", "Moves the layer end to the current time", function () { doInOut("end"); });
    T("layers", "Random Labels", "Gives each layer a random label color", doRandomLabels);
    T("layers", "Lock / Unlock", "Locks the selection, or unlocks it if all are locked", doToggleLock);


    // ---- v5 additions: expressions (12)
    E("motion", "Sine Wave X", "Swings smoothly left and right", P, 0, [["Distance", 80], ["Cycles per Sec", 0.5]],
        ["var r = value;", "r[0] += Math.sin((time - inPoint) * $(Cycles per Sec) * 2 * Math.PI) * $(Distance);", "r;"]);
    E("motion", "Noise Drift", "Smooth, organic wandering", P, 0, [["Amount", 60], ["Speed", 0.5]],
        ["var t = (time - inPoint) * $(Speed), a = $(Amount);",
         "var r = value;", "r[0] += noise([t, 0]) * a;", "r[1] += noise([t, 50]) * a;", "r;"]);
    E("rotscale", "Wind Sway", "Gusty, uneven rocking", R, 0, [["Angle", 12], ["Speed", 0.8]],
        ["value + noise((time - inPoint) * $(Speed)) * $(Angle);"]);
    E("rotscale", "Spin In", "Spins into place at the layer start", R, 0, [["Angle", 180], ["Seconds", 0.6]],
        ["var k = Math.min(1, Math.max(0, time - inPoint) / Math.max(0.01, $(Seconds)));",
         "value - Math.pow(1 - k, 3) * $(Angle);"]);
    E("time", "Stutter", "Repeats short chunks of the animation", NONE, 0, [["Chunk Frames", 4]],
        ["var c = framesToTime(Math.max(1, Math.round($(Chunk Frames))));",
         "var t = Math.max(0, time - inPoint);",
         "valueAtTime(inPoint + Math.floor(t / (2 * c)) * c + (t % c));"]);
    E("time", "Loop Range", "Loops between two times you choose", NONE, 0, [["Start Sec", 0], ["End Sec", 1]],
        ["var a = $(Start Sec), b = Math.max(a + thisComp.frameDuration, $(End Sec));",
         "(time < a) ? value : valueAtTime(a + ((time - a) % (b - a)));"]);
    E("link", "Lag Behind Layer Above", "Follows the layer above with a soft lag", P, 0, [["Samples", 6]],
        ["var r = value;",
         "if (index > 1) {",
         "    var p = thisComp.layer(index - 1).transform.position;",
         "    var n = Math.max(1, Math.round($(Samples)));",
         "    var acc = p.valueAtTime(time);",
         "    for (var i = 1; i < n; i++) { acc = add(acc, p.valueAtTime(time - i * thisComp.frameDuration * 2)); }",
         "    r = div(acc, n);",
         "}",
         "r;"]);
    E("link", "Scale by Distance", "Smaller toward the edges of the frame", SC_, 0, [["Range", 800], ["Edge %", 50]],
        ["var p = toComp(anchorPoint);",
         "var d = length([p[0], p[1]], [thisComp.width / 2, thisComp.height / 2]);",
         "mul(value, linear(d, 0, Math.max(1, $(Range)), 1, $(Edge %) / 100));"]);
    E("color", "Beat Flash", "Bright on each beat, then dims", O, 0, [["BPM", 120], ["Depth", 60]],
        ["var p = ((time - inPoint) * $(BPM) / 60) % 1;",
         "var d = $(Depth) / 100;",
         "value * ((1 - d) + d * Math.exp(-p * 6));"]);
    E("color", "Opacity by Speed", "More visible the faster it moves", O, 0, [["Full at Speed", 800], ["Min %", 20]],
        ["var v = length(transform.position.velocity);", "linear(v, 0, Math.max(1, $(Full at Speed)), $(Min %), value);"]);
    E("text", "Clock", "Comp time as HH:MM:SS", TX, 0, [],
        ["var t = Math.floor(time);",
         "function two(n) { return (n < 10 ? \"0\" : \"\") + n; }",
         "two(Math.floor(t / 3600)) + \":\" + two(Math.floor(t / 60) % 60) + \":\" + two(t % 60);"]);
    E("text", "Title Case", "Capitalizes Every Word", TX, 0, [],
        [TXT, "s.toLowerCase().replace(/(^|\\s)([a-z])/g, function (m, a, b) { return a + b.toUpperCase(); });"]);

    // ---- v6 additions
    T("keys", "Marker at Playhead", "Adds a marker on the selected layers (or the comp if none)", doMarkerHere);
    T("keys", "Markers from Keys", "Adds a layer marker at each selected keyframe", doMarkersFromKeys);
    T("keys", "Clear Markers", "Removes all markers from the selected layers", doClearMarkers);
    T("keys", "Check Expressions", "Finds expressions with errors and selects their layers", doCheckExpr);

    // ---- v5 additions: tools (12)
    T("keys", "Snap Keys to Frames", "Moves selected keys onto whole frames", doSnapKeys);
    T("keys", "Randomize Key Timing", "Shifts each selected key by up to 2 frames (Shift: 5)", doJitterKeys);
    T("keys", "Delete Keys After Playhead", "Removes keys later than the current time", doDeleteKeysAfter);
    T("layers", "Duplicate with Offset", "4 copies, each later by the stagger frames and offset 20px", doDuplicateOffset);
    T("layers", "Select by Label", "Selects every layer with the same label color", doSelectByLabel);
    T("layers", "Select Children", "Adds layers parented to the selection", doSelectChildren);
    T("layers", "Reset Transform", "Scale 100%, rotation 0, opacity 100% (unanimated only)", doResetTransform);
    T("layers", "Motion Blur On/Off", "Toggles motion blur on the selected layers", doMotionBlur);
    T("arrange", "Spiral", "Arranges layers in a sunflower spiral", doSpiral);
    T("arrange", "Wave", "Arranges layers along a sine wave", doWave);
    T("arrange", "Rotate Evenly", "Spreads rotations evenly around 360 degrees", doRotateEvenly);
    T("arrange", "Jitter Positions", "Nudges layers randomly by up to 20px (Shift: 80px)", doJitterPositions);

    var LIB_CATS = [
        { id: "fav", label: "Favorites" }, { id: "recent", label: "Recent" }, { id: "mine", label: "Mine" },
        { id: "motion", label: "Motion" }, { id: "rotscale", label: "Rot/Scale" }, { id: "time", label: "Time" },
        { id: "link", label: "Link" }, { id: "color", label: "Color" }, { id: "text", label: "Text" },
        { id: "utility", label: "Utility" }, { id: "align", label: "Align" }, { id: "arrange", label: "Arrange" },
        { id: "layers", label: "Layers" }, { id: "keys", label: "Keys" }
    ];

    // Favorites and recently used items, remembered between sessions.
    function loadList(key) {
        var v = String(loadSetting(key, "")), out = [], parts = v ? v.split("|") : [];
        for (var i = 0; i < parts.length; i++) { if (parts[i]) { out.push(parts[i]); } }
        return out;
    }
    var FAVS = loadList("favs"), RECENT = loadList("recent");
    function indexOfName(list, name) { for (var i = 0; i < list.length; i++) { if (list[i] === name) { return i; } } return -1; }
    function isFav(item) { return indexOfName(FAVS, item.name) >= 0; }
    function toggleFav(item) {
        var i = indexOfName(FAVS, item.name);
        if (i >= 0) { FAVS.splice(i, 1); } else { FAVS.push(item.name); }
        saveSetting("favs", FAVS.join("|"));
        status(item.name + (i >= 0 ? " removed from" : " added to") + " Favorites", "ok");
    }
    function noteRecent(item) {
        var i = indexOfName(RECENT, item.name);
        if (i >= 0) { RECENT.splice(i, 1); }
        RECENT.unshift(item.name);
        if (RECENT.length > 8) { RECENT.length = 8; }
        saveSetting("recent", RECENT.join("|"));
    }
    // My Expressions: expressions saved from your own layers, stored as
    // escape(name)~escape(body) entries so any text survives the settings file.
    function loadMine() {
        var out = [], parts = loadList("myExprs");
        for (var i = 0; i < parts.length; i++) {
            var f = parts[i].split("~");
            if (f.length < 2) { continue; }
            out.push({ kind: "expr", cat: "mine", name: unescape(f[0]), desc: "Your saved expression (Shift+Click to delete)", props: [], keys: 0, sliders: [], raw: unescape(f[1]) });
        }
        return out;
    }
    var MINE = loadMine();
    function saveMine() {
        var parts = [];
        for (var i = 0; i < MINE.length; i++) { parts.push(escape(MINE[i].name) + "~" + escape(MINE[i].raw)); }
        saveSetting("myExprs", parts.join("|"));
    }
    function doSaveExpressions() {
        var comp = needComp(); if (!comp) { return; }
        var sp = comp.selectedProperties, n = 0, skipped = 0;
        for (var i = 0; i < sp.length; i++) {
            var p = sp[i], body = "";
            try { if (!isLeaf(p) || !p.canSetExpression) { continue; } body = p.expression; } catch (e) { continue; }
            // keep the user's code, without MotionCraft's own tag lines
            body = body.replace(/^\/\/ MotionCraft[^\n]*\n?/gm, "");
            if (!body || /^\s*$/.test(body)) { skipped++; continue; }
            var base = layerOfProp(p).name + " - " + p.name, name = base, k = 2;
            while (itemByName(name)) { name = base + " " + (k++); }
            MINE.push({ kind: "expr", cat: "mine", name: name, desc: "Your saved expression (Shift+Click to delete)", props: [], keys: 0, sliders: [], raw: body });
            n++;
        }
        if (!n) { status(skipped ? "The selected properties have no expressions" : "Select properties that have expressions", "warn"); return; }
        saveMine();
        bindLibRows();
        status("Saved " + plural(n, "expression", "expressions") + " to Mine", "ok");
    }
    var SAVE_ITEM = { kind: "tool", cat: "mine", name: "Save Selected Expressions", desc: "Saves expressions from the selected properties to Mine", run: doSaveExpressions };
    function allItems() { return LIB.concat(MINE, [SAVE_ITEM]); }
    function itemByName(name) {
        var all = allItems();
        for (var i = 0; i < all.length; i++) { if (all[i].name === name) { return all[i]; } }
        return null;
    }
    function itemsFromNames(names) {
        var out = [];
        for (var i = 0; i < names.length; i++) { var it = itemByName(names[i]); if (it) { out.push(it); } }
        return out;
    }
    function libItems(cat) {
        if (cat === "fav") { return itemsFromNames(FAVS); }
        if (cat === "recent") { return itemsFromNames(RECENT); }
        if (cat === "mine") { return [SAVE_ITEM].concat(MINE); }
        var out = [];
        for (var i = 0; i < LIB.length; i++) { if (LIB[i].cat === cat) { out.push(LIB[i]); } }
        return out;
    }
    function searchLib(q) {
        q = String(q).toLowerCase().replace(/^\s+|\s+$/g, "");
        var out = [];
        if (!q) { return out; }
        var all = allItems();
        for (var i = 0; i < all.length; i++) {
            var it = all[i];
            if ((it.name + " " + it.desc + " " + it.cat).toLowerCase().indexOf(q) >= 0) { out.push(it); }
        }
        return out;
    }
    function libTag(item) { return "// MotionCraft Library: " + item.name; }
    function libExpression(item) {
        if (item.raw !== undefined) { return libTag(item) + "\n" + item.raw; }
        var body = item.lines.join("\n").replace(/\$\(([^)]+)\)/g, function (m, label) {
            return "effect(\"" + item.name + " - " + label + "\")(1).value";
        });
        return libTag(item) + " (EffectCraft)\n" + body;
    }
    function runLibItem(item) {
        if (item.cat === "mine" && item.raw !== undefined && shiftDown()) {
            for (var m = 0; m < MINE.length; m++) { if (MINE[m] === item) { MINE.splice(m, 1); break; } }
            saveMine();
            bindLibRows();
            status("Deleted \"" + item.name + "\" from Mine", "ok");
            return;
        }
        remember(item.name, function () { runLibItem(item); });
        noteRecent(item);
        try { refreshQuick(); } catch (eQ) {}
        if (item.kind === "tool") { item.run(); return; }
        var comp = needComp(); if (!comp) { return; }
        var targets = selectedExprTargets(comp, item.keys);
        if (!targets.length && item.props.length) { targets = transformTargets(selLayers(comp), item.keys, item.props); }
        if (!targets.length) {
            var what = item.props.length ? ("layers (uses " + item.props[0].replace("sourceText", "Source Text") + ")") : "a property";
            status("Select " + (item.raw !== undefined ? "the properties to apply it to" : what + (item.keys > 1 ? " with 2+ keyframes" : "")) + " for " + item.name, "warn");
            return;
        }
        var tag = libTag(item), defs = [];
        for (var i = 0; i < item.sliders.length; i++) { defs.push([item.name + " - " + item.sliders[i][0], item.sliders[i][1]]); }
        var res = exprTool(item.name, targets, defs.length ? defs : null, libExpression(item), tag, function (p) { return hasTagged(p, tag); });
        exprReport(res, item.name);
    }

    function doUndo() {
        try {
            var id = 0;
            try { id = app.findMenuCommandId("Undo"); } catch (e) {}
            app.executeCommand(id || 16);
            status("Undo", "info");
        } catch (e2) {
            status("Undo isn't available to scripts in this build", "warn");
        }
    }

    // =========================================================================
    //  Status
    // =========================================================================
    var UI = {};
    var statusState = { msg: "Ready", kind: "info" };
    function status(msg, kind) {
        statusState.msg = msg;
        statusState.kind = kind || "ok";
        repaint(UI.status);
    }

    // =========================================================================
    //  Build the UI
    // =========================================================================
    var isPanel = false;
    try { isPanel = (typeof Panel !== "undefined") && (thisObj instanceof Panel); } catch (e) {}
    var win = isPanel ? thisObj : new Window("palette", NAME, undefined, { resizeable: true });
    var isWindowMode = !isPanel;

    win.orientation = "column";
    win.alignChildren = ["fill", "top"]; win.__ac = ["fill", "top"];
    win.spacing = 8;
    win.margins = [10, 10, 10, 10];
    try { win.graphics.backgroundColor = win.graphics.newBrush(win.graphics.BrushType.SOLID_COLOR, C.bg); } catch (e) {}

    var W = 232;

    // Containers remember their own layout settings, because MotionCraft lays
    // everything out itself (see doLayout) instead of trusting the host.
    function paintBg(g) {
        g.onDraw = function () {
            try { var gr = this.graphics; gr.newPath(); gr.rectPath(0, 0, this.size[0], this.size[1]); gr.fillPath(brush(gr, C.bg)); } catch (e) {}
        };
    }
    function container(parent, dir, spacing, ac) {
        var g = parent.add("group");
        g.orientation = dir;
        g.spacing = (spacing === undefined) ? 6 : spacing;
        g.margins = 0;
        g.__box = true;
        g.__dir = dir;
        g.__sp = g.spacing;
        g.__m = [0, 0, 0, 0];
        g.__ac = ac;
        al(g, "fill", "top");
        return g;
    }
    function row(parent, spacing) { return container(parent, "row", spacing, ["fill", "center"]); }
    function col(parent, spacing) { return container(parent, "column", spacing, ["fill", "top"]); }

    function sectionLabel(parent, label) {
        var s = mkStatic(parent, W, 14, function (g, w, h) {
            clear(g, w, h);
            txt(g, label, C.faint, 0, 0, F.tiny);
            var m = measure(g, label, F.tiny);
            poly(g, [[m[0] + 8, h / 2], [w, h / 2]], C.border, 1);
        });
        al(s, "fill", "top");
        return s;
    }

    // ----- Header -----------------------------------------------------------
    var settingsOpen = false;
    // Header: title, Undo and Settings drawn as one control.
    var header = mkCtl(win, W, 26, function (g, w, h) {
        clear(g, w, h);
        fillRR(g, 0, h / 2 - 10, 20, 20, 6, C.accent);
        fillRR(g, 6, h / 2 - 4, 14, 14, 4, [C.violet[0], C.violet[1], C.violet[2], 0.9]);
        circle(g, 7, h / 2 - 3, 2.2, C.text);
        txt(g, NAME, C.text, 28, h / 2 - 8, F.title);
        var m = measure(g, NAME, F.title);
        var vx = 34 + m[0], vw = measure(g, "v" + VERSION, F.tiny)[0] + 10;
        fillRR(g, vx, h / 2 - 7, vw, 14, 7, C.card);
        txtC(g, "v" + VERSION, C.muted, vx + vw / 2, h / 2, F.tiny);
        faceAt(g, w - 26, 0, 26, 26, "tool", false);
        drawIcon(g, "undo", w - 13, 13, C.muted);
        faceAt(g, w - 58, 0, 26, 26, "tool", !!LAST);
        drawIcon(g, "loop", w - 45, 13, LAST ? C.text : C.faint);
        if (LAST) {
            var lbl = LAST.label, maxW = w - (vx + vw) - 74;
            if (measure(g, lbl, F.small)[0] > maxW) {
                while (lbl.length > 3 && measure(g, lbl + "..", F.small)[0] > maxW) { lbl = lbl.substr(0, lbl.length - 1); }
                lbl += "..";
            }
            if (maxW > 30) { txt(g, lbl, C.muted, w - 64 - measure(g, lbl, F.small)[0], h / 2 - 6, F.small); }
        }
    });
    var undoBtn = header, gearBtn = header;
    // The last tool used, so the header's Repeat button can run it again.
    var LAST = null;
    function remember(label, fn) { LAST = { label: label, fn: fn }; repaint(header); }
    header.__action = function (e) {
        if (!e) { return; }
        var w = header.size[0], x = e.clientX;
        if (x >= w - 26) { doUndo(); }
        else if (x >= w - 58 && x <= w - 32) {
            if (LAST) { LAST.fn(); } else { status("Nothing to repeat yet: use any tool first", "info"); }
        }
    };

    // ----- Settings (collapsible) -------------------------------------------
    // ----- Scrollable body ------------------------------------------------------
    // ScriptUI has no scrolling group, so the sections live in a "content" group
    // inside a "viewport"; scrolling moves content.location.y. All sizes and
    // positions are set by doLayout(), so the panel fills whatever space the
    // EffectCraft dock gives it.
    var body = win.add("group");
    body.orientation = "row";
    body.margins = 0;
    body.spacing = 0;
    paintBg(body);

    var viewport = body.add("group");
    viewport.orientation = "column";
    viewport.margins = 0;
    paintBg(viewport);

    var content = col(viewport, 6);
    content.__m = [0, 0, 0, 6];

    var SC = { off: 0, max: 0, contentH: 0, viewH: 0, drag: false, grab: 0, step: 40 };

    function thumbGeom(h) {
        if (SC.max <= 0 || SC.contentH <= 0) { return null; }
        var th = Math.max(28, h * SC.viewH / SC.contentH);
        var ty = (h - th) * (SC.off / SC.max);
        return { y: ty, h: th };
    }

    var scrollbar = mkCtl(body, 12, 100, function (g, w, h, hov) {
        clear(g, w, h);
        var t = thumbGeom(h);
        if (!t) { return; }
        fillRR(g, 4, 0, w - 8, h, (w - 8) / 2, C.card);
        fillRR(g, 3, t.y, w - 6, t.h, (w - 6) / 2, (SC.drag || hov) ? C.accent : C.borderHi);
    });

    function setScroll(off) {
        var n = Math.max(0, Math.min(SC.max, off));
        if (Math.round(n) === Math.round(SC.off)) { return; }
        SC.off = n;
        doLayout();
    }

    // ----- Animation ---------------------------------------------------------------
    // ScriptUI panels have no timers, so animations run as a short loop that
    // redraws (win.update) and sleeps between frames. Hosts without $.sleep
    // simply jump to the end state.
    var ANIM = false;
    function canAnimate() {
        if (EC_HOST) { return false; } // EffectCraft only redraws between script events
        try { return S.smooth && typeof $ !== "undefined" && typeof $.sleep === "function"; } catch (e) { return false; }
    }
    function easeOutCubic(k) { return 1 - Math.pow(1 - k, 3); }
    function animate(ms, stepFn, doneFn) {
        if (ANIM) { stepFn(1); if (doneFn) { doneFn(); } return; }
        ANIM = true;
        try {
            if (canAnimate()) {
                var frames = Math.max(2, Math.round(ms / 16));
                for (var i = 1; i < frames; i++) {
                    stepFn(easeOutCubic(i / frames));
                    try { win.update(); } catch (e) {}
                    try { $.sleep(12); } catch (e2) {}
                }
            }
            stepFn(1);
        } catch (err) {}
        ANIM = false;
        if (doneFn) { doneFn(); }
    }
    function scrollTo(target) {
        target = Math.max(0, Math.min(SC.max, target));
        var from = SC.off;
        if (Math.abs(target - from) < 1) { return; }
        if (!canAnimate()) { setScroll(target); return; }
        animate(160, function (k) { SC.off = from + (target - from) * k; doLayout(); });
    }
    // Slides a box open (from fromH, default 0) or closed. onDone runs at the end.
    function slideBox(box, open, fromH, onDone) {
        setShown(box, true);
        box.__animH = undefined;
        var full = natSize(box)[1];
        var a = open ? (fromH === undefined ? 0 : fromH) : (fromH === undefined ? full : fromH);
        var b = open ? full : 0;
        animate(Math.min(260, 120 + Math.abs(b - a) * 0.4), function (k) {
            box.__animH = a + (b - a) * k;
            doLayout();
        }, function () {
            box.__animH = undefined;
            if (!open) { setShown(box, false); }
            doLayout();
            if (onDone) { onDone(); }
        });
    }
    function setShown(el, v) { try { el.__clipped = false; el.visible = v; } catch (e) {} }

    // ----- Layout engine -------------------------------------------------------------
    function isHidden(el) { try { return el.visible === false && !el.__clipped; } catch (e) { return false; } }
    // EffectCraft doesn't clip children to their parent, so controls that are not
    // fully inside the scroll viewport are hidden while scrolling.
    var CLIP = null;
    function setClip(el, clipped) {
        try {
            if (clipped && !el.__clipped) { el.__clipped = true; el.visible = false; }
            else if (!clipped && el.__clipped) { el.__clipped = false; el.visible = true; }
        } catch (e) {}
    }
    function alignOf(el, parent) {
        if (el.__al) { return el.__al; }
        if (parent && parent.__ac) { return parent.__ac; }
        return ["fill", "top"];
    }
    function kids(el) {
        var out = [];
        try { for (var i = 0; i < el.children.length; i++) { if (!isHidden(el.children[i])) { out.push(el.children[i]); } } } catch (e) {}
        return out;
    }
    // Natural (content) size of an element.
    function natSize(el) {
        if (isHidden(el)) { return [0, 0]; }
        if (!el.__box) {
            if (el.__ps) { return [el.__ps[0], el.__ps[1]]; }
            try { return [el.preferredSize[0], el.preferredSize[1]]; } catch (e) { return [0, 0]; }
        }
        var ch = kids(el), m = el.__m, w = 0, h = 0, i, ns;
        for (i = 0; i < ch.length; i++) {
            ns = natSize(ch[i]);
            if (el.__dir === "row") { w += ns[0]; h = Math.max(h, ns[1]); }
            else { h += ns[1]; w = Math.max(w, ns[0]); }
        }
        var gaps = Math.max(0, ch.length - 1) * el.__sp;
        if (el.__dir === "row") { w += gaps; } else { h += gaps; }
        if (el.__animH !== undefined) { return [w + m[0] + m[2], el.__animH]; }
        return [w + m[0] + m[2], h + m[1] + m[3]];
    }
    function place(el, x, y, w, h, absY) {
        if (absY === undefined) { absY = y; }
        if (!el.__box) {
            // Leaves: trim to the visible band (the host doesn't clip children).
            var cut = 0, vh = h;
            if (CLIP) {
                var top = Math.max(absY, CLIP.top), bot = Math.min(absY + h, CLIP.bottom);
                if (bot - top < 1) { setClip(el, true); return; }
                cut = top - absY;
                vh = bot - top;
            }
            setClip(el, false);
            var changed = (el.__cut || 0) !== Math.round(cut) || el.__fullH !== Math.round(h);
            el.__cut = Math.round(cut);
            el.__fullH = Math.round(h);
            try { el.location = [Math.round(x), Math.round(y + cut)]; } catch (e) {}
            try { el.size = [Math.max(0, Math.round(w)), Math.max(1, Math.round(vh))]; } catch (e2) {}
            if (changed) { repaint(el); }
            return;
        }
        try { el.location = [Math.round(x), Math.round(y)]; } catch (e3) {}
        try { el.size = [Math.max(0, Math.round(w)), Math.max(0, Math.round(h))]; } catch (e4) {}
        if (el.__animH !== undefined) {
            // A box that is sliding open/closed clips its children to its current height.
            var saved = CLIP, base = CLIP || { top: -1e9, bottom: 1e9 };
            CLIP = { top: Math.max(base.top, absY), bottom: Math.min(base.bottom, absY + h) };
            layoutBox(el, w, h, absY);
            CLIP = saved;
        } else {
            layoutBox(el, w, h, absY);
        }
    }
    // Hidden controls are parked at 0x0 in the corner. Otherwise EffectCraft lays
    // them out itself at default sizes and counts them in the scrollable width.
    function park(el) {
        try { el.location = [0, 0]; el.size = [0, 0]; } catch (e) {}
        try { for (var i = 0; i < el.children.length; i++) { park(el.children[i]); } } catch (e2) {}
    }
    function parkHiddenKids(el) {
        try {
            for (var i = 0; i < el.children.length; i++) {
                var c = el.children[i];
                if (c.visible === false && !c.__clipped) { park(c); }
            }
        } catch (e) {}
    }
    function layoutBox(el, w, h, absY) {
        parkHiddenKids(el);
        var ch = kids(el), m = el.__m, sp = el.__sp, i, ns, a;
        absY = absY || 0;
        var iw = w - m[0] - m[2], ih = h - m[1] - m[3];
        if (el.__dir === "row") {
            var fixedW = 0, fills = 0;
            for (i = 0; i < ch.length; i++) {
                if (alignOf(ch[i], el)[0] === "fill") { fills++; } else { fixedW += natSize(ch[i])[0]; }
            }
            var rem = iw - fixedW - Math.max(0, ch.length - 1) * sp;
            var fillW = fills ? Math.max(8, rem / fills) : 0;
            var x = m[0];
            for (i = 0; i < ch.length; i++) {
                a = alignOf(ch[i], el);
                ns = natSize(ch[i]);
                var cw = (a[0] === "fill") ? fillW : ns[0];
                var chh = (a[1] === "fill") ? ih : Math.min(ns[1], ih);
                var cy = m[1] + ((a[1] === "top") ? 0 : (a[1] === "bottom") ? ih - chh : (a[1] === "fill") ? 0 : (ih - chh) / 2);
                place(ch[i], x, cy, cw, chh, absY + cy);
                x += cw + sp;
            }
        } else {
            var y = m[1] - (el.__scroll || 0);
            for (i = 0; i < ch.length; i++) {
                a = alignOf(ch[i], el);
                ns = natSize(ch[i]);
                var cw2 = (a[0] === "fill") ? iw : Math.min(ns[0], iw);
                var cx = m[0] + ((a[0] === "left") ? 0 : (a[0] === "right") ? iw - cw2 : (a[0] === "fill") ? 0 : (iw - cw2) / 2);
                place(ch[i], cx, y, cw2, ns[1], absY + y);
                y += ns[1] + sp;
            }
        }
    }

    var NATIVE_GUTTER = 0; // EffectCraft keeps the panel at the dock's width anyway
    var MARGIN = 10, GAP = 8, HEADER_H = 26, STATUS_H = 24, SCROLL_W = 14;
    var laying = false;

    // Size of the dock as EffectCraft last reported it (the panel itself may be taller
    // than this so the dock's own scroll area can scroll it with the mouse wheel).
    var DOCK = null;
    function readDock() {
        try { if (win.size[0] > 0 && win.size[1] > 0) { DOCK = [win.size[0], win.size[1]]; } } catch (e) {}
    }
    function nativeMode() { return S.nativeScroll && !isWindowMode; }
    function winSize() {
        var s = null;
        if (nativeMode() && DOCK) { return [DOCK[0], DOCK[1]]; }
        try { s = [win.size[0], win.size[1]]; } catch (e) {}
        if (!s || !(s[0] > 0) || !(s[1] > 0)) { s = [W + 2 * MARGIN + SCROLL_W, 560]; }
        return s;
    }

    function doLayout() {
        if (laying) { return; }
        laying = true;
        try {
            var ws = winSize(), ww = ws[0], wh = ws[1];
            var rightM = MARGIN;
            if (nativeMode()) {
                // EffectCraft pads the panel and draws its scrollbar inside the dock, so
                // the panel reports itself narrower than the dock: no sideways scrolling.
                ww -= NATIVE_GUTTER;
            }
            var innerW = Math.max(120, ww - MARGIN - rightM);
            var y = MARGIN;
            place(header, MARGIN, y, innerW, HEADER_H);
            y += HEADER_H + GAP;
            if (nativeMode()) {
                // EffectCraft wraps script panels in its own scroll area, which
                // responds to the mouse wheel. Lay everything out at full height
                // and let the host scroll it.
                var fullH = natSize(content)[1];
                SC.max = 0; SC.off = 0; content.__scroll = 0;
                try { body.location = [MARGIN, y]; body.size = [innerW, fullH]; } catch (eN1) {}
                try { viewport.location = [0, 0]; viewport.size = [innerW, fullH]; } catch (eN2) {}
                try { scrollbar.visible = false; } catch (eN3) {}
                park(scrollbar);
                CLIP = null;
                place(content, 0, 0, innerW, fullH, 0);
                y += fullH + GAP;
                place(UI.status, MARGIN, y, innerW, STATUS_H);
                // Report the full height, so the dock scrolls (mouse wheel / trackpad).
                var total = Math.round(y + STATUS_H + MARGIN);
                try {
                    var curW = Math.round(win.size[0]), want = Math.max(Math.round(wh), total);
                    if (Math.round(win.size[1]) !== want) { win.size = [curW, want]; }
                } catch (eN4) {}
                laying = false;
                return;
            }
            place(UI.status, MARGIN, wh - MARGIN - STATUS_H, innerW, STATUS_H);
            var bodyH = Math.max(40, wh - MARGIN - STATUS_H - GAP - y);
            try { body.location = [MARGIN, y]; body.size = [innerW, bodyH]; } catch (e2) {}

            SC.contentH = natSize(content)[1];
            SC.viewH = bodyH;
            SC.max = Math.max(0, SC.contentH - SC.viewH);
            var needBar = SC.max > 0;
            var vw = needBar ? innerW - SCROLL_W : innerW;
            try { viewport.location = [0, 0]; viewport.size = [vw, bodyH]; } catch (e3) {}
            try {
                scrollbar.visible = needBar;
                scrollbar.location = [innerW - SCROLL_W + 2, 0];
                scrollbar.size = [SCROLL_W - 2, bodyH];
            } catch (e4) {}
            SC.off = Math.max(0, Math.min(SC.max, SC.off));
            content.__scroll = Math.round(SC.off);
            CLIP = { top: 0, bottom: bodyH };
            place(content, 0, 0, vw, bodyH, 0);
            CLIP = null;
            repaint(scrollbar);
        } catch (err) {
            CLIP = null;
            status("Layout error: " + (err.message || err), "err");
        }
        laying = false;
    }
    function relayout() { doLayout(); }
    function refreshScroll() { doLayout(); }

    attachDrag(scrollbar, function (e) {
        var t = thumbGeom(scrollbar.size[1]);
        if (!t) { return false; }
        if (e.clientY >= t.y && e.clientY <= t.y + t.h) {
            SC.drag = true;
            SC.grab = e.clientY - t.y;
            return true;
        }
        // click on the track: jump one page toward the click
        scrollTo(SC.off + (e.clientY < t.y ? -1 : 1) * SC.viewH * 0.9);
        return false;
    }, function (e) {
        var h = scrollbar.size[1], t = thumbGeom(h);
        if (!t || h - t.h <= 0) { return; }
        setScroll((e.clientY - SC.grab) / (h - t.h) * SC.max);
    }, function () { SC.drag = false; repaint(scrollbar); });

    // Mouse wheel, where the host delivers it.
    function onWheel(e) {
        var d = 0;
        try { d = e.deltaY || (e.detail ? e.detail : 0) || (e.wheelDelta ? -e.wheelDelta / 40 : 0); } catch (x) {}
        if (d && !ANIM) { scrollTo(SC.off + (d > 0 ? SC.step * 2 : -SC.step * 2)); }
    }
    var wheelTargets = [win, body, viewport, content, scrollbar];
    for (var wi = 0; wi < wheelTargets.length; wi++) {
        try { wheelTargets[wi].addEventListener("mousewheel", onWheel); } catch (e) {}
        try { wheelTargets[wi].addEventListener("wheel", onWheel); } catch (e2) {}
    }

    // ----- Collapsible sections ------------------------------------------------------
    function section(label, key) {
        var collapsed = loadSetting(key, "false") === "true";
        var head = mkCtl(content, W, 22, function (g, w, h, hov) {
            clear(g, w, h);
            var cy = h / 2, c = hov ? C.text : C.muted;
            fillRR(g, 0, cy - 6, 3, 12, 1.5, collapsed ? C.faint : C.accent);
            txt(g, label, collapsed ? C.muted : C.text, 10, cy - 6, F.tiny);
            var m = measure(g, label, F.tiny);
            poly(g, [[m[0] + 18, cy], [w - 22, cy]], C.border, 1);
            var cx = w - 8;
            if (collapsed) { poly(g, [[cx - 2, cy - 4], [cx + 2, cy], [cx - 2, cy + 4]], c, 1.5); }
            else { poly(g, [[cx - 4, cy - 2], [cx, cy + 2], [cx + 4, cy - 2]], c, 1.5); }
        }, "Click to collapse / expand");
        al(head, "fill", "top");
        var grp = col(content, 6);
        function apply() {
            grp.visible = !collapsed;
        }
        apply();
        head.__action = function () {
            if (ANIM) { return; }
            collapsed = !collapsed;
            saveSetting(key, collapsed);
            repaint(head);
            slideBox(grp, !collapsed);
        };
        return grp;
    }

    // ----- Easing -----------------------------------------------------------
    // ---- Quick bar: your favorites, then recent items, one click away ----
    var quickItems = [];
    function quickList() {
        var out = itemsFromNames(FAVS), i, names = [];
        for (i = 0; i < out.length; i++) { names.push(out[i].name); }
        var rec = itemsFromNames(RECENT);
        for (i = 0; i < rec.length && out.length < 6; i++) { if (indexOfName(names, rec[i].name) < 0) { out.push(rec[i]); } }
        if (out.length > 6) { out.length = 6; }
        return out;
    }
    quickItems = quickList();
    UI.quick = mkGrid(content, {
        cols: 3, rowH: 26, gap: 5,
        count: function () { return quickItems.length; },
        drawCell: function (g, x, y, w, h, i) {
            var it = quickItems[i], fav = isFav(it);
            fillRR(g, x, y, w, h, h / 2, fav ? C.violetDim : C.card);
            var label = it.name, maxW = w - 16;
            if (measure(g, label, F.small)[0] > maxW) {
                while (label.length > 3 && measure(g, label + "..", F.small)[0] > maxW) { label = label.substr(0, label.length - 1); }
                label += "..";
            }
            txtC(g, label, C.text, x + w / 2, y + h / 2, F.small);
        },
        onPick: function (i) { runLibItem(quickItems[i]); }
    });
    function refreshQuick() {
        if (!UI.quick) { return; }
        quickItems = quickList();
        UI.quick.__refit();
        var show = quickItems.length > 0;
        if (show !== (UI.quick.visible !== false)) { setShown(UI.quick, show); }
        repaint(UI.quick);
        relayout();
    }
    if (!quickItems.length) { UI.quick.visible = false; }

    var secEase = section("EASING", "colEase");

    function curveGeom(w, h) {
        var pad = 14;
        var ymin = -0.12, ymax = 1.22;
        if (S.mode === "overshoot") { ymax = Math.max(1.3, OVERSHOOT_K * S.easeOut / 100 + 0.12); ymin = -0.1; }
        return { x0: pad, y0: pad + 4, w: w - pad * 2, h: h - pad * 2 - 4, ymin: ymin, ymax: ymax };
    }
    function curvePts() {
        if (S.mode === "linear") { return [0, 0, 1, 1]; }
        var p1y = (S.mode === "overshoot") ? OVERSHOOT_K * S.easeOut / 100 : 0;
        return [Math.max(0.001, S.easeOut / 100), p1y, 1 - Math.max(0.001, S.easeIn / 100), 1];
    }

    var curve = mkCtl(secEase, W, 128, function (g, w, h, hov) {
        clear(g, w, h);
        fillRR(g, 0, 0, w, h, 10, C.card);
        strokeRR(g, 0, 0, w, h, 10, hov ? C.borderHi : C.border, 1);
        var G = curveGeom(w, h);
        function X(v) { return G.x0 + v * G.w; }
        function Y(v) { return G.y0 + G.h - (v - G.ymin) / (G.ymax - G.ymin) * G.h; }
        var i;
        for (i = 0; i <= 4; i++) {
            poly(g, [[X(i / 4), Y(0)], [X(i / 4), Y(1)]], C.grid, 1);
            poly(g, [[X(0), Y(i / 4)], [X(1), Y(i / 4)]], C.grid, 1);
        }
        poly(g, [[X(0), Y(0)], [X(1), Y(1)]], C.border, 1);
        var cp = curvePts();
        if (S.mode !== "linear") {
            poly(g, [[X(0), Y(0)], [X(cp[0]), Y(cp[1])]], C.violet, 1);
            poly(g, [[X(1), Y(1)], [X(cp[2]), Y(cp[3])]], C.violet, 1);
        }
        var pts = [];
        for (i = 0; i <= 24; i++) { var b = bez(cp[0], cp[1], cp[2], cp[3], i / 24); pts.push([X(b[0]), Y(b[1])]); }
        var area = pts.slice(0);
        area.push([X(1), Y(0)]);
        g.newPath();
        g.moveTo(q(area[0][0]), q(area[0][1] + DY));
        for (i = 1; i < area.length; i++) { g.lineTo(q(area[i][0]), q(area[i][1] + DY)); }
        g.closePath();
        g.fillPath(brush(g, [C.accent[0], C.accent[1], C.accent[2], 0.10]));
        poly(g, pts, C.accent, 2.5);
        circle(g, X(0), Y(0), 3, C.muted);
        circle(g, X(1), Y(1), 3, C.muted);
        if (S.mode !== "linear") {
            circle(g, X(cp[0]), Y(cp[1]), S.drag === "out" ? 6 : 5, C.text);
            circle(g, X(cp[0]), Y(cp[1]), 2.5, C.accent);
            circle(g, X(cp[2]), Y(cp[3]), S.drag === "in" ? 6 : 5, C.text);
            circle(g, X(cp[2]), Y(cp[3]), 2.5, C.violet);
        }
        var modeLabel = (S.mode === "linear") ? "LINEAR" : (S.mode === "overshoot" ? "OVERSHOOT" : "BEZIER");
        txt(g, modeLabel, C.faint, 10, 6, F.tiny);
        if (S.mode !== "linear") {
            var r = "OUT " + Math.round(S.easeOut) + "  IN " + Math.round(S.easeIn);
            var m = measure(g, r, F.tiny);
            txt(g, r, C.faint, w - 10 - m[0], h - 6 - m[1], F.tiny);
        }
    }, "Drag the handles to shape the curve");
    al(curve, "fill", "top");

    function setFromCurve(x) {
        var G = curveGeom(curve.size[0], curve.size[1]);
        var xn = Math.max(0, Math.min(1, (x - G.x0) / G.w));
        if (S.drag === "out") { S.easeOut = Math.round(xn * 100); }
        else if (S.drag === "in") { S.easeIn = Math.round((1 - xn) * 100); }
        S.preset = null;
        repaintEase();
    }
    attachDrag(curve, function (e) {
        var G = curveGeom(curve.size[0], curve.size[1]);
        if (S.mode === "linear") { S.mode = "bezier"; }
        var cp = curvePts();
        var ox = G.x0 + cp[0] * G.w, ix = G.x0 + cp[2] * G.w;
        S.drag = (Math.abs(e.clientX - ox) <= Math.abs(e.clientX - ix)) ? "out" : "in";
        setFromCurve(e.clientX);
        return true;
    }, function (e) { setFromCurve(e.clientX); },
    function () { S.drag = null; repaint(curve); commitEase(); });

    // Both ease sliders drawn as one control; a drag picks the slider under the pointer.
    var SL = [{ label: "Ease Out  (leaving key)", key: "easeOut", color: C.accent },
              { label: "Ease In  (arriving key)", key: "easeIn", color: C.violet }];
    var SLH = 36, slDrag = -1;
    function drawSlider(g, y0, w, it, active) {
        var v = S[it.key];
        txt(g, it.label, C.muted, 1, y0 + 1, F.label);
        var vs = Math.round(v) + "%";
        var m = measure(g, vs, F.bold), pw = m[0] + 14;
        fillRR(g, w - pw, y0, pw, 16, 8, C.card);
        txtC(g, vs, C.text, w - pw / 2, y0 + 8, F.bold);
        var tx = 7, tw = w - 14, ty = y0 + 26;
        fillRR(g, tx, ty - 2, tw, 4, 2, C.border);
        var kx = tx + tw * v / 100;
        if (kx - tx > 1) { fillRR(g, tx, ty - 2, kx - tx, 4, 2, it.color); }
        circle(g, kx, ty, active ? 7 : 6, C.text);
        circle(g, kx, ty, 3, it.color);
    }
    UI.sOut = UI.sIn = mkCtl(secEase, W, SLH * 2, function (g, w, h) {
        clear(g, w, h);
        drawSlider(g, 0, w, SL[0], slDrag === 0);
        drawSlider(g, SLH, w, SL[1], slDrag === 1);
    });
    al(UI.sOut, "fill", "top");
    function setSliderFromX(x) {
        var w = UI.sOut.size[0], it = SL[slDrag];
        S[it.key] = Math.max(0, Math.min(100, Math.round((x - 7) / (w - 14) * 100)));
        if (S.mode === "linear") { S.mode = "bezier"; }
        S.preset = null;
        repaintEase();
    }
    attachDrag(UI.sOut, function (e) {
        slDrag = (e.clientY + (UI.sOut.__cut || 0)) < SLH ? 0 : 1;
        setSliderFromX(e.clientX);
        return true;
    }, function (e) { setSliderFromX(e.clientX); },
    function () { slDrag = -1; commitEase(); });

    var PRESETS = [
        { id: "linear",    short: "Lin",  name: "Linear",                                   mode: "linear",    out: 0,   inn: 0 },
        { id: "ease",      short: "Ease", name: "Ease - balanced in and out",              mode: "bezier",    out: 33,  inn: 33 },
        { id: "easeIn",    short: "In",   name: "Ease In - slow start, fast finish",       mode: "bezier",    out: 70,  inn: 0 },
        { id: "easeOut",   short: "Out",  name: "Ease Out - fast start, slow finish",      mode: "bezier",    out: 0,   inn: 70 },
        { id: "expo",      short: "Expo", name: "Expo - very strong in and out",           mode: "bezier",    out: 88,  inn: 88 },
        { id: "overshoot", short: "Over", name: "Overshoot - shoots past the target and settles (1D / separated values)", mode: "overshoot", out: 60, inn: 40 }
    ];

    // ---- Merged canvases --------------------------------------------------------
    // EffectCraft refreshes every control after each event, so grids of buttons are
    // drawn as ONE control each and clicks are hit-tested by position.
    function mkGrid(parent, o) {
        // o: cols, rowH, gap, count(), drawCell(g, x, y, w, h, i), onPick(i)
        function rowsFor(n) { return Math.max(1, Math.ceil(n / o.cols)); }
        function hFor(n) { if (n <= 0) { return 1; } var r = rowsFor(n); return r * o.rowH + (r - 1) * o.gap; }
        var b = mkCtl(parent, W, hFor(o.count()), function (g, w, h) {
            clear(g, w, h);
            var n = o.count(), cw = (w - (o.cols - 1) * o.gap) / o.cols;
            for (var i = 0; i < n; i++) {
                var r = Math.floor(i / o.cols), c = i % o.cols;
                o.drawCell(g, c * (cw + o.gap), r * (o.rowH + o.gap), cw, o.rowH, i);
            }
        });
        al(b, "fill", "top");
        b.__action = function (e) {
            if (!e) { return; }
            var w = b.size[0], cw = (w - (o.cols - 1) * o.gap) / o.cols;
            var x = e.clientX, y = e.clientY + (b.__cut || 0);
            var c = Math.floor(x / (cw + o.gap)), r = Math.floor(y / (o.rowH + o.gap));
            if (c < 0 || c >= o.cols || r < 0) { return; }
            if (x - c * (cw + o.gap) > cw || y - r * (o.rowH + o.gap) > o.rowH) { return; } // in a gap
            var i = r * o.cols + c;
            if (i < o.count()) { o.onPick(i, x - c * (cw + o.gap), cw); }
        };
        b.__refit = function () { b.__ps[1] = hFor(o.count()); try { b.preferredSize = [W, b.__ps[1]]; } catch (e) {} };
        return b;
    }
    // Card face drawn at an offset (for cells inside a merged canvas).
    function faceAt(g, x, y, w, h, kind, active) {
        var R = 8;
        if (kind === "primary") {
            fillRR(g, x, y, w, h, R, C.accent);
            fillRR(g, x + 1, y + 1, w - 2, h / 2, R - 1, [1, 1, 1, 0.12]);
            return;
        }
        fillRR(g, x, y, w, h, R, active ? C.accentDim : C.card);
        if (active) { strokeRR(g, x, y, w, h, R, C.accent, 1); }
    }

    // ---- Presets (one canvas) ----
    function presetCurve(P) {
        if (P.mode === "linear") { return [0, 0, 1, 1]; }
        if (P.mode === "overshoot") { return [P.out / 100, OVERSHOOT_K * P.out / 100, 1 - P.inn / 100, 1]; }
        return [Math.max(0.001, P.out / 100), 0, 1 - Math.max(0.001, P.inn / 100), 1];
    }
    // Custom presets: saved curves, stored as "out,in,mode" entries.
    var CUSTOM_MAX = 6;
    function loadCustom() {
        var out = [], parts = loadList("customEases");
        for (var i = 0; i < parts.length && out.length < CUSTOM_MAX; i++) {
            var f = parts[i].split(",");
            var mode = (f[2] === "linear" || f[2] === "overshoot") ? f[2] : "bezier";
            out.push({ id: "custom" + out.length, short: "My " + (out.length + 1), name: "Your preset", mode: mode, out: num(f[0], 33), inn: num(f[1], 33) });
        }
        return out;
    }
    var CUSTOM = loadCustom();
    function saveCustom() {
        var parts = [];
        for (var i = 0; i < CUSTOM.length; i++) { parts.push(Math.round(CUSTOM[i].out) + "," + Math.round(CUSTOM[i].inn) + "," + CUSTOM[i].mode); }
        saveSetting("customEases", parts.join("|"));
        CUSTOM = loadCustom();
    }
    function presetAt(i) {
        if (i < PRESETS.length) { return PRESETS[i]; }
        if (i < PRESETS.length + CUSTOM.length) { return CUSTOM[i - PRESETS.length]; }
        return null; // the "+ Save" cell
    }
    UI.presets = mkGrid(secEase, {
        cols: 6, rowH: 46, gap: 5,
        count: function () { return PRESETS.length + CUSTOM.length + (CUSTOM.length < CUSTOM_MAX ? 1 : 0); },
        drawCell: function (g, x, y, w, h, i) {
            var P = presetAt(i);
            if (!P) {
                fillRR(g, x, y, w, h, 8, C.cardDown);
                strokeRR(g, x, y, w, h, 8, C.border, 1);
                poly(g, [[x + w / 2 - 6, y + 16], [x + w / 2 + 6, y + 16]], C.muted, 1.75);
                poly(g, [[x + w / 2, y + 10], [x + w / 2, y + 22]], C.muted, 1.75);
                txtC(g, "Save", C.muted, x + w / 2, y + h - 10, F.small);
                return;
            }
            var active = (S.preset === P.id);
            faceAt(g, x, y, w, h, "tool", active);
            var cp = presetCurve(P);
            var ymax = (P.mode === "overshoot") ? 1.3 : 1;
            var bx = x + 8, by = y + 7, bw = w - 16, bh = 18, pts = [];
            for (var k = 0; k <= 10; k++) {
                var q = bez(cp[0], cp[1], cp[2], cp[3], k / 10);
                pts.push([bx + q[0] * bw, by + bh - q[1] / ymax * bh]);
            }
            poly(g, pts, active ? C.accentHi : C.muted, 1.75);
            txtC(g, P.short, active ? C.text : C.muted, x + w / 2, y + h - 10, F.small);
        },
        onPick: function (i) {
            var P = presetAt(i);
            if (!P) {
                CUSTOM.push({ id: "", short: "", name: "", mode: S.mode, out: S.easeOut, inn: S.easeIn });
                saveCustom();
                S.preset = "custom" + (CUSTOM.length - 1);
                UI.presets.__refit(); repaint(UI.presets); relayout();
                status("Saved your curve as My " + CUSTOM.length + " (Shift+Click a saved preset to delete it)", "ok");
                return;
            }
            if (i >= PRESETS.length && shiftDown()) {
                CUSTOM.splice(i - PRESETS.length, 1);
                saveCustom();
                S.preset = null;
                UI.presets.__refit(); repaint(UI.presets); relayout();
                status("Deleted that preset", "ok");
                return;
            }
            S.mode = P.mode; S.easeOut = P.out; S.easeIn = P.inn; S.preset = P.id;
            saveEaseState();
            repaintEase();
            applyEasing(false);
        }
    });

    // Apply Easing + Read as one control.
    var easeBar = mkCtl(secEase, W, 30, function (g, w, h) {
        clear(g, w, h);
        faceAt(g, 0, 0, w - 70, h, "primary");
        txtC(g, "Apply Easing", C.text, (w - 70) / 2, h / 2, F.bold);
        faceAt(g, w - 64, 0, 64, h, "tool");
        txtC(g, "Read", C.muted, w - 32, h / 2, F.label);
    });
    al(easeBar, "fill", "top");
    easeBar.__action = function (e) {
        if (!e) { return; }
        if (e.clientX >= easeBar.size[0] - 64) { readEasing(); } else if (e.clientX <= easeBar.size[0] - 70) { applyEasing(false); }
    };

    function repaintEase() { repaint(curve); repaint(UI.sOut); repaint(UI.presets); }
    function commitEase() {
        saveEaseState();
        if (S.autoApply) { applyEasing(true); }
    }

    // ---- Anchor grid + help text (one canvas) ----
    var secAnchor = section("ANCHOR POINT", "colAnchor");
    var AG = 96, AP = 14; // grid box size, node inset
    function shiftHeld() { return shiftDown(); }
    UI.anchor = mkCtl(secAnchor, W, AG, function (g, w, h) {
        clear(g, w, h);
        fillRR(g, 0, 0, AG, AG, 10, C.card);
        strokeRR(g, 0, 0, AG, AG, 10, C.border, 1);
        var step = (AG - 2 * AP) / 2, i;
        for (i = 0; i < 3; i++) {
            poly(g, [[AP, AP + i * step], [AG - AP, AP + i * step]], C.border, 1);
            poly(g, [[AP + i * step, AP], [AP + i * step, AG - AP]], C.border, 1);
        }
        for (i = 0; i < 9; i++) {
            var cx = AP + (i % 3) * step, cy = AP + Math.floor(i / 3) * step;
            if (S.lastAnchor === i) {
                circle(g, cx, cy, 8, [C.accent[0], C.accent[1], C.accent[2], 0.25]);
                circle(g, cx, cy, 5, C.accent);
            } else if (i === 4) {
                circle(g, cx, cy, 4.5, C.violet);
            } else {
                circle(g, cx, cy, 4, C.borderHi);
            }
        }
        var tx = AG + 14, y0 = h / 2 - 30;
        txt(g, "Move anchor", C.text, tx, y0, F.bold);
        txt(g, "Click  -  keep on screen", C.muted, tx, y0 + 18, F.small);
        txt(g, "Shift+Click  -  anchor only", C.muted, tx, y0 + 32, F.small);
        txt(g, "Uses bounds at current time", C.faint, tx, y0 + 48, F.small);
    });
    al(UI.anchor, "fill", "top");
    UI.anchor.__action = function (e) {
        if (!e) { return; }
        var x = e.clientX, y = e.clientY + (UI.anchor.__cut || 0);
        if (x > AG || y > AG) { return; }
        var step = (AG - 2 * AP) / 2;
        var c = Math.round((x - AP) / step), r = Math.round((y - AP) / step);
        c = Math.max(0, Math.min(2, c)); r = Math.max(0, Math.min(2, r));
        doAnchor(r * 3 + c, !shiftHeld());
        repaint(UI.anchor);
    };

    // ---- Tools (one canvas) ----
    var secTools = section("TOOLS", "colTools");
    var TOOLS = [
        { icon: "null", label: "Null", fn: doNull },
        { icon: "clone", label: "Clone", fn: doClone },
        { icon: "focus", label: "Focus", fn: doFocus, active: function () { return !!S.focus; } },
        { icon: "center", label: "Center", fn: doCenter },
        { icon: "stagger", label: "Stagger", fn: doStagger },
        { icon: "reverse", label: "Reverse", fn: doReverse },
        { icon: "spread", label: "Spread", fn: doSpread },
        { icon: "trim", label: "Trim", fn: doTrim },
        { icon: "precomp", label: "Precomp", fn: doPrecomp },
        { icon: "unparent", label: "Unparent", fn: doUnparent }
    ];
    UI.focusBtn = mkGrid(secTools, {
        cols: 4, rowH: 48, gap: 5,
        count: function () { return TOOLS.length; },
        drawCell: function (g, x, y, w, h, i) {
            var t = TOOLS[i], active = t.active ? t.active() : false;
            faceAt(g, x, y, w, h, "tool", active);
            drawIcon(g, t.icon, x + w / 2, y + 17, active ? C.text : C.muted);
            txtC(g, t.label, active ? C.text : C.muted, x + w / 2, y + h - 11, F.small);
        },
        onPick: function (i) { var t = TOOLS[i]; remember(t.label, t.fn); t.fn(); }
    });

    // ---- Stagger options (one canvas): label  [-]  2f  [+]  order ----
    function stGeom(w) {
        return { minus: [56, 26], val: [86, 40], plus: [130, 26], order: [162, Math.max(40, w - 162)] };
    }
    UI.orderBtn = UI.stVal = mkCtl(secTools, W, 28, function (g, w, h) {
        clear(g, w, h);
        var G = stGeom(w);
        txt(g, "Stagger", C.muted, 0, h / 2 - 7, F.label);
        faceAt(g, G.minus[0], 0, G.minus[1], h, "tool");
        poly(g, [[G.minus[0] + 9, h / 2], [G.minus[0] + 17, h / 2]], C.text, 1.5);
        fillRR(g, G.val[0], 0, G.val[1], h, 7, C.cardDown);
        txtC(g, S.staggerFrames + "f", C.text, G.val[0] + G.val[1] / 2, h / 2, F.bold);
        faceAt(g, G.plus[0], 0, G.plus[1], h, "tool");
        poly(g, [[G.plus[0] + 9, h / 2], [G.plus[0] + 17, h / 2]], C.text, 1.5);
        poly(g, [[G.plus[0] + 13, h / 2 - 4], [G.plus[0] + 13, h / 2 + 4]], C.text, 1.5);
        faceAt(g, G.order[0], 0, G.order[1], h, "tool");
        txtC(g, S.staggerDesc ? "Bottom up" : "Top down", C.muted, G.order[0] + G.order[1] / 2, h / 2, F.small);
    });
    al(UI.stVal, "fill", "top");
    UI.stVal.__action = function (e) {
        if (!e) { return; }
        var G = stGeom(UI.stVal.size[0]), x = e.clientX;
        function inside(seg) { return x >= seg[0] && x <= seg[0] + seg[1]; }
        var step = shiftDown() ? 5 : 1;
        if (inside(G.minus) || inside(G.plus)) {
            S.staggerFrames = Math.max(0, Math.min(999, S.staggerFrames + (inside(G.plus) ? step : -step)));
            saveSetting("staggerFrames", S.staggerFrames);
        } else if (inside(G.order)) {
            S.staggerDesc = !S.staggerDesc;
            saveSetting("staggerDesc", S.staggerDesc);
        }
        repaint(UI.stVal);
    };

    // ---- Expressions ----
    // ---- Color & Poses ----
    var secColor = section("COLOR & POSES", "colColor");
    S.color = rgbOf(String(loadSetting("color", "#3B82F6")));
    var SPEC_ROWS = SHADES.length + 1, CELL_H = 15;
    // The spectrum is one control of plain squares (cheap to redraw in EffectCraft).
    UI.spectrum = mkCtl(secColor, W, SPEC_ROWS * CELL_H + (SPEC_ROWS - 1) * 2, function (g, w) {
        clear(g, w, 0);
        var cw = (w - 11 * 2) / 12;
        for (var r = 0; r < SPEC_ROWS; r++) {
            for (var c = 0; c < 12; c++) {
                g.newPath();
                g.rectPath(q(c * (cw + 2)), q(r * (CELL_H + 2) + DY), q(cw), CELL_H);
                g.fillPath(brush(g, spectrumColor(c, r)));
            }
        }
    });
    al(UI.spectrum, "fill", "top");
    UI.spectrum.__action = function (e) {
        if (!e) { return; }
        var w = UI.spectrum.size[0], cw = (w - 22) / 12;
        var c = Math.floor(e.clientX / (cw + 2)), r = Math.floor((e.clientY + (UI.spectrum.__cut || 0)) / (CELL_H + 2));
        if (c < 0 || c > 11 || r < 0 || r >= SPEC_ROWS) { return; }
        var rgb = spectrumColor(c, r);
        remember("Color " + rgbHex(rgb), function () { doColor(rgb); });
        doColor(rgb);
    };
    // Current colour chip, hex field (type a colour, press Enter) and Random.
    var colorRow = row(secColor, 6);
    UI.colorBar = mkStatic(colorRow, 30, 28, function (g, w, h) {
        clear(g, w, h);
        fillRR(g, 0, 0, w, h, 7, S.color);
        strokeRR(g, 0, 0, w, h, 7, C.border, 1);
    });
    al(UI.colorBar, "left", "center");
    UI.hexIn = colorRow.add("edittext", undefined, rgbHex(S.color));
    UI.hexIn.preferredSize = [90, 26];
    UI.hexIn.__ps = [90, 26];
    al(UI.hexIn, "fill", "center");
    UI.hexIn.onChange = function () {
        var v = String(UI.hexIn.text || "").replace(/^\s+|\s+$/g, "");
        if (!/^#?[0-9a-fA-F]{6}$/.test(v)) { status("Type a colour as #RRGGBB, for example #FF8800", "warn"); return; }
        var rgb = rgbOf(v.charAt(0) === "#" ? v : "#" + v);
        remember("Color " + rgbHex(rgb), function () { doColor(rgb); });
        doColor(rgb);
    };
    UI.randomBtn = mkCtl(colorRow, 76, 28, function (g, w, h) {
        clear(g, w, h);
        faceAt(g, 0, 0, w, h, "tool");
        txtC(g, "Random", C.text, w / 2, h / 2, F.small);
    });
    al(UI.randomBtn, "right", "center");
    UI.randomBtn.__action = function () { remember("Random Colors", doRandomColors); doRandomColors(); };
    UI.poses = mkGrid(secColor, {
        cols: 3, rowH: 40, gap: 6,
        count: function () { return 3; },
        drawCell: function (g, x, y, w, h, i) {
            var has = !!POSES[i];
            faceAt(g, x, y, w, h, "tool", has);
            txtC(g, "Pose " + "ABC".charAt(i), has ? C.text : C.muted, x + w / 2, y + 13, F.bold);
            txtC(g, has ? plural(POSES[i].length, "layer", "layers") : "click to save", has ? C.accentHi : C.faint, x + w / 2, y + 28, F.tiny);
        },
        onPick: function (i) { doPose(i); repaint(UI.poses); }
    });

    var secExcite = section("EXPRESSIONS", "colExcite");
    // Apply Excite + Remove as one control.
    var exBar = mkCtl(secExcite, W, 32, function (g, w, h) {
        clear(g, w, h);
        var bw = w - 76;
        faceAt(g, 0, 0, bw, h, "primary");
        var label = "Apply Excite", m = measure(g, label, F.bold), total = 20 + m[0];
        drawIcon(g, "excite", bw / 2 - total / 2 + 8, h / 2, C.text);
        txt(g, label, C.text, bw / 2 - total / 2 + 20, h / 2 - m[1] / 2, F.bold);
        faceAt(g, w - 70, 0, 70, h, "tool");
        txtC(g, "Remove", C.muted, w - 35, h / 2, F.label);
    });
    al(exBar, "fill", "top");
    exBar.__action = function (e) {
        if (!e) { return; }
        if (e.clientX >= exBar.size[0] - 70) { remember("Remove Excite", doRemoveExcite); doRemoveExcite(); }
        else if (e.clientX <= exBar.size[0] - 76) { remember("Excite", doExcite); doExcite(); }
    };
    var EXPRS = [{ icon: "loop", label: "Loop", fn: doLoop }, { icon: "wiggle", label: "Wiggle", fn: doWiggle }];
    mkGrid(secExcite, {
        cols: 2, rowH: 32, gap: 6,
        count: function () { return EXPRS.length; },
        drawCell: function (g, x, y, w, h, i) {
            faceAt(g, x, y, w, h, "tool");
            var m = measure(g, EXPRS[i].label, F.label), total = 22 + m[0];
            drawIcon(g, EXPRS[i].icon, x + w / 2 - total / 2 + 8, y + h / 2, C.muted);
            txt(g, EXPRS[i].label, C.text, x + w / 2 - total / 2 + 22, y + h / 2 - m[1] / 2, F.label);
        },
        onPick: function (i) { var t = EXPRS[i]; remember(t.label, t.fn); t.fn(); }
    });

    // ---- Library: tabs (one canvas) + list (one canvas) ----
    var secLib = section("LIBRARY  (" + LIB.length + ")", "colLib");
    S.libCat = loadSetting("libCat", "motion");
    var catOK = false;
    for (var ci = 0; ci < LIB_CATS.length; ci++) { if (LIB_CATS[ci].id === S.libCat) { catOK = true; } }
    if (!catOK) { S.libCat = "motion"; }
    // Search: filters all 146 items as you type.
    S.query = "";
    var searchRow = row(secLib, 6);
    var searchLabel = mkStatic(searchRow, 46, 24, function (g, w, h) {
        clear(g, w, h);
        ring(g, 8, h / 2 - 1, 5, C.muted, 1.5);
        poly(g, [[12, h / 2 + 3], [16, h / 2 + 7]], C.muted, 1.5);
        txt(g, "Find", C.muted, 20, h / 2 - 7, F.label);
    });
    al(searchLabel, "left", "center");
    UI.search = searchRow.add("edittext", undefined, "");
    UI.search.preferredSize = [W - 52, 24];
    UI.search.__ps = [W - 52, 24];
    al(UI.search, "fill", "center");
    UI.search.onChanging = UI.search.onChange = function () {
        S.query = String(UI.search.text || "");
        repaint(UI.chips);
        bindLibRows();
    };
    UI.chips = mkGrid(secLib, {
        cols: 4, rowH: 24, gap: 5,
        count: function () { return LIB_CATS.length; },
        drawCell: function (g, x, y, w, h, i) {
            var active = !S.query && (S.libCat === LIB_CATS[i].id);
            var smart = (LIB_CATS[i].id === "fav" || LIB_CATS[i].id === "recent");
            fillRR(g, x, y, w, h, h / 2, active ? C.accent : (smart ? C.violetDim : C.card));
            txtC(g, LIB_CATS[i].label, active ? C.text : (smart ? C.text : C.muted), x + w / 2, y + h / 2, F.small);
        },
        onPick: function (i) {
            S.libCat = LIB_CATS[i].id;
            saveSetting("libCat", S.libCat);
            if (S.query) { S.query = ""; try { UI.search.text = ""; } catch (e) {} }
            repaint(UI.chips);
            bindLibRows();
        }
    });
    var curItems = libItems(S.libCat);
    UI.libList = mkGrid(secLib, {
        cols: 1, rowH: 40, gap: 5,
        count: function () { return curItems.length; },
        drawCell: function (g, x, y, w, h, i) {
            var it = curItems[i], isExpr = it.kind === "expr";
            fillRR(g, x, y, w, h, 9, C.card);
            var tile = h - 14;
            fillRR(g, x + 7, y + 7, tile, tile, 7, isExpr ? C.violetDim : C.accentDim);
            txtC(g, it.name.charAt(0), isExpr ? C.violet : C.accentHi, x + 7 + tile / 2, y + 7 + tile / 2, F.bold);
            var tx = x + 16 + tile;
            txt(g, it.name, C.text, tx, y + 5, F.bold);
            var d = it.desc, maxW = w - (tx - x) - 64;
            if (measure(g, d, F.small)[0] > maxW) {
                while (d.length > 4 && measure(g, d + "...", F.small)[0] > maxW) { d = d.substr(0, d.length - 1); }
                d += "...";
            }
            txt(g, d, C.muted, tx, y + 21, F.small);
            var badge = isExpr ? "fx" : "run";
            txt(g, badge, isExpr ? C.violet : C.accentHi, x + w - measure(g, badge, F.tiny)[0] - 40, y + h / 2 - 6, F.tiny);
            drawStar(g, x + w - 17, y + h / 2, 7, isFav(it));
        },
        onPick: function (i, cx, cw) {
            var it = curItems[i];
            if (cx > cw - 34) { toggleFav(it); repaint(UI.libList); refreshQuick(); if (S.libCat === "fav" && !S.query) { bindLibRows(); } return; }
            runLibItem(it);
            if (S.libCat === "recent" && !S.query) { bindLibRows(); }
        }
    });
    var libHint = mkStatic(secLib, W, 30, function (g, w, h) {
        clear(g, w, h);
        if (!curItems.length) {
            var msg = S.query ? "No matches for \"" + S.query + "\"" :
                (S.libCat === "fav" ? "No favorites yet - click the star on any item" : "Nothing used yet");
            txt(g, msg, C.muted, 2, 0, F.small);
        }
        txt(g, "Star = favorite   fx: click again to remove   run: one-off", C.faint, 2, 15, F.small);
    });
    al(libHint, "fill", "top");

    function drawStar(g, cx, cy, r, filled) {
        var pts = [];
        for (var k = 0; k < 10; k++) {
            var a = -Math.PI / 2 + k * Math.PI / 5, rr = (k % 2) ? r * 0.45 : r;
            pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]);
        }
        g.newPath();
        g.moveTo(q(pts[0][0]), q(pts[0][1] + DY));
        for (var j = 1; j < pts.length; j++) { g.lineTo(q(pts[j][0]), q(pts[j][1] + DY)); }
        g.closePath();
        if (filled) { g.fillPath(brush(g, C.warn)); } else { g.strokePath(pen(g, C.faint, 1.2)); }
    }
    function bindLibRows(noLayout) {
        curItems = S.query ? searchLib(S.query) : libItems(S.libCat);
        UI.libList.__refit();
        repaint(UI.libList);
        if (!noLayout) { relayout(); }
    }


    // ----- Status bar -----------------------------------------------------------
    UI.status = mkCtl(win, W, 24, function (g, w, h) {
        clear(g, w, h);
        fillRR(g, 0, 0, w, h, 6, C.card);
        var k = statusState.kind;
        var dot = (k === "err") ? C.err : (k === "warn") ? C.warn : (k === "info") ? C.muted : C.ok;
        circle(g, 10, h / 2, 3, dot);
        var msg = statusState.msg;
        var maxW = w - 26;
        var m = measure(g, msg, F.small);
        if (m[0] > maxW) {
            while (msg.length > 4 && measure(g, msg + "...", F.small)[0] > maxW) { msg = msg.substr(0, msg.length - 1); }
            msg += "...";
        }
        txt(g, msg, (k === "err") ? C.err : C.text, 20, h / 2 - m[1] / 2, F.small);
    }, "Status");
    al(UI.status, "fill", "bottom");
    UI.status// full status text is in the tooltip
    var _status = status;
    status = function (msg, kind) { _status(msg, kind); if (!EC_HOST) { try { UI.status.helpTip = msg; } catch (e) {} } };

    // Static groups (stagger value) need a hard redraw.
    var _repaint = repaint;
    repaint = function (el) {
        if (el && el.__repaint) { try { el.hide(); el.show(); } catch (e) {} return; }
        _repaint(el);
    };

    // ----- Finalise ---------------------------------------------------------------

    // A minimum width wider than the dock would force sideways scrolling in EffectCraft.
    try { win.minimumSize = EC_HOST ? [120, 120] : [W + 2 * MARGIN + SCROLL_W, 180]; } catch (e) {}
    paintBg(win);
    // The host may also lay out children on resize; doLayout runs afterwards
    // and puts every control back where MotionCraft wants it.
    win.onResizing = win.onResize = function () { readDock(); doLayout(); };
    try { win.onShow = function () { doLayout(); }; } catch (e) {}


    if (!hostOK()) { status("No EffectCraft project API found", "err"); }
    else { status("Ready - select layers or keyframes", "info"); }

    var isWindow = false;
    try { isWindow = (typeof Window !== "undefined") && (win instanceof Window); } catch (e) {}
    try { win.layout.layout(true); } catch (e) {}
    readDock();
    if (isWindow) {
        try { win.size = [W + 2 * MARGIN + SCROLL_W + 40, 620]; } catch (e) {}
        doLayout();
        win.center();
        win.show();
        doLayout();
    } else {
        doLayout();
    }

})(this);
