/**

 * 编辑会话基础功能模块

 */

import { AppState } from '../state.js';
import { rememberPaintColor, restorePaintColor, restorePaletteToolSession } from '../editor.js';
import { getThemePrimaryColor } from '../utils.js';

import { renderResult, updateResultTransform } from '../renderer.js';
import { expandBrushGrid, captureBrushGrid, restoreBrushGrid } from './brush-grid.js';

import { handleDeleteClick, handleColorDeleteClick, handleAreaDeleteClick, startEraserStroke, moveEraserStroke, endEraserStroke, updateEraserHover } from './delete.js';

import { deepClonePixels, calculateStats, getCurrentPalette, performBatchReplace, updateAdjustUndoButton, resetBatchReplaceState, redmeanDistance, beginGlobalEditorSession, setActiveEditorTool, resetGlobalEditorSession, recordPixelAction, undoGlobalEditorOperation, redoGlobalEditorOperation } from '../editor.js';



function drawReceiverOutline(canvas, gx, gy) {

    if (!canvas) return;

    const ctx = canvas.getContext('2d');

    const scale = 30;

    const gridOffset = scale;

    const minX = AppState.renderedMinX || 0;

    const minY = AppState.renderedMinY || 0;

    const drawX = gridOffset + (gx - minX) * scale;

    const drawY = gridOffset + (gy - minY) * scale;

    ctx.save();

    ctx.lineWidth = 3;

    ctx.strokeStyle = getThemePrimaryColor(0.9);

    ctx.setLineDash([6, 4]);

    ctx.strokeRect(drawX + 1, drawY + 1, scale - 2, scale - 2);

    ctx.restore();

}

export function getGridHitFromEvent(e, allowOutside = false) {

    const canvas = document.getElementById('result-canvas');

    if (!canvas) return null;

    const rect = canvas.getBoundingClientRect();

    const point = e.touches && e.touches[0]
        ? { x: e.touches[0].clientX, y: e.touches[0].clientY }
        : e.changedTouches && e.changedTouches[0]
            ? { x: e.changedTouches[0].clientX, y: e.changedTouches[0].clientY }
            : { x: e.clientX, y: e.clientY };

    const localX = point.x - rect.left;

    const localY = point.y - rect.top;

    const canvasX = localX / AppState.zoomState.scale;

    const canvasY = localY / AppState.zoomState.scale;

    const scale = 30;

    const gridOffset = scale;

    const minX = AppState.renderedMinX || 0;

    const minY = AppState.renderedMinY || 0;

    const contentWidth = AppState.renderedContentWidth || AppState.gridWidth;

    const contentHeight = AppState.renderedContentHeight || AppState.gridHeight;

    const xOnRenderedGrid = Math.floor((canvasX - gridOffset) / scale);

    const yOnRenderedGrid = Math.floor((canvasY - gridOffset) / scale);

    const gx = minX + xOnRenderedGrid;

    const gy = minY + yOnRenderedGrid;

    if (!allowOutside && (xOnRenderedGrid < 0 || yOnRenderedGrid < 0 || xOnRenderedGrid >= contentWidth || yOnRenderedGrid >= contentHeight)) return null;

    if (!allowOutside && (gx < 0 || gy < 0 || gx >= AppState.gridWidth || gy >= AppState.gridHeight)) return null;

    return { gx, gy, idx: gy * AppState.gridWidth + gx };

}

function applyFillSelection(canvas) {

    const selection = AppState.fillSelection;

    if (!selection || !AppState.fillColor) return;

    const minX = Math.min(selection.startX, selection.endX);

    const maxX = Math.max(selection.startX, selection.endX);

    const minY = Math.min(selection.startY, selection.endY);

    const maxY = Math.max(selection.startY, selection.endY);

    const indices = [];

    const prevColors = [];

    for (let y = minY; y <= maxY; y++) {
        for (let x = minX; x <= maxX; x++) {
            const idx = y * AppState.gridWidth + x;
            const pixel = AppState.stagedPixelData[idx];
            if (!pixel || pixel.id === 'NONE' || pixel.id === AppState.fillColorId) continue;
            indices.push(idx);
            prevColors.push({ ...pixel });
            AppState.stagedPixelData[idx] = { ...AppState.fillColor };
        }
    }

    if (indices.length > 0) {
        recordPixelAction({
            indices,
            prevColors,
            nextColor: { ...AppState.fillColor }
        });
    }

    AppState.fillSelection = null;
    renderResult(canvas, AppState.stagedPixelData, AppState.gridWidth, AppState.gridHeight, null);
    if (AppState.fillSourceIndex !== null) {
        const fillX = AppState.fillSourceIndex % AppState.gridWidth;
        const fillY = Math.floor(AppState.fillSourceIndex / AppState.gridWidth);
        drawReceiverOutline(canvas, fillX, fillY);
    }
    calculateStats();
    updateAdjustUndoButton();
}

