import test from 'node:test';
import assert from 'node:assert/strict';
import { AppState } from '../src/state.js';
import { initZoomEvents } from '../src/features/zoom.js';
import { activateEyedropper, handleResultCanvasClickForAdjust } from '../src/features/adjust.js';
import { getCurrentPalette } from '../src/editor.js';

function fixture() {
    const target = () => {
        const listeners = new Map();
        return {
            style: {}, classList: { add() {}, remove() {} },
            addEventListener(type, handler) {
                const handlers = listeners.get(type) || []; handlers.push(handler); listeners.set(type, handlers);
            },
            fire(type, props = {}) {
                const event = { type, button: 0, preventDefault() {}, ...props };
                for (const handler of listeners.get(type) || []) handler(event);
            }
        };
    };
    const canvas = target(), container = target(), view = target();
    canvas.id = 'result-canvas';
    canvas.getContext = () => new Proxy({}, { get: (object, key) => object[key] ?? (() => {}) });
    canvas.getBoundingClientRect = () => ({ left: AppState.zoomState.x, top: AppState.zoomState.y });
    globalThis.window = view;
    const counters = Object.fromEntries(['total-beads-count', 'color-types-count', 'color-stats'].map(id => [id, {}]));
    globalThis.document = { addEventListener() {}, getElementById: id => id === 'result-canvas' ? canvas : counters[id] || null };
    globalThis.getComputedStyle = () => ({ getPropertyValue: () => '#DE5387' });
    const colors = getCurrentPalette().slice(0, 2);
    Object.assign(AppState, {
        currentStep: 3, workbenchViewportMode: 'desktop', editMode: 'adjust',
        pixelData: structuredClone(colors), stagedPixelData: structuredClone(colors),
        gridWidth: 2, gridHeight: 1, renderedMinX: 0, renderedMinY: 0, renderedContentWidth: 2, renderedContentHeight: 1,
        zoomState: { scale: 1, fitScale: 1, x: 0, y: 0 },
        fillMode: false, deleteMode: false, clearBaseMode: false, edgeSelectionMode: false,
        paintStroke: null, eraserStroke: null, fillSelection: null, eraserHoverColorId: null,
        paletteDismissClickUntil: 0, qualityOverlayVisible: false, recentColors: [], paintColor: colors[1]
    });
    Object.assign(AppState.editor, { activeTool: 'pan', undoStack: [], redoStack: [] });
    let callbacks = 0;
    initZoomEvents(container, canvas, null, e => { callbacks++; handleResultCanvasClickForAdjust(e); });
    const point = () => ({ target: canvas, clientX: AppState.zoomState.x + 45, clientY: AppState.zoomState.y + 45 });
    return { canvas, container, view, colors, point, callbacks: () => callbacks };
}

for (const releaseOnCanvas of [true, false]) {
    test(`pan then eyedropper takes the first click (release on canvas: ${releaseOnCanvas})`, () => {
        const f = fixture(); const before = structuredClone(AppState.stagedPixelData);
        f.container.fire('mousedown', f.point());
        f.view.fire('mousemove', { clientX: 55, clientY: 45 });
        f.view.fire('mouseup');
        if (releaseOnCanvas) f.canvas.fire('click', f.point());
        assert.equal(f.callbacks(), 0);
        activateEyedropper();
        f.container.fire('mousedown', f.point()); f.view.fire('mouseup'); f.canvas.fire('click', f.point());
        assert.equal(f.callbacks(), 1);
        assert.equal(AppState.paintColor.id, f.colors[0].id);
        assert.equal(AppState.editor.activeTool, 'brush');
        assert.deepEqual(AppState.stagedPixelData, before);
        assert.equal(AppState.editor.undoStack.length, 0);
    });
}
test('drag-generated click remains blocked even if tool changes before click dispatch', () => {
    const f = fixture();
    f.container.fire('mousedown', f.point());
    f.view.fire('mousemove', { clientX: 55, clientY: 45 });
    f.view.fire('mouseup');
    activateEyedropper();
    f.canvas.fire('click', f.point());
    assert.equal(f.callbacks(), 0);
    assert.equal(AppState.editor.activeTool, 'eyedropper');
    f.container.fire('mousedown', f.point()); f.view.fire('mouseup'); f.canvas.fire('click', f.point());
    assert.equal(f.callbacks(), 1);
});
