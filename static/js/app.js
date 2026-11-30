/* ═══════════════════════════════════════════════════════════════
   Polynomial Studio — Interactive Canvas & Manim Studio Engine
   ═══════════════════════════════════════════════════════════════ */

(function () {
    "use strict";

    // ── State ────────────────────────────────────────────────
    const state = {
        equations: [
            { id: 0, value: "(x^2 + y^2 - 1)^3 - x^2 y^3 = 0", color: "#f43f5e" }
        ],
        nextId: 1,
        selectedTheme: "neon",
        selectedPreset: "preview",
        currentJobId: null,
        lastVideoUrl: null,
        graphData: null,
        analysisResults: [],
        autoRangeY: { min: -2, max: 2 },
        view: { xMin: -1.8, xMax: 1.8, yMin: -1.5, yMax: 1.7 },
        aspectLock: true,
        isDragging: false,
        dragStart: null,
        cursorWorld: null,
        anim: { active: false, progress: 1, rafId: null, startTime: 0 },
        renderTimerId: null,
        renderStartMs: 0,
        fetchDebounceId: null,
    };

    const COLORS = ["#f43f5e", "#38bdf8", "#a855f7", "#22c55e", "#f59e0b"];

    const THEMES = {
        neon:         { label: "Neon",  bg: "#080a0f", curve: "#38bdf8", accent: "#a855f7", light: false },
        minimal:      { label: "Paper", bg: "#f8fafc", curve: "#0f172a", accent: "#dc2626", light: true  },
        aurora:       { label: "Aurora",bg: "#0b041a", curve: "#22d3ee", accent: "#e879f9", light: false },
        chalkboard:   { label: "Chalk", bg: "#142218", curve: "#fef3c7", accent: "#86efac", light: false },
        mathematical: { label: "Euler", bg: "#111827", curve: "#fbbf24", accent: "#60a5fa", light: false },
    };

    const PRESETS = {
        preview:        { label: "Preview",     res: "640×360" },
        youtube:        { label: "YouTube HD",  res: "1920×1080" },
        instagram_sq:   { label: "Square 1:1",  res: "1080×1080" },
        instagram_45:   { label: "Portrait 4:5",res: "1080×1350" },
        instagram_reel: { label: "Reel 9:16",   res: "1080×1920" },
        high:           { label: "60fps Master",res: "1920×1080" },
    };

    const $ = (sel) => document.querySelector(sel);
    const $$ = (sel) => document.querySelectorAll(sel);

    document.addEventListener("DOMContentLoaded", init);

    function init() {
        syncInputsFromView();
        renderEquationList();
        renderThemeGrid();
        renderPresetGrid();
        bindEvents();
        bindCanvasInteractions();
        window.addEventListener("resize", () => {
            if (state.graphData) drawGraph(state.graphData, state.anim.progress);
        });
        // Auto-plot initial equation immediately
        generatePreview();
    }

    // ── Equation List ────────────────────────────────────────
    function renderEquationList() {
        const container = $("#equationList");
        container.innerHTML = "";

        state.equations.forEach((eq) => {
            const row = document.createElement("div");
            row.className = "equation-row";
            row.innerHTML = `
                <input type="color" class="color-picker-btn" value="${eq.color}" data-id="${eq.id}" title="Curve color">
                <input type="text" value="${escapeHtml(eq.value)}" placeholder="y = x^2 or F(x,y) = 0" data-id="${eq.id}" class="eq-input" spellcheck="false" autocomplete="off">
                ${state.equations.length > 1 ? `<button class="btn-remove-eq" data-id="${eq.id}" title="Remove">&times;</button>` : ""}
            `;
            container.appendChild(row);
        });

        container.querySelectorAll(".eq-input").forEach((input) => {
            input.addEventListener("keydown", (e) => {
                if (e.key === "Enter") {
                    e.preventDefault();
                    generatePreview();
                }
            });
            input.addEventListener("input", (e) => {
                const id = parseInt(e.target.dataset.id, 10);
                const eq = state.equations.find((item) => item.id === id);
                if (eq) eq.value = e.target.value;
            });
        });

        container.querySelectorAll(".color-picker-btn").forEach((picker) => {
            picker.addEventListener("input", (e) => {
                const id = parseInt(e.target.dataset.id, 10);
                const eq = state.equations.find((item) => item.id === id);
                if (eq) {
                    eq.color = e.target.value;
                    if (state.graphData) {
                        state.graphData.series.forEach((s, i) => {
                            if (state.equations[i]) s.color = state.equations[i].color;
                        });
                        drawGraph(state.graphData, state.anim.progress);
                    }
                }
            });
        });

        container.querySelectorAll(".btn-remove-eq").forEach((btn) => {
            btn.addEventListener("click", (e) => {
                const id = parseInt(e.target.dataset.id, 10);
                state.equations = state.equations.filter((item) => item.id !== id);
                renderEquationList();
                generatePreview();
            });
        });
    }

    function renderThemeGrid() {
        const container = $("#themeGrid");
        container.innerHTML = "";
        Object.entries(THEMES).forEach(([key, theme]) => {
            const btn = document.createElement("button");
            btn.className = `theme-btn ${key === state.selectedTheme ? "active" : ""}`;
            btn.innerHTML = `
                <span class="theme-name">${theme.label}</span>
                <div class="theme-preview">
                    <span class="theme-swatch" style="background:${theme.bg};"></span>
                    <span class="theme-swatch" style="background:${theme.curve};"></span>
                    <span class="theme-swatch" style="background:${theme.accent};"></span>
                </div>
            `;
            btn.addEventListener("click", () => {
                state.selectedTheme = key;
                container.querySelectorAll(".theme-btn").forEach((b) => b.classList.remove("active"));
                btn.classList.add("active");
                if (state.graphData) drawGraph(state.graphData, state.anim.progress);
            });
            container.appendChild(btn);
        });
    }

    function renderPresetGrid() {
        const container = $("#presetGrid");
        container.innerHTML = "";
        Object.entries(PRESETS).forEach(([key, preset]) => {
            const btn = document.createElement("button");
            btn.className = `preset-btn ${key === state.selectedPreset ? "active" : ""}`;
            btn.innerHTML = `
                <span>${preset.label}</span>
                <span class="preset-res">${preset.res}</span>
            `;
            btn.addEventListener("click", () => {
                state.selectedPreset = key;
                container.querySelectorAll(".preset-btn").forEach((b) => b.classList.remove("active"));
                btn.classList.add("active");
            });
            container.appendChild(btn);
        });
    }

    // ── Event Binding ────────────────────────────────────────
    function bindEvents() {
        $("#btnAddEquation").addEventListener("click", addEquation);
        $("#btnPreview").addEventListener("click", () => {
            readViewFromInputs();
            generatePreview();
        });
        $("#btnAnimateCanvas").addEventListener("click", startCanvasAnimation);
        $("#btnReplayTrace").addEventListener("click", startCanvasAnimation);
        $("#btnRender").addEventListener("click", startRender);
        $("#btnReset").addEventListener("click", resetAll);
        $("#btnAutoRange").addEventListener("click", autoRange);
        $("#btnResetView").addEventListener("click", () => {
            state.view = { xMin: -4, xMax: 4, yMin: -4, yMax: 4 };
            syncInputsFromView();
            generatePreview();
        });
        $("#btnZoomIn").addEventListener("click", () => zoomAroundCenter(0.75));
        $("#btnZoomOut").addEventListener("click", () => zoomAroundCenter(1.33));
        $("#btnZoomReset").addEventListener("click", () => {
            state.view = { xMin: -2, xMax: 2, yMin: -2, yMax: 2 };
            syncInputsFromView();
            generatePreview();
        });
        $("#btnDownload").addEventListener("click", downloadVideo);
        $("#btnRenderAgain").addEventListener("click", () => {
            hideVideo();
            $("#previewContainer").style.display = "block";
            if (state.graphData) drawGraph(state.graphData, 1);
        });
        $("#btnCloseError").addEventListener("click", hideError);

        $("#btnToggleInspector").addEventListener("click", () => {
            $("#inspectorDrawer").classList.toggle("open");
            $("#btnToggleInspector").classList.toggle("active");
        });
        $("#btnCloseInspector").addEventListener("click", () => {
            $("#inspectorDrawer").classList.remove("open");
            $("#btnToggleInspector").classList.remove("active");
        });

        $("#optAspectLock").addEventListener("change", (e) => {
            state.aspectLock = e.target.checked;
            if (state.graphData) drawGraph(state.graphData, state.anim.progress);
        });

        const speedSlider = $("#optDrawSpeed");
        const speedValue = $("#drawSpeedValue");
        speedSlider.addEventListener("input", () => {
            speedValue.textContent = parseFloat(speedSlider.value).toFixed(1) + "s";
        });

        // Symbol pad inserts into last focused/first equation input
        $$(".sym-btn").forEach((btn) => {
            btn.addEventListener("click", () => {
                const inputs = $$(".eq-input");
                if (!inputs.length) return;
                const target = inputs[0];
                const sym = btn.dataset.sym;
                const start = target.selectionStart ?? target.value.length;
                const end = target.selectionEnd ?? target.value.length;
                target.value = target.value.slice(0, start) + sym + target.value.slice(end);
                target.focus();
                const id = parseInt(target.dataset.id, 10);
                const eq = state.equations.find((item) => item.id === id);
                if (eq) eq.value = target.value;
            });
        });

        // Top bar preset chips
        $$(".strip-chip").forEach((chip) => {
            chip.addEventListener("click", () => {
                $$(".strip-chip").forEach((c) => c.classList.remove("active"));
                chip.classList.add("active");
                const eq = chip.dataset.eq;
                const range = (chip.dataset.range || "-6,6,-6,6").split(",").map(Number);
                const aspect = chip.dataset.aspect !== "0";
                state.equations = [{ id: 0, value: eq, color: state.equations[0]?.color || COLORS[0] }];
                state.nextId = 1;
                state.view = { xMin: range[0], xMax: range[1], yMin: range[2], yMax: range[3] };
                state.aspectLock = aspect;
                $("#optAspectLock").checked = aspect;
                syncInputsFromView();
                renderEquationList();
                generatePreview(true);
            });
        });
    }

    function addEquation() {
        if (state.equations.length >= 5) return;
        const colorIdx = state.equations.length % COLORS.length;
        state.equations.push({
            id: state.nextId++,
            value: "",
            color: COLORS[colorIdx],
        });
        renderEquationList();
        const inputs = $$(".eq-input");
        if (inputs.length) inputs[inputs.length - 1].focus();
    }

    function syncInputsFromView() {
        $("#xMin").value = Number(state.view.xMin.toFixed(2));
        $("#xMax").value = Number(state.view.xMax.toFixed(2));
        $("#yMin").value = Number(state.view.yMin.toFixed(2));
        $("#yMax").value = Number(state.view.yMax.toFixed(2));
    }

    function readViewFromInputs() {
        const xMin = parseFloat($("#xMin").value);
        const xMax = parseFloat($("#xMax").value);
        const yMin = parseFloat($("#yMin").value);
        const yMax = parseFloat($("#yMax").value);
        if (!isNaN(xMin) && !isNaN(xMax) && xMax > xMin) {
            state.view.xMin = xMin;
            state.view.xMax = xMax;
        }
        if (!isNaN(yMin) && !isNaN(yMax) && yMax > yMin) {
            state.view.yMin = yMin;
            state.view.yMax = yMax;
        }
    }

    function renderLegendPills() {
        const legend = $("#hudLegend");
        if (!legend) return;
        legend.innerHTML = state.equations
            .filter((eq) => eq.value.trim())
            .map((eq) => `
                <span class="legend-pill">
                    <span class="legend-dot" style="background:${eq.color};box-shadow:0 0 8px ${eq.color}"></span>
                    <span>${escapeHtml(eq.value.trim())}</span>
                </span>
            `)
            .join("");
    }

    // ── Fetch Preview & Analysis ─────────────────────────────
    async function generatePreview(autoAnimate = false) {
        const equations = state.equations.map((eq) => eq.value.trim()).filter(Boolean);
        if (equations.length === 0) {
            showError("Please enter at least one equation.", "Try: (x^2 + y^2 - 1)^3 - x^2 y^3 = 0");
            return;
        }

        hideError();
        hideVideo();
        $("#previewContainer").style.display = "block";

        const { xMin, xMax, yMin, yMax } = getEffectiveBounds();
        const colors = state.equations.map((eq) => eq.color);

        try {
            const [previewRes, analyzeRes] = await Promise.all([
                fetch("/api/preview", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ equations, x_min: xMin, x_max: xMax, y_min: yMin, y_max: yMax, colors }),
                }),
                fetch("/api/analyze", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ equations }),
                }),
            ]);

            const previewData = await previewRes.json();
            const analyzeData = await analyzeRes.json();

            if (analyzeData.success) {
                state.analysisResults = analyzeData.results || [];
                renderAnalysis(state.analysisResults);
            }

            if (previewData.success) {
                state.graphData = previewData;
                state.autoRangeY = { min: previewData.y_min, max: previewData.y_max };
                renderLegendPills();
                if (autoAnimate) {
                    startCanvasAnimation();
                } else {
                    state.anim.progress = 1;
                    drawGraph(previewData, 1);
                }
            } else {
                showError(previewData.error || "Preview failed.", "");
            }
        } catch (err) {
            showError("Could not connect to Flask server.", err.message);
        }
    }

    // Compute bounds respecting 1:1 aspect lock if enabled
    function getEffectiveBounds() {
        const canvas = $("#graphCanvas");
        const rect = canvas.getBoundingClientRect();
        let { xMin, xMax, yMin, yMax } = state.view;
        if (state.aspectLock && rect.width > 0 && rect.height > 0) {
            const xSpan = xMax - xMin;
            const ySpan = yMax - yMin;
            const aspect = rect.width / rect.height;
            const targetXSpan = ySpan * aspect;
            if (targetXSpan > xSpan) {
                const cx = (xMin + xMax) / 2;
                xMin = cx - targetXSpan / 2;
                xMax = cx + targetXSpan / 2;
            } else {
                const targetYSpan = xSpan / aspect;
                const cy = (yMin + yMax) / 2;
                yMin = cy - targetYSpan / 2;
                yMax = cy + targetYSpan / 2;
            }
        }
        return { xMin, xMax, yMin, yMax };
    }

    // ── Interactive Pan & Zoom ───────────────────────────────
    function bindCanvasInteractions() {
        const canvas = $("#graphCanvas");

        canvas.addEventListener("mousedown", (e) => {
            state.isDragging = true;
            state.dragStart = { x: e.clientX, y: e.clientY, view: { ...state.view } };
            canvas.style.cursor = "grabbing";
        });

        window.addEventListener("mouseup", () => {
            if (state.isDragging) {
                state.isDragging = false;
                canvas.style.cursor = "crosshair";
                schedulePreviewRefresh();
            }
        });

        canvas.addEventListener("mousemove", (e) => {
            const rect = canvas.getBoundingClientRect();
            const px = e.clientX - rect.left;
            const py = e.clientY - rect.top;
            const bounds = getEffectiveBounds();
            const wx = bounds.xMin + (px / rect.width) * (bounds.xMax - bounds.xMin);
            const wy = bounds.yMax - (py / rect.height) * (bounds.yMax - bounds.yMin);
            state.cursorWorld = { x: wx, y: wy, px, py };
            $("#cursorCoords").textContent = `${wx.toFixed(2)}, ${wy.toFixed(2)}`;

            if (state.isDragging && state.dragStart) {
                const dxPx = e.clientX - state.dragStart.x;
                const dyPx = e.clientY - state.dragStart.y;
                const dxWorld = (dxPx / rect.width) * (bounds.xMax - bounds.xMin);
                const dyWorld = (dyPx / rect.height) * (bounds.yMax - bounds.yMin);
                state.view.xMin = state.dragStart.view.xMin - dxWorld;
                state.view.xMax = state.dragStart.view.xMax - dxWorld;
                state.view.yMin = state.dragStart.view.yMin + dyWorld;
                state.view.yMax = state.dragStart.view.yMax + dyWorld;
                syncInputsFromView();
            }

            if (state.graphData) drawGraph(state.graphData, state.anim.progress);
        });

        canvas.addEventListener("mouseleave", () => {
            state.cursorWorld = null;
            if (state.graphData) drawGraph(state.graphData, state.anim.progress);
        });

        canvas.addEventListener("wheel", (e) => {
            e.preventDefault();
            const rect = canvas.getBoundingClientRect();
            const fx = (e.clientX - rect.left) / rect.width;
            const fy = 1 - (e.clientY - rect.top) / rect.height;
            const factor = e.deltaY > 0 ? 1.15 : 0.87;
            const { xMin, xMax, yMin, yMax } = state.view;
            const wx = xMin + fx * (xMax - xMin);
            const wy = yMin + fy * (yMax - yMin);
            state.view.xMin = wx - (wx - xMin) * factor;
            state.view.xMax = wx + (xMax - wx) * factor;
            state.view.yMin = wy - (wy - yMin) * factor;
            state.view.yMax = wy + (yMax - wy) * factor;
            syncInputsFromView();
            if (state.graphData) drawGraph(state.graphData, state.anim.progress);
            schedulePreviewRefresh();
        }, { passive: false });
    }

    function zoomAroundCenter(factor) {
        const { xMin, xMax, yMin, yMax } = state.view;
        const cx = (xMin + xMax) / 2;
        const cy = (yMin + yMax) / 2;
        const hw = ((xMax - xMin) / 2) * factor;
        const hh = ((yMax - yMin) / 2) * factor;
        state.view = { xMin: cx - hw, xMax: cx + hw, yMin: cy - hh, yMax: cy + hh };
        syncInputsFromView();
        generatePreview();
    }

    function schedulePreviewRefresh() {
        clearTimeout(state.fetchDebounceId);
        state.fetchDebounceId = setTimeout(() => generatePreview(false), 180);
    }

    // ── Live Canvas Trace Animation ──────────────────────────
    function startCanvasAnimation() {
        if (!state.graphData) return;
        if (state.anim.rafId) cancelAnimationFrame(state.anim.rafId);
        const durationMs = (parseFloat($("#optDrawSpeed").value) || 2.0) * 1000;
        state.anim.active = true;
        state.anim.progress = 0;
        state.anim.startTime = performance.now();

        const step = (now) => {
            const t = Math.min(1, (now - state.anim.startTime) / durationMs);
            // Smooth easeInOutCubic
            const eased = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
            state.anim.progress = eased;
            drawGraph(state.graphData, eased);
            if (t < 1) {
                state.anim.rafId = requestAnimationFrame(step);
            } else {
                state.anim.active = false;
                state.anim.progress = 1;
                drawGraph(state.graphData, 1);
            }
        };
        state.anim.rafId = requestAnimationFrame(step);
    }

    // ── Canvas Renderer ──────────────────────────────────────
    function drawGraph(data, progress = 1) {
        const canvas = $("#graphCanvas");
        const container = $("#previewContainer");
        const rect = container.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) return;

        const dpr = window.devicePixelRatio || 1;
        const W = Math.floor(rect.width);
        const H = Math.floor(rect.height);
        if (canvas.width !== W * dpr || canvas.height !== H * dpr) {
            canvas.width = W * dpr;
            canvas.height = H * dpr;
        }

        const ctx = canvas.getContext("2d");
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        const theme = THEMES[state.selectedTheme] || THEMES.neon;
        ctx.fillStyle = theme.bg;
        ctx.fillRect(0, 0, W, H);

        const bounds = getEffectiveBounds();
        const { xMin, xMax, yMin, yMax } = bounds;
        const toCX = (v) => ((v - xMin) / (xMax - xMin)) * W;
        const toCY = (v) => ((yMax - v) / (yMax - yMin)) * H;

        // Minor & Major Grid
        const xStep = niceStep(xMax - xMin, 10);
        const yStep = niceStep(yMax - yMin, 10);

        ctx.strokeStyle = theme.light ? "rgba(15,23,42,0.06)" : "rgba(255,255,255,0.045)";
        ctx.lineWidth = 1;
        for (let v = Math.ceil(xMin / xStep) * xStep; v <= xMax; v += xStep) {
            const x = toCX(v);
            ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
        }
        for (let v = Math.ceil(yMin / yStep) * yStep; v <= yMax; v += yStep) {
            const y = toCY(v);
            ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
        }

        // Principal Axes
        ctx.strokeStyle = theme.light ? "rgba(15,23,42,0.35)" : "rgba(255,255,255,0.22)";
        ctx.lineWidth = 1.5;
        if (yMin <= 0 && yMax >= 0) {
            const y0 = toCY(0);
            ctx.beginPath(); ctx.moveTo(0, y0); ctx.lineTo(W, y0); ctx.stroke();
        }
        if (xMin <= 0 && xMax >= 0) {
            const x0 = toCX(0);
            ctx.beginPath(); ctx.moveTo(x0, 0); ctx.lineTo(x0, H); ctx.stroke();
        }

        // Tick Labels
        ctx.fillStyle = theme.light ? "rgba(15,23,42,0.6)" : "rgba(255,255,255,0.42)";
        ctx.font = "11px 'JetBrains Mono', monospace";
        const yAxisPos = (yMin <= 0 && yMax >= 0) ? Math.min(Math.max(toCY(0) + 14, 16), H - 10) : H - 10;
        const xAxisPos = (xMin <= 0 && xMax >= 0) ? Math.min(Math.max(toCX(0) - 6, 36), W - 10) : 36;

        ctx.textAlign = "center";
        for (let v = Math.ceil(xMin / xStep) * xStep; v <= xMax; v += xStep) {
            if (Math.abs(v) < 1e-6) continue;
            ctx.fillText(formatNum(v), toCX(v), yAxisPos);
        }
        ctx.textAlign = "right";
        for (let v = Math.ceil(yMin / yStep) * yStep; v <= yMax; v += yStep) {
            if (Math.abs(v) < 1e-6) continue;
            ctx.fillText(formatNum(v), xAxisPos, toCY(v) + 4);
        }

        // Curves (with optional progressive trace animation + glow)
        data.series.forEach((series, idx) => {
            const color = state.equations[idx]?.color || series.color;
            ctx.save();
            ctx.strokeStyle = color;
            ctx.lineWidth = series.thickness || 3;
            ctx.lineJoin = "round";
            ctx.lineCap = "round";
            if (!theme.light) {
                ctx.shadowColor = color;
                ctx.shadowBlur = 10;
            }

            let tracerPt = null;

            if (series.type === "implicit" && series.segments_x) {
                const totalPts = series.segments_x.reduce((acc, s) => acc + s.length, 0);
                const maxPts = Math.max(2, Math.floor(totalPts * progress));
                let drawn = 0;

                for (let s = 0; s < series.segments_x.length && drawn < maxPts; s++) {
                    const segX = series.segments_x[s];
                    const segY = series.segments_y[s];
                    ctx.beginPath();
                    let started = false;
                    for (let i = 0; i < segX.length && drawn < maxPts; i++, drawn++) {
                        const cx = toCX(segX[i]);
                        const cy = toCY(segY[i]);
                        if (!isFinite(cx) || !isFinite(cy)) { started = false; continue; }
                        if (!started) { ctx.moveTo(cx, cy); started = true; }
                        else ctx.lineTo(cx, cy);
                        tracerPt = { x: cx, y: cy, wx: segX[i], wy: segY[i] };
                    }
                    ctx.stroke();
                }
            } else if (series.x && series.x.length) {
                const maxIdx = Math.max(2, Math.floor(series.x.length * progress));
                ctx.beginPath();
                let started = false;
                for (let i = 0; i < maxIdx; i++) {
                    const xv = series.x[i], yv = series.y[i];
                    if (isNaN(yv) || !isFinite(yv)) { started = false; continue; }
                    const cx = toCX(xv), cy = toCY(yv);
                    if (cy < -100 || cy > H + 100) { started = false; continue; }
                    if (!started) { ctx.moveTo(cx, cy); started = true; }
                    else ctx.lineTo(cx, cy);
                    tracerPt = { x: cx, y: cy, wx: xv, wy: yv };
                }
                ctx.stroke();
            }

            // Glowing tracer dot during animation
            if (progress < 1 && tracerPt) {
                ctx.shadowBlur = 16;
                ctx.fillStyle = "#ffffff";
                ctx.beginPath();
                ctx.arc(tracerPt.x, tracerPt.y, 4.5, 0, Math.PI * 2);
                ctx.fill();
                $("#hudReadout").textContent = `Tracing (${tracerPt.wx.toFixed(2)}, ${tracerPt.wy.toFixed(2)})`;
            } else if (progress >= 1) {
                $("#hudReadout").textContent = "";
            }
            ctx.restore();
        });

        // Plotted Mathematical Landmarks (deduplicated & staggered to prevent overlap)
        if (progress >= 0.99 && state.analysisResults.length) {
            const pins = [];
            const seenCoords = new Set();

            const addPin = (wx, wy, fill, label) => {
                const px = toCX(wx), py = toCY(wy);
                if (px < 0 || px > W || py < 0 || py > H) return;
                const key = `${wx.toFixed(3)},${wy.toFixed(3)}`;
                if (seenCoords.has(key)) return;
                seenCoords.add(key);
                pins.push({ px, py, fill, label });
            };

            state.analysisResults.forEach((res) => {
                if (!res.success || !res.analysis) return;
                const a = res.analysis;
                if ($("#optShowExtrema").checked) {
                    (a.local_maxima || []).forEach((p) => addPin(p.x, p.y, "#22c55e", `max (${p.x}, ${p.y})`));
                    (a.local_minima || []).forEach((p) => addPin(p.x, p.y, "#f59e0b", `min (${p.x}, ${p.y})`));
                }
                if ($("#optShowRoots").checked && a.x_intercepts) {
                    a.x_intercepts.forEach((p) => addPin(p.x, p.y, "#f43f5e", `(${p.x}, 0)`));
                }
                if ($("#optShowYIntercept").checked && a.y_intercept) {
                    addPin(a.y_intercept.x, a.y_intercept.y, "#a855f7", `(0, ${a.y_intercept.y})`);
                }
            });

            const placedBoxes = [];
            const showLabels = $("#optShowLabels").checked;

            pins.forEach(({ px, py, fill, label }) => {
                ctx.save();
                ctx.fillStyle = fill;
                ctx.strokeStyle = theme.bg;
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.arc(px, py, 4.5, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();

                if (showLabels && label) {
                    ctx.font = "10px 'JetBrains Mono', monospace";
                    const tw = ctx.measureText(label).width;
                    const boxW = tw + 8;
                    const boxH = 15;
                    let lx = px + 8;
                    let ly = py - 18;

                    // Stagger vertically if overlapping any previously placed label
                    for (let attempt = 0; attempt < 5; attempt++) {
                        const overlaps = placedBoxes.some((b) =>
                            lx < b.x + b.w && lx + boxW > b.x && ly < b.y + b.h && ly + boxH > b.y
                        );
                        if (!overlaps) break;
                        ly += (attempt % 2 === 0 ? 18 : -18 * (attempt + 1));
                    }
                    placedBoxes.push({ x: lx, y: ly, w: boxW, h: boxH });

                    ctx.fillStyle = theme.light ? "rgba(248,250,252,0.88)" : "rgba(8,10,15,0.82)";
                    ctx.fillRect(lx - 3, ly, boxW, boxH);
                    ctx.fillStyle = theme.light ? "#0f172a" : "#e2e8f0";
                    ctx.textAlign = "left";
                    ctx.fillText(label, lx + 1, ly + 11);
                }
                ctx.restore();
            });
        }

        // Crosshair
        if (state.cursorWorld && !state.isDragging) {
            const { px, py } = state.cursorWorld;
            ctx.save();
            ctx.strokeStyle = theme.light ? "rgba(15,23,42,0.18)" : "rgba(255,255,255,0.15)";
            ctx.setLineDash([4, 4]);
            ctx.lineWidth = 1;
            ctx.beginPath(); ctx.moveTo(px, 0); ctx.lineTo(px, H); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(0, py); ctx.lineTo(W, py); ctx.stroke();
            ctx.restore();
        }
    }

    function niceStep(range, maxTicks) {
        const rough = Math.abs(range) / maxTicks || 1;
        const mag = Math.pow(10, Math.floor(Math.log10(rough)));
        const norm = rough / mag;
        let step = 1;
        if (norm <= 1.5) step = 1;
        else if (norm <= 3) step = 2;
        else if (norm <= 7) step = 5;
        else step = 10;
        return step * mag;
    }

    function formatNum(v) {
        if (Math.abs(v) < 1e-6) return "0";
        return Math.abs(v - Math.round(v)) < 1e-4 ? Math.round(v).toString() : v.toFixed(1);
    }

    // ── Inspector Rendering ──────────────────────────────────
    function renderAnalysis(results) {
        const container = $("#analysisContent");
        container.innerHTML = "";
        if (!results || !results.length) {
            container.innerHTML = '<div class="inspector-empty">No analysis available.</div>';
            return;
        }

        results.forEach((r, idx) => {
            const card = document.createElement("div");
            card.className = "inspector-card";
            const color = state.equations[idx]?.color || "#38bdf8";

            if (!r.success) {
                card.innerHTML = `
                    <div class="inspector-eq-head" style="border-left-color:${color}">${escapeHtml(r.equation)}</div>
                    <div class="kv-item full"><div class="kv-label">Error</div><div class="kv-val" style="color:#fca5a5">${escapeHtml(r.error)}</div></div>
                `;
                container.appendChild(card);
                return;
            }

            const a = r.analysis || {};
            const isImp = r.is_implicit || a.is_implicit;
            card.innerHTML = `
                <div class="inspector-eq-head" style="border-left-color:${color}">
                    <span>${escapeHtml(r.equation)}</span>
                    ${isImp ? '<span class="badge-imp">IMPLICIT</span>' : '<span class="badge-imp">EXPLICIT</span>'}
                </div>
                <div class="inspector-latex">$${r.latex || ""}$</div>
                <div class="kv-grid">
                    <div class="kv-item">
                        <div class="kv-label">${isImp ? "Total Degree" : "Degree"}</div>
                        <div class="kv-val accent">${a.degree ?? "—"}</div>
                    </div>
                    <div class="kv-item">
                        <div class="kv-label">${isImp ? "Symmetry" : "Lead Coeff"}</div>
                        <div class="kv-val">${isImp ? (a.symmetries?.length ? a.symmetries.join(", ") : "None") : (a.leading_coefficient ?? "—")}</div>
                    </div>
                    <div class="kv-item full">
                        <div class="kv-label">${isImp ? "X-Intercepts" : "Real Roots"}</div>
                        <div class="kv-val">${a.roots_real?.length ? a.roots_real.join(", ") : "None"}</div>
                    </div>
                    <div class="kv-item full">
                        <div class="kv-label">${isImp ? "Y-Intercepts" : "Y-Intercept"}</div>
                        <div class="kv-val">${isImp && a.y_intercepts?.length
                            ? a.y_intercepts.map((p) => `(${p.x}, ${p.y})`).join(", ")
                            : (a.y_intercept ? `(${a.y_intercept.x}, ${a.y_intercept.y})` : "None")}</div>
                    </div>
                    ${a.local_maxima?.length ? `
                    <div class="kv-item full">
                        <div class="kv-label">Local Maxima</div>
                        <div class="kv-val">${a.local_maxima.map((p) => `(${p.x}, ${p.y})`).join(", ")}</div>
                    </div>` : ""}
                    ${a.local_minima?.length ? `
                    <div class="kv-item full">
                        <div class="kv-label">Local Minima</div>
                        <div class="kv-val">${a.local_minima.map((p) => `(${p.x}, ${p.y})`).join(", ")}</div>
                    </div>` : ""}
                    <div class="kv-item full">
                        <div class="kv-label">${isImp ? "Partial Derivatives" : "Derivative"}</div>
                        <div class="kv-val">${escapeHtml(a.derivative || "—")}</div>
                    </div>
                    ${a.factorized_form ? `
                    <div class="kv-item full">
                        <div class="kv-label">Factorized</div>
                        <div class="kv-val">${escapeHtml(a.factorized_form)}</div>
                    </div>` : ""}
                </div>
            `;
            container.appendChild(card);
            if (window.MathJax && window.MathJax.typesetPromise) {
                window.MathJax.typesetPromise([card]);
            }
        });
    }

    // ── Manim Render & Video Theater ─────────────────────────
    async function startRender() {
        const equations = state.equations.map((eq) => eq.value.trim()).filter(Boolean);
        if (!equations.length) {
            showError("Please enter at least one equation.", "");
            return;
        }

        hideError();
        hideVideo();
        readViewFromInputs();
        showProgress("Generating Manim scene…", 10);

        const colors = state.equations.map((eq) => eq.color);
        const { xMin, xMax, yMin, yMax } = state.view;

        try {
            const res = await fetch("/api/render", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    equations,
                    colors,
                    x_min: xMin,
                    x_max: xMax,
                    y_min: yMin,
                    y_max: yMax,
                    quality: state.selectedPreset,
                    theme: state.selectedTheme,
                    animation_options: {
                        show_equation: $("#optShowEquation").checked,
                        show_roots: $("#optShowRoots").checked,
                        show_extrema: $("#optShowExtrema").checked,
                        show_y_intercept: $("#optShowYIntercept").checked,
                        show_labels: $("#optShowLabels").checked,
                        explain_mode: $("#optExplainMode").checked,
                        sequential: $("#optSequential").checked,
                        draw_speed: parseFloat($("#optDrawSpeed").value) || 2.0,
                    },
                }),
            });

            const data = await res.json();
            if (!data.success) {
                hideProgress();
                showError(data.error || "Failed to submit render job.", "");
                return;
            }
            state.currentJobId = data.job_id;
            pollRenderStatus(data.job_id);
        } catch (err) {
            hideProgress();
            showError("Could not connect to server.", err.message);
        }
    }

    function pollRenderStatus(jobId) {
        const poll = async () => {
            try {
                const res = await fetch(`/api/render-status/${jobId}`);
                const data = await res.json();
                if (!data.success) {
                    hideProgress();
                    showError("Render job not found.", "");
                    return;
                }
                const st = data.status;
                if (st.status === "generating") {
                    updateProgress("Generating Manim scene…", st.progress || 20);
                } else if (st.status === "rendering") {
                    updateProgress("Rendering MP4 with Manim…", st.progress || 55);
                } else if (st.status === "complete") {
                    hideProgress();
                    showVideo(st.video_filename, st.duration);
                    return;
                } else if (st.status === "failed") {
                    hideProgress();
                    showError(st.error || "Manim render failed.", "Check logs/app.log");
                    return;
                }
                setTimeout(poll, 900);
            } catch (err) {
                hideProgress();
                showError("Lost connection during render.", err.message);
            }
        };
        poll();
    }

    function showVideo(filename, duration) {
        const videoUrl = `/api/video/${filename}`;
        state.lastVideoUrl = videoUrl;
        const preset = PRESETS[state.selectedPreset] || PRESETS.preview;

        $("#previewContainer").style.display = "none";
        $("#videoContainer").style.display = "flex";

        const player = $("#videoPlayer");
        player.src = videoUrl;
        player.load();

        const durStr = duration ? `${duration.toFixed(1)}s` : "";
        $("#videoMeta").textContent = `${preset.label} (${preset.res})${durStr ? " · " + durStr : ""}`;
    }

    function hideVideo() {
        $("#videoContainer").style.display = "none";
        const player = $("#videoPlayer");
        player.pause();
        player.src = "";
    }

    function downloadVideo() {
        if (!state.lastVideoUrl) return;
        const filename = state.lastVideoUrl.split("/").pop();
        window.location.href = `/api/video-download/${filename}`;
    }

    function autoRange() {
        const y = state.autoRangeY;
        state.view.yMin = Math.floor(y.min);
        state.view.yMax = Math.ceil(y.max);
        syncInputsFromView();
        generatePreview();
    }

    function resetAll() {
        state.equations = [{ id: 0, value: "(x^2 + y^2 - 1)^3 - x^2 y^3 = 0", color: COLORS[0] }];
        state.nextId = 1;
        state.view = { xMin: -1.8, xMax: 1.8, yMin: -1.5, yMax: 1.7 };
        state.aspectLock = true;
        $("#optAspectLock").checked = true;
        syncInputsFromView();
        renderEquationList();
        hideVideo();
        hideError();
        hideProgress();
        generatePreview(true);
    }

    function showError(msg, hint) {
        $("#errorDisplay").style.display = "flex";
        $("#errorMessage").textContent = msg;
        $("#errorHint").textContent = hint || "";
        hideProgress();
    }

    function hideError() {
        $("#errorDisplay").style.display = "none";
    }

    function showProgress(text, pct) {
        $("#renderProgress").style.display = "grid";
        $("#progressText").textContent = text;
        $("#progressBar").style.width = pct + "%";
        state.renderStartMs = performance.now();
        clearInterval(state.renderTimerId);
        state.renderTimerId = setInterval(() => {
            const sec = ((performance.now() - state.renderStartMs) / 1000).toFixed(1);
            $("#renderElapsed").textContent = `Elapsed: ${sec}s · Rendering frames with Manim & FFmpeg`;
        }, 200);
    }

    function updateProgress(text, pct) {
        $("#progressText").textContent = text;
        $("#progressBar").style.width = pct + "%";
    }

    function hideProgress() {
        $("#renderProgress").style.display = "none";
        clearInterval(state.renderTimerId);
    }

    function escapeHtml(str) {
        if (!str) return "";
        const div = document.createElement("div");
        div.textContent = str;
        return div.innerHTML;
    }
})();