export function getNearestPaletteColor(color) {
    const palette = getCurrentPalette();
    if (!palette.length) return color;
    return palette
        .map((p) => ({ p, d: redmeanDistance(color.r, color.g, color.b, p.r, p.g, p.b) }))
        .sort((a, b) => a.d - b.d)[0].p;
}

export function sampleFromOriginalImage(event, previewOnly = false) {
    if (!previewOnly && AppState.comparePreviewDidDrag) {
        AppState.comparePreviewDidDrag = false;
        return null;
    }

    const previewCanvas = document.getElementById('compare-source-preview');
    const frame = document.getElementById('compare-source-frame');
    const sourceCanvas = document.getElementById('source-canvas');
    if (!previewCanvas || !frame || !sourceCanvas || !AppState.comparePreviewVisible) return null;

    const rect = previewCanvas.getBoundingClientRect();
    const point = event.touches && event.touches[0]
        ? { x: event.touches[0].clientX, y: event.touches[0].clientY }
        : event.changedTouches && event.changedTouches[0]
            ? { x: event.changedTouches[0].clientX, y: event.changedTouches[0].clientY }
            : { x: event.clientX, y: event.clientY };
    if (point.x < rect.left || point.x > rect.right || point.y < rect.top || point.y > rect.bottom) return null;

    const localX = point.x - rect.left;
    const localY = point.y - rect.top;
    const imgX = Math.floor((localX / rect.width) * previewCanvas.width);
    const imgY = Math.floor((localY / rect.height) * previewCanvas.height);
    const crop = AppState.cropRect || { x: 0, y: 0, width: sourceCanvas.width, height: sourceCanvas.height };
    const sourceX = crop.x + Math.max(0, Math.min(crop.width - 1, imgX));
    const sourceY = crop.y + Math.max(0, Math.min(crop.height - 1, imgY));
    const sourceCtx = sourceCanvas.getContext('2d');
    const data = sourceCtx.getImageData(sourceX, sourceY, 1, 1).data;
    if (previewOnly && data[3] === 0) return null;
    return {
        r: data[0],
        g: data[1],
        b: data[2]
    };
}

function setFillColorFromSample(sampled) {
    const matched = getNearestPaletteColor(sampled);
    AppState.fillSourceSample = sampled;
    rememberPaintColor(matched);
    AppState.fillSourceIndex = null;
    AppState.fillSelection = null;
}



function exitAdjustLikeMode(applyChanges) {

    const canvas = document.getElementById('result-canvas');

    const undoBtn = document.getElementById('adjust-undo-btn');

    const cancelBtn = document.getElementById('adjust-cancel-btn');

    const applyBtn = document.getElementById('adjust-apply-btn');

    const deleteBtn = document.getElementById('toggle-delete-btn');

    const edgeBtn = document.getElementById('toggle-edge-adjust-btn');



    if (applyChanges && AppState.stagedPixelData) {

        AppState.pixelData = deepClonePixels(AppState.stagedPixelData);

    }



    AppState.stagedPixelData = null;

    AppState.stagedActions = [];

    AppState.receiverIndex = null;

    AppState.adjustPhase = 'waiting_receiver';

    AppState.editMode = 'none';

    AppState.deleteMode = false;

    AppState.edgeSelectionMode = false;

    AppState.clearBaseMode = false;

    AppState.fillMode = false;

    AppState.fillSourceMode = 'canvas';

    AppState.fillColor = null;

    AppState.fillColorId = null;

    AppState.fillSourceIndex = null;

    AppState.fillSelection = null;

    AppState.selectedEdgeBeadsIndices = [];

    resetBatchReplaceState();



    renderResult(canvas, AppState.pixelData, AppState.gridWidth, AppState.gridHeight, AppState.highlightedColorId);

    calculateStats();



    deleteBtn && deleteBtn.classList.remove('bg-primary', 'text-white');

    edgeBtn && edgeBtn.classList.remove('bg-primary', 'text-white');

    undoBtn && undoBtn.classList.add('hidden');

    cancelBtn && cancelBtn.classList.add('hidden');

    applyBtn && applyBtn.classList.add('hidden');

    canvas.classList.remove('cursor-crosshair');

    canvas.classList.add('cursor-grab');



    AppState.preAdjustZoomState = null;

}



