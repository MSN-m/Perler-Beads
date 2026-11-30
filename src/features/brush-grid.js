// Grid snapshots are memory-only history. Drafts keep their existing width/height/pixel format.
import { AppState } from '../state.js';
const clone = pixels => Array.isArray(pixels) ? pixels.map(pixel => ({ ...pixel })) : pixels;

export function captureBrushGrid(state = AppState) {
    return { width: state.gridWidth, height: state.gridHeight,
        pixelData: clone(state.pixelData), stagedPixelData: clone(state.stagedPixelData),
        generatedPixelData: clone(state.generatedPixelData) };
}

export function restoreBrushGrid(snapshot, state = AppState) {
    state.gridWidth = snapshot.width;
    state.gridHeight = snapshot.height;
    for (const key of ['pixelData', 'stagedPixelData', 'generatedPixelData']) state[key] = clone(snapshot[key]);
    state.receiverIndex = state.fillSourceIndex = state.operationHoverIndex = null;
    state.selectedEdgeBeadsIndices = [];
    state.qualityIssues = [];
    state.qualityOverlayVisible = false;
}

export function expandBrushGrid(gx, gy, state = AppState) {
    if (!Number.isSafeInteger(gx) || !Number.isSafeInteger(gy)) return null;
    const oldWidth = state.gridWidth, oldHeight = state.gridHeight;
    const left = Math.max(0, -gx), top = Math.max(0, -gy);
    const width = Math.max(oldWidth, gx + 1) + left;
    const height = Math.max(oldHeight, gy + 1) + top;
    // A 512-cell side already creates a 15390px preview canvas.
    if (width > Math.max(512, oldWidth) || height > Math.max(512, oldHeight)) return null;
    const hit = { gx: gx + left, gy: gy + top, idx: (gy + top) * width + gx + left };
    if (width === oldWidth && height === oldHeight) return hit;
    const index = value => Math.floor(value / oldWidth) * width + value % oldWidth + top * width + left;
    const pad = pixels => {
        if (!Array.isArray(pixels)) return pixels;
        const result = Array.from({ length: width * height }, () => ({ id: 'NONE', r: 255, g: 255, b: 255, a: 0 }));
        pixels.forEach((pixel, i) => { result[index(i)] = { ...pixel }; });
        return result;
    };
    const arrays = ['pixelData', 'stagedPixelData', 'generatedPixelData'];
    // Allocate every replacement before changing live state.
    const replacements = arrays.map(key => pad(state[key]));
    const stroke = state.paintStroke;
    if (stroke && !stroke.gridBefore) {
        stroke.gridBefore = captureBrushGrid(state);
        // The snapshot represents the start of this stroke, including any cells painted before expansion.
        stroke.indices.forEach((i, position) => { stroke.gridBefore.stagedPixelData[i] = { ...stroke.prevColors[position] }; });
        stroke.gridBefore.pixelData = clone(stroke.gridBefore.stagedPixelData);
    }
    if (stroke) {
        stroke.indices = stroke.indices.map(index);
        stroke.seen = new Set([...stroke.seen].map(index));
    }
    arrays.forEach((key, i) => { state[key] = replacements[i]; });
    for (const key of ['receiverIndex', 'fillSourceIndex', 'operationHoverIndex']) {
        if (Number.isInteger(state[key])) state[key] = index(state[key]);
    }
    state.selectedEdgeBeadsIndices = state.selectedEdgeBeadsIndices.map(index);
    state.qualityIssues = [];
    state.qualityOverlayVisible = false;
    state.renderedMinX = (state.renderedMinX || 0) + left;
    state.renderedMinY = (state.renderedMinY || 0) + top;
    state.gridWidth = width;
    state.gridHeight = height;
    return hit;
}