export function startPaletteBatchReplace(colorId) {
    if (!colorId) return false;
    if (AppState.editMode !== 'adjust') enterEditSession();
    AppState.editMode = 'adjust';
    setActiveEditorTool('eyedropper');
    AppState.eyedropperMode = false;
    AppState.adjustPhase = 'waiting_receiver';
    AppState.receiverIndex = null;
    AppState.batchReplace = {
        active: true,
        mode: 'from_canvas',
        origin: 'palette',
        sourceColorId: String(colorId),
        nearCandidates: [],
        nearBaseline: null,
        nearCurrentId: null
    };
    AppState.fillMode = false;
    AppState.deleteMode = false;
    AppState.colorEraseMode = false;
    AppState.clearBaseMode = false;
    AppState.edgeSelectionMode = false;
    AppState.highlightedColorId = String(colorId);
    const canvas = document.getElementById('result-canvas');
    if (canvas) renderResult(canvas, AppState.stagedPixelData || AppState.pixelData, AppState.gridWidth, AppState.gridHeight, AppState.highlightedColorId);
    return true;
}

export function enterEditSession() {

    const resultCanvas = document.getElementById('result-canvas');

    const undoBtn = document.getElementById('adjust-undo-btn');

    const cancelBtn = document.getElementById('adjust-cancel-btn');

    const applyBtn = document.getElementById('adjust-apply-btn');

    const edgeBtn = document.getElementById('toggle-edge-adjust-btn');

    const deleteBtn = document.getElementById('toggle-delete-btn');

    if (AppState.stagedPixelData) {
        AppState.editMode = 'adjust';
        setActiveEditorTool('brush');
        return;
    }

    AppState.editMode = 'adjust';

    AppState.adjustPhase = 'waiting_receiver';

    AppState.receiverIndex = null;

    AppState.stagedPixelData = deepClonePixels(AppState.pixelData);

    beginGlobalEditorSession(AppState.pixelData);

    AppState.stagedActions = [];

    AppState.selectedEdgeBeadsIndices = [];

    AppState.edgeSelectionMode = false;

    AppState.clearBaseMode = false;

    AppState.deleteMode = false;

    AppState.fillMode = false;

    AppState.fillSourceMode = 'canvas';

    restorePaintColor();

    AppState.fillSourceIndex = null;

    AppState.fillSelection = null;

    resetBatchReplaceState();

    AppState.preAdjustZoomState = null;

    edgeBtn && edgeBtn.classList.remove('bg-primary', 'text-white');

    deleteBtn && deleteBtn.classList.remove('bg-primary', 'text-white');

    undoBtn && undoBtn.classList.add('hidden');

    cancelBtn && cancelBtn.classList.add('hidden');

    applyBtn && applyBtn.classList.add('hidden');

    resultCanvas.classList.remove('cursor-grab', 'cursor-grabbing');

    resultCanvas.classList.add('cursor-crosshair');

    renderResult(resultCanvas, AppState.stagedPixelData, AppState.gridWidth, AppState.gridHeight, null);

    updateAdjustUndoButton();

}



export function toggleClearBaseMode() {

    if (AppState.editMode !== 'adjust') {

        enterEditSession();

    }

    AppState.clearBaseMode = true;
    setActiveEditorTool('area-erase');

    AppState.edgeSelectionMode = false;

    AppState.deleteMode = false;

    AppState.fillMode = false;

    AppState.fillSourceMode = 'canvas';

    AppState.fillColor = null;

    AppState.fillColorId = null;

    AppState.fillSourceIndex = null;

    AppState.fillSelection = null;

    AppState.adjustPhase = 'waiting_receiver';

    AppState.receiverIndex = null;

    const resultCanvas = document.getElementById('result-canvas');

    renderResult(resultCanvas, AppState.stagedPixelData, AppState.gridWidth, AppState.gridHeight, null);

}



export function toggleFillMode(tool = null) {

    if (AppState.editMode !== 'adjust') {

        enterEditSession();

    }

    AppState.fillMode = tool === 'brush' || tool === 'bucket' ? true : !AppState.fillMode;
    AppState.eyedropperMode = false;
    setActiveEditorTool(tool === 'bucket' ? 'bucket' : 'brush');
    AppState.fillSourceMode = 'canvas';

    AppState.clearBaseMode = false;

    AppState.edgeSelectionMode = false;

    AppState.deleteMode = false;

    AppState.adjustPhase = 'waiting_receiver';

    AppState.receiverIndex = null;

    restorePaintColor();

    AppState.fillSourceIndex = null;

    AppState.fillSelection = null;

    const resultCanvas = document.getElementById('result-canvas');

    renderResult(resultCanvas, AppState.stagedPixelData, AppState.gridWidth, AppState.gridHeight, null);

}

export function selectPaletteFillColor(color, { preserveTool = false } = {}) {
    if (!color || color.id === 'NONE') return;
    const previousTool = AppState.editor.activeTool;
    const tool = preserveTool && ['brush', 'bucket', 'edge'].includes(previousTool) ? previousTool : 'brush';

    if (AppState.editMode !== 'adjust') {
        enterEditSession();
    }

    AppState.fillMode = tool !== 'edge';
    setActiveEditorTool(tool);
    AppState.fillSourceMode = 'palette';
    AppState.clearBaseMode = false;
    AppState.edgeSelectionMode = tool === 'edge';
    AppState.deleteMode = false;
    AppState.adjustPhase = 'waiting_receiver';
    AppState.receiverIndex = null;
    rememberPaintColor(color);
    AppState.fillSourceIndex = null;
    AppState.fillSourceSample = null;
    AppState.fillSelection = null;

    const resultCanvas = document.getElementById('result-canvas');
    renderResult(resultCanvas, AppState.stagedPixelData, AppState.gridWidth, AppState.gridHeight, null);
    calculateStats();
    updateAdjustUndoButton();
}

export function handleOriginalFillPick(event) {
    if (AppState.editor?.activeTool === 'pan') return false;
    if (!AppState.fillMode && !AppState.eyedropperMode) return false;
    const sampled = sampleFromOriginalImage(event);
    if (!sampled) return false;
    AppState.fillSourceMode = 'original';
    setFillColorFromSample(sampled);
    if (AppState.eyedropperMode) {
        AppState.eyedropperMode = false;
        AppState.fillMode = true;
        AppState.fillSourceMode = 'palette';
        setActiveEditorTool('brush');
    }
    const canvas = document.getElementById('result-canvas');
    renderResult(canvas, AppState.stagedPixelData, AppState.gridWidth, AppState.gridHeight, null);
    calculateStats();
    return true;
}

export function activateEyedropper() {
    if (AppState.editMode !== 'adjust') enterEditSession();
    AppState.eyedropperMode = true;
    AppState.fillMode = false;
    AppState.deleteMode = false;
    AppState.clearBaseMode = false;
    AppState.edgeSelectionMode = false;
    AppState.fillColor = null;
    AppState.fillColorId = null;
    setActiveEditorTool('eyedropper');
}

export function startWorkbenchCompareDrag(event) {
    if (!AppState.comparePreviewVisible) return false;
    const point = event.touches && event.touches[0]
        ? { x: event.touches[0].clientX, y: event.touches[0].clientY }
        : { x: event.clientX, y: event.clientY };
    if (typeof point.x !== 'number' || typeof point.y !== 'number') return false;

    AppState.comparePreviewDragging = true;
    AppState.comparePreviewDidDrag = false;
    AppState.comparePreviewLastX = point.x;
    AppState.comparePreviewLastY = point.y;

    const previewCanvas = document.getElementById('compare-source-preview');
    if (previewCanvas) previewCanvas.classList.add('cursor-grabbing');
    return true;
}

export function moveWorkbenchCompareDrag(event) {
    if (!AppState.comparePreviewDragging) return false;
    const point = event.touches && event.touches[0]
        ? { x: event.touches[0].clientX, y: event.touches[0].clientY }
        : { x: event.clientX, y: event.clientY };
    if (typeof point.x !== 'number' || typeof point.y !== 'number') return false;

    const dx = point.x - AppState.comparePreviewLastX;
    const dy = point.y - AppState.comparePreviewLastY;
    if (Math.abs(dx) > 1 || Math.abs(dy) > 1) {
        AppState.comparePreviewDidDrag = true;
    }

    AppState.comparePreviewOffsetX += dx;
    AppState.comparePreviewOffsetY += dy;
    AppState.comparePreviewLastX = point.x;
    AppState.comparePreviewLastY = point.y;

    const previewCanvas = document.getElementById('compare-source-preview');
    if (previewCanvas) {
        const currentLeft = parseFloat(previewCanvas.style.left || '0');
        const currentTop = parseFloat(previewCanvas.style.top || '0');
        previewCanvas.style.left = `${Math.round(currentLeft + dx)}px`;
        previewCanvas.style.top = `${Math.round(currentTop + dy)}px`;
    }
    return true;
}

export function endWorkbenchCompareDrag() {
    if (!AppState.comparePreviewDragging) return false;
    const wasTap = !AppState.comparePreviewDidDrag;
    AppState.comparePreviewDragging = false;
    const previewCanvas = document.getElementById('compare-source-preview');
    if (previewCanvas) previewCanvas.classList.remove('cursor-grabbing');
    return wasTap;
}



export function handleResultCanvasClickForAdjust(e) {
    if (Date.now() < AppState.paletteDismissClickUntil) return;
    if (['pan', 'palette'].includes(AppState.editor.activeTool)) return;
    if (AppState.editor.activeTool === 'eraser' && Date.now() < AppState.eraserClickSuppressedUntil) return;

    if (AppState.editMode !== 'adjust' && AppState.editMode !== 'delete') return;



    const canvas = document.getElementById('result-canvas');

    const rect = canvas.getBoundingClientRect();

    const localX = e.clientX - rect.left;

    const localY = e.clientY - rect.top;

    const canvasX = localX / AppState.zoomState.scale;

    const canvasY = localY / AppState.zoomState.scale;

    const scale = 30;

    const gridOffset = scale;

    const minX = AppState.renderedMinX || 0;

    const minY = AppState.renderedMinY || 0;

    const contentWidth = AppState.renderedContentWidth || AppState.gridWidth;

    const contentHeight = AppState.renderedContentHeight || AppState.gridHeight;

    const xOnRenderedGrid = Math.floor((canvasX - gridOffset) / scale);

    const yOnRenderedGrid = Math.floor((canvasY - gridOffset) / scale);

    const gx = minX + xOnRenderedGrid;

    const gy = minY + yOnRenderedGrid;



    if (xOnRenderedGrid < 0 || yOnRenderedGrid < 0 || xOnRenderedGrid >= contentWidth || yOnRenderedGrid >= contentHeight) return;

    if (gx < 0 || gy < 0 || gx >= AppState.gridWidth || gy >= AppState.gridHeight) return;



    const idx = gy * AppState.gridWidth + gx;

    if (AppState.eyedropperMode) {
        const pixel = AppState.stagedPixelData[idx];
        if (!pixel || pixel.id === 'NONE') return;
        setFillColorFromSample(pixel);
        AppState.eyedropperMode = false;
        AppState.fillMode = true;
        AppState.fillSourceMode = 'palette';
        setActiveEditorTool('brush');
        renderResult(canvas, AppState.stagedPixelData, AppState.gridWidth, AppState.gridHeight, null);
        calculateStats();
        return;
    }



    if (AppState.editor.activeTool === 'color-eraser' && AppState.colorEraseMode) {
        handleColorDeleteClick(idx, canvas);
        return;
    }
    if (AppState.editor.activeTool === 'eraser' && AppState.deleteMode) {

        handleDeleteClick(idx, canvas);

        return;

    }

    if (AppState.fillMode && ['brush', 'bucket'].includes(AppState.editor.activeTool)) {
        const pixel = AppState.stagedPixelData[idx];

        if (!pixel) return;

        if (!AppState.fillColor || !AppState.fillColorId) {

            if (pixel.id === 'NONE') return;

            rememberPaintColor(pixel);

            AppState.fillSourceIndex = idx;

            renderResult(canvas, AppState.stagedPixelData, AppState.gridWidth, AppState.gridHeight, null);

            drawReceiverOutline(canvas, gx, gy);

            calculateStats();

            return;

        }

        if (AppState.editor?.activeTool === 'bucket') {
            const targetId = pixel.id;
            const replacement = { ...AppState.fillColor };
            if (targetId === replacement.id) return;

            const width = AppState.gridWidth;
            const height = AppState.gridHeight;
            const visited = new Set();
            const queue = [idx];
            const indices = [];
            const prevColors = [];

            while (queue.length) {
                const currentIndex = queue.shift();
                if (visited.has(currentIndex)) continue;
                visited.add(currentIndex);

                const currentPixel = AppState.stagedPixelData[currentIndex];
                if (!currentPixel || currentPixel.id !== targetId) continue;

                indices.push(currentIndex);
                prevColors.push({ ...currentPixel });
                const x = currentIndex % width;
                const y = Math.floor(currentIndex / width);
                if (x > 0) queue.push(currentIndex - 1);
                if (x < width - 1) queue.push(currentIndex + 1);
                if (y > 0) queue.push(currentIndex - width);
                if (y < height - 1) queue.push(currentIndex + width);
            }

            if (!indices.length) return;
            indices.forEach((currentIndex) => {
                AppState.stagedPixelData[currentIndex] = { ...replacement };
            });
            recordPixelAction({ indices, prevColors, nextColor: replacement });
            renderResult(canvas, AppState.stagedPixelData, AppState.gridWidth, AppState.gridHeight, null);
            calculateStats();
            updateAdjustUndoButton();
            return;
        }

        if (pixel.id === AppState.fillColorId) return;

        recordPixelAction({

            index: idx,

            prevColor: { ...pixel },

            nextColor: { ...AppState.fillColor }

        });

        AppState.stagedPixelData[idx] = { ...AppState.fillColor };

        renderResult(canvas, AppState.stagedPixelData, AppState.gridWidth, AppState.gridHeight, null);

        if (AppState.fillSourceIndex !== null) {

            const fillX = AppState.fillSourceIndex % AppState.gridWidth;

            const fillY = Math.floor(AppState.fillSourceIndex / AppState.gridWidth);

            drawReceiverOutline(canvas, fillX, fillY);

        }

        calculateStats();

        updateAdjustUndoButton();

        return;

    }



    if (AppState.editor.activeTool === 'area-erase' && AppState.clearBaseMode) {

        handleAreaDeleteClick(idx, canvas);

        return;

    }

    if (AppState.editor.activeTool === 'edge' && AppState.edgeSelectionMode) {

        if (!AppState.selectedEdgeBeadsIndices.includes(idx)) {
            window.alert('请点击高亮的边缘豆子，使用当前颜色为整圈边框上色。');
            return;
        }
        const color = AppState.paintColor;
        if (!color || color.id === 'NONE') return;
        const newColor = { ...color };
        const prevEntries = [];



        for (const edgeIdx of AppState.selectedEdgeBeadsIndices) {

            const prev = AppState.stagedPixelData[edgeIdx];

            if (prev && prev.id !== 'NONE' && prev.id !== newColor.id) {

                prevEntries.push({ index: edgeIdx, prevColor: { ...prev } });

                AppState.stagedPixelData[edgeIdx] = { ...newColor };

            }

        }



        if (prevEntries.length > 0) {

            recordPixelAction({

                indices: prevEntries.map(p => p.index),

                prevColors: prevEntries.map(p => p.prevColor),

                nextColor: newColor

            });

        }



        renderResult(canvas, AppState.stagedPixelData, AppState.gridWidth, AppState.gridHeight, null);

        calculateStats();

        updateAdjustUndoButton();

        return;

    }



    if (AppState.editMode === 'adjust' && AppState.batchReplace.active && AppState.batchReplace.mode === 'from_canvas') {

        const donor = AppState.stagedPixelData[idx];

        if (!donor || donor.id === 'NONE') return;

        const palette = getCurrentPalette();

        const target = palette.find(p => p.id === donor.id) || donor;

        const fromPalette = AppState.batchReplace.origin === 'palette';
        performBatchReplace(AppState.batchReplace.sourceColorId, target);
        resetBatchReplaceState();
        if (fromPalette) {
            AppState.highlightedColorId = null;
            restorePaletteToolSession();
        }

        return;

    }



    if (AppState.editMode === 'adjust' && !AppState.batchReplace.active) {

        if (AppState.adjustPhase === 'waiting_receiver') {

            const pixel = AppState.stagedPixelData[idx];

            if (!pixel || pixel.id === 'NONE') return;

            AppState.receiverIndex = idx;

            AppState.adjustPhase = 'waiting_donor';

            renderResult(canvas, AppState.stagedPixelData, AppState.gridWidth, AppState.gridHeight, null);

            drawReceiverOutline(canvas, gx, gy);

            return;

        }



        if (AppState.adjustPhase === 'waiting_donor') {

            const donor = AppState.stagedPixelData[idx];

            if (!donor || donor.id === 'NONE') {

                AppState.adjustPhase = 'waiting_receiver';

                AppState.receiverIndex = null;

                renderResult(canvas, AppState.stagedPixelData, AppState.gridWidth, AppState.gridHeight, null);

                return;

            }



            const receiverPixel = AppState.stagedPixelData[AppState.receiverIndex];

            if (!receiverPixel) {

                AppState.adjustPhase = 'waiting_receiver';

                return;

            }



            const prevColor = { id: receiverPixel.id, r: receiverPixel.r, g: receiverPixel.g, b: receiverPixel.b };

            const newColor = { id: donor.id, r: donor.r, g: donor.g, b: donor.b };

            AppState.stagedPixelData[AppState.receiverIndex] = { ...newColor };

            recordPixelAction({ index: AppState.receiverIndex, prevColor, nextColor: newColor });

            AppState.adjustPhase = 'waiting_receiver';

            AppState.receiverIndex = null;

            renderResult(canvas, AppState.stagedPixelData, AppState.gridWidth, AppState.gridHeight, null);

            calculateStats();

            updateAdjustUndoButton();

        }

    }

}

export function startFillSelection(e) {
    if (Date.now() < AppState.paletteDismissClickUntil) return false;
    if (AppState.editor?.activeTool === 'pan') return false;
    if (e.touches && e.touches.length >= 2) return false;
    if (AppState.editor?.activeTool === 'bucket') return false;
    AppState.eraserClickSuppressedUntil = 0;
    if (AppState.editor.activeTool === 'eraser') {
        if (e.target && e.target !== document.getElementById('result-canvas')) return false;
        if (e.button !== undefined && e.button !== 0) return false;
        const hit = getGridHitFromEvent(e);
        return hit ? startEraserStroke(hit.idx, document.getElementById('result-canvas')) : false;
    }
    if (AppState.clearBaseMode || AppState.colorEraseMode) return false;
    if (AppState.editor.activeTool !== 'brush' || !AppState.fillMode || !AppState.fillColor) return false;
    if (e.button !== undefined && e.button !== 0) return false;
    const canvas = document.getElementById('result-canvas');
    const container = document.getElementById('result-container');
    if (e.target && e.target !== canvas && e.target !== container) return false;
    const hit = getBrushHit(e);
    if (!hit) return false;
    AppState.paintStroke = { indices: [], prevColors: [], seen: new Set(), zoomBefore: { ...AppState.zoomState } };
    paintStrokeAtHit(hit);
    return true;
}

function getBrushHit(event) {
    const container = document.getElementById('result-container');
    const point = event.touches?.[0] || event.changedTouches?.[0] || event;
    if (container) {
        const rect = container.getBoundingClientRect();
        if (point.clientX < rect.left || point.clientX >= rect.right || point.clientY < rect.top || point.clientY >= rect.bottom) return null;
    }
    return getGridHitFromEvent(event, true);
}

function renderBrushResult(canvas) {
    const before = canvas.getBoundingClientRect();
    const minX = AppState.renderedMinX || 0, minY = AppState.renderedMinY || 0;
    renderResult(canvas, AppState.stagedPixelData, AppState.gridWidth, AppState.gridHeight, null);
    const after = canvas.getBoundingClientRect();
    // A growing content box must not move existing beads underneath the pointer.
    AppState.zoomState.x -= after.left - before.left + (minX - AppState.renderedMinX) * 30 * AppState.zoomState.scale;
    AppState.zoomState.y -= after.top - before.top + (minY - AppState.renderedMinY) * 30 * AppState.zoomState.scale;
    updateResultTransform(canvas, AppState.zoomState, document.getElementById('zoom-reset-btn'));
}

function paintStrokeAtHit(hit) {
    const expanded = expandBrushGrid(hit.gx, hit.gy);
    if (!expanded) {
        if (!AppState.paintStroke.limitReported) window.alert('为避免大图占用过多内存，图纸扩展暂限每边 512 格。');
        AppState.paintStroke.limitReported = true;
        return;
    }
    paintStrokeCell(expanded.idx);
}

function paintStrokeCell(index) {
    const stroke = AppState.paintStroke;
    const current = AppState.stagedPixelData?.[index];
    if (!stroke || !current || stroke.seen.has(index)) return;
    const nextColor = AppState.fillColor;
    if (!nextColor || current.id === nextColor.id) return;
    stroke.seen.add(index);
    stroke.indices.push(index);
    stroke.prevColors.push({ ...current });
    AppState.stagedPixelData[index] = { ...nextColor };
    const canvas = document.getElementById('result-canvas');
    renderBrushResult(canvas);
}

export function moveFillSelection(e) {
    if (e.touches && e.touches.length >= 2) return false;
    const previewCanvas = document.getElementById('result-canvas');
    const eraseHit = !AppState.eraserStroke && !AppState.paintStroke && e.target && e.target !== previewCanvas
        ? null : getGridHitFromEvent(e);
    if (AppState.eraserStroke) {
        if (!eraseHit) { AppState.eraserStroke.lastIndex = null; return true; }
        if (AppState.eraserStroke.lastIndex === null) AppState.eraserStroke.lastIndex = eraseHit.idx;
        return moveEraserStroke(eraseHit.idx, document.getElementById('result-canvas'));
    }
    updateEraserHover(eraseHit?.idx, document.getElementById('result-canvas'));
    if (!AppState.paintStroke) return false;
    const hit = getBrushHit(e);
    if (!hit) return false;
    paintStrokeAtHit(hit);
    return true;
}

export function cancelFillSelection() {
    const wasPainting = Boolean(AppState.paintStroke);
    const stroke = AppState.paintStroke || AppState.eraserStroke;
    if (!stroke) return false;

    AppState.paintStroke = null;
    AppState.eraserStroke = null;
    if (stroke.gridBefore) restoreBrushGrid(stroke.gridBefore);
    else for (const [position, index] of stroke.indices.entries()) {
        AppState.stagedPixelData[index] = stroke.prevColors[position];
    }
    const canvas = document.getElementById('result-canvas');
    if (wasPainting && stroke.zoomBefore) {
        Object.assign(AppState.zoomState, stroke.zoomBefore);
        renderResult(canvas, AppState.stagedPixelData, AppState.gridWidth, AppState.gridHeight, AppState.highlightedColorId);
        updateResultTransform(canvas, AppState.zoomState, document.getElementById('zoom-reset-btn'));
    } else if (wasPainting) renderBrushResult(canvas);
    else renderResult(canvas, AppState.stagedPixelData, AppState.gridWidth, AppState.gridHeight, AppState.highlightedColorId);
    return true;
}

export function endFillSelection() {
    if (AppState.eraserStroke) return endEraserStroke(document.getElementById('result-canvas'));
    const stroke = AppState.paintStroke;
    if (!stroke) return false;
    AppState.paintStroke = null;
    if (!stroke.indices.length) return false;
    recordPixelAction(stroke.gridBefore ? { beforeGrid: stroke.gridBefore, afterGrid: captureBrushGrid() } : {
        indices: stroke.indices,
        prevColors: stroke.prevColors,
        nextColor: { ...AppState.fillColor }
    });
    calculateStats();
    updateAdjustUndoButton();
    return true;
}



export function adjustUndo() {
    if (!AppState.editor.undoStack.length) return;
    undoGlobalEditorOperation();

    const canvas = document.getElementById('result-canvas');

    renderResult(canvas, AppState.stagedPixelData, AppState.gridWidth, AppState.gridHeight, null);

    calculateStats();

    updateAdjustUndoButton();

}

export function adjustRedo() {
    if (!AppState.editor.redoStack.length) return;
    redoGlobalEditorOperation();
    const canvas = document.getElementById('result-canvas');
    renderResult(canvas, AppState.stagedPixelData, AppState.gridWidth, AppState.gridHeight, null);
    calculateStats();
    updateAdjustUndoButton();
}



export function adjustCancel() {

    if (AppState.editMode !== 'adjust' && AppState.editMode !== 'delete') return;

    if (AppState.editor.originalPixelData) {
        AppState.stagedPixelData = deepClonePixels(AppState.editor.originalPixelData);
        AppState.gridWidth = AppState.editor.originalGridWidth || AppState.gridWidth;
        AppState.gridHeight = AppState.editor.originalGridHeight || AppState.gridHeight;
        AppState.generatedPixelData = deepClonePixels(AppState.editor.originalGeneratedPixelData);
    }
    exitAdjustLikeMode(true);
    resetGlobalEditorSession();

}



export function adjustApply() {

    if (AppState.editMode !== 'adjust' && AppState.editMode !== 'delete') return;

    exitAdjustLikeMode(true);
    resetGlobalEditorSession();

}
