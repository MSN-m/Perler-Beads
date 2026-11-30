/**
 * 拼豆图纸生成器 - UI 与页面流程
 */
import { AppState } from './state.js';
import { createPatternPreviewZoom } from './features/pattern-preview-zoom.js';
import { beginMobileLoading, isMobileLoadingActive } from './features/mobile-loading.js?v=20261116-mobile-loading';
import { IMAGE_ADJUSTMENT_KEYS, normalizeImageAdjustments, applyImageAdjustments } from './features/image-adjustments.js';
import { syncWorkbenchRename } from './features/pattern-rename.js';
import { buildDraftWithVersions, unpackDraftVersion } from './features/draft-versions.js';
import { renderWorkbenchHistory, getCurrentPatternHistory } from './features/history-modal.js';
import { hidePickerColorPreview } from './features/tooltips.js';
import { captureRecentColors, animateRecentColors } from './features/recent-color-motion.js';
import { getColorSelectionSnapshot, resetPatternColorSelection, openPaletteToolSession, restorePaletteToolSession, setActiveEditorTool } from './editor.js';
import { removeBackground, cleanTinyFragments, generatePatternData, generatePatternDataOriginal, generatePixelArtData, samplePixelArtGrid, applyPixelArtPreset, generateAlignedPixelArtData, generateDominantPixelArtData, detectPixelArtFeatures, mapPixelArtToBeads } from './processor.js';
import { renderFixedRuler } from './features/fixed-ruler.js';
import { renderResult, updateResultTransform, getResetZoomState } from './renderer.js';
import { PALETTES } from './constants.js';
import { calculateStats, configureEditorActions, deepClonePixels, getCurrentPalette, mirrorEditorHistory, mirrorPixelRows, resetGlobalEditorSession, resetBatchReplaceState, updateAdjustUndoButton } from './editor.js';
import { toggleDeleteMode as _toggleDeleteMode, toggleColorEraseMode as _toggleColorEraseMode } from './features/delete.js';
import { resetZoom as _resetZoom } from './features/zoom.js';
import { toggleEdgeAdjustMode as _toggleEdgeAdjustMode } from './features/edge.js';
import {
    refreshQualityIssues,
    openQualityCheckModal as _openQualityCheckModal,
    refreshQualityOverlay as _refreshQualityOverlay
} from './features/quality.js';
import {
    enterEditSession as _enterEditSession,
    toggleFillMode as _toggleFillMode,
    toggleClearBaseMode as _toggleClearBaseMode,
    selectPaletteFillColor as _selectPaletteFillColor,
    handleResultCanvasClickForAdjust as _handleResultCanvasClickForAdjust,
    handleOriginalFillPick as _handleOriginalFillPick,
    activateEyedropper as _activateEyedropper,
    startWorkbenchCompareDrag as _startWorkbenchCompareDrag,
    moveWorkbenchCompareDrag as _moveWorkbenchCompareDrag,
    endWorkbenchCompareDrag as _endWorkbenchCompareDrag,
    startFillSelection as _startFillSelection,
    moveFillSelection as _moveFillSelection,
    endFillSelection as _endFillSelection,
    adjustUndo as _adjustUndo,
    adjustRedo as _adjustRedo,
    adjustCancel as _adjustCancel,
    startPaletteBatchReplace as _startPaletteBatchReplace,
} from './features/adjust.js';
configureEditorActions({
    enterColorReplaceMode: _enterEditSession,
    updateWorkbenchUI
});

export {
    _toggleDeleteMode as toggleDeleteMode,
    _toggleColorEraseMode as toggleColorEraseMode,
    _resetZoom as resetZoom,
    _toggleEdgeAdjustMode as toggleEdgeAdjustMode,
    _toggleFillMode as toggleFillMode,
    _toggleClearBaseMode as toggleClearBaseMode,
    _selectPaletteFillColor as selectPaletteFillColor,
    _handleResultCanvasClickForAdjust as handleResultCanvasClickForAdjust,
    _handleOriginalFillPick as handleOriginalFillPick,
    _activateEyedropper as activateEyedropper,
    _startWorkbenchCompareDrag as startWorkbenchCompareDrag,
    _moveWorkbenchCompareDrag as moveWorkbenchCompareDrag,
    _endWorkbenchCompareDrag as endWorkbenchCompareDrag,
    _startFillSelection as startFillSelection,
    _moveFillSelection as moveFillSelection,
    _endFillSelection as endFillSelection,
    _adjustUndo as adjustUndo,
    _adjustRedo as adjustRedo,
    _adjustCancel as adjustCancel,
    _openQualityCheckModal as openQualityCheckModal,
    _refreshQualityOverlay as refreshQualityOverlay
};

function isWorkbenchLayout() {
    return document.body.dataset.layout === 'workbench';
}

function isWorkbenchTabletLayout() {
    const width = window.innerWidth;
    const isTouchTablet = width <= 1180 && window.matchMedia?.('(pointer: coarse)').matches;
    return width >= 768 && (width < 1024 || isTouchTablet);
}

function isWorkbenchMobileLayout() {
    return window.innerWidth < 768;
}

function getWorkbenchViewportMode() {
    if (isWorkbenchMobileLayout()) return 'mobile';
    if (isWorkbenchTabletLayout()) return 'tablet';
    return 'desktop';
}

function ensureWorkbenchShell(layout, viewportMode) {
    if (!layout) return null;
    const shellModes = ['desktop', 'tablet', 'mobile'];
    for (const mode of shellModes) {
        if (document.getElementById(`workbench-${mode}-shell`)) continue;
        const shell = document.createElement('div');
        shell.id = `workbench-${mode}-shell`;
        shell.className = 'workbench-shell';
        shell.dataset.workbenchShell = mode;
        layout.appendChild(shell);
    }

    const activeShell = document.getElementById(`workbench-${viewportMode}-shell`);
    for (const mode of shellModes) {
        const shell = document.getElementById(`workbench-${mode}-shell`);
        if (!shell) continue;
        const active = mode === viewportMode;
        shell.classList.toggle('is-active', active);
        shell.hidden = !active;
    }
    return activeShell;
}

function mountWorkbenchSharedNodes(activeShell) {
    if (!activeShell) return;
    ['workbench-top-actions', 'workbench-stage', 'workbench-side-panel'].forEach((id) => {
        const node = document.getElementById(id);
        if (node && node.parentElement !== activeShell) activeShell.appendChild(node);
    });
}

function setHidden(id, hidden) {
    const el = document.getElementById(id);
    if (!el) return;
    el.classList.toggle('hidden', hidden);
}

function setText(id, text) {
    const el = document.getElementById(id);
    if (!el) return;
    el.textContent = text;
}

function getBrandLabel(brand) {
    return {
        mard: 'MARD',
        perler: 'Perler',
        hama: 'Hama',
        artkal: 'Artkal'
    }[brand] || String(brand || '').toUpperCase();
}

function syncBrandControls() {
    const brandSelect = document.getElementById('brand-select');
    const mardSetSelect = document.getElementById('mard-set-select');
    const mardSetContainer = document.getElementById('mard-set-container');
    if (brandSelect) brandSelect.value = AppState.brand;
    if (mardSetSelect) mardSetSelect.value = String(AppState.mardSet);
    if (mardSetContainer) mardSetContainer.classList.toggle('hidden', AppState.brand !== 'mard');
}

let mobileUploadTab = 'pattern';
const mobileUploadCropHistory = [];
let mobileUploadLongEdge = 40;
let mobileUploadColorLimit = 4;
let previewMobileColorLimit = null;
let mobilePatternPreviewCache = null;
let mobileUploadGridApplied = false;
let mobileUploadInitialBrand = null;
let mobileSourcePreview = null;

export function resetMobileUploadSettings() {
    mobileUploadTab = 'pattern';
    mobileUploadCropHistory.length = 0;
    mobileUploadLongEdge = 40;
    mobileUploadColorLimit = 4;
    previewMobileColorLimit = null;
    clearMobilePatternPreviewCache();
    mobileUploadGridApplied = false;
    mobileSourcePreview = null;
    mobileUploadInitialBrand = { brand: AppState.brand, mardSet: AppState.mardSet };
}

function isMobileUploadSetup() {
    return isWorkbenchMobileLayout() && Boolean(AppState.image) && !hasWorkbenchPattern();
}

function getMobileCropBounds() {
    return mobileUploadCropHistory[mobileUploadCropHistory.length - 1] || getDefaultCropRect();
}

function isPendingMobileCrop(rect, bounds) {
    return rect.x !== bounds.x || rect.y !== bounds.y || rect.width !== bounds.width || rect.height !== bounds.height;
}

function updateMobileCropTools() {
    const pending = isPendingMobileCrop(ensureCropRect(), getMobileCropBounds());
    document.getElementById('mobile-upload-crop-confirm').disabled = !pending;
    document.getElementById('mobile-upload-crop-cancel').disabled = !pending;
    document.getElementById('mobile-upload-crop-undo').disabled = !mobileUploadCropHistory.length;
}

function getMobileUploadSize(longEdge, ratio = getActiveSourceRatio()) {
    return ratio >= 1
        ? { width: longEdge, height: Math.max(1, Math.round(longEdge / ratio)) }
        : { width: Math.max(1, Math.round(longEdge * ratio)), height: longEdge };
}

function renderMobileUploadSizes() {
    const ratio = getActiveSourceRatio();
    for (const button of document.querySelectorAll('[data-upload-size]')) {
        const longEdge = Number(button.dataset.uploadSize);
        const { width, height } = getMobileUploadSize(longEdge, ratio);
        button.textContent = `${width}×${height}`;
        button.setAttribute('aria-pressed', String(longEdge === mobileUploadLongEdge));
    }
}

function renderMobileUploadControls(active) {
    for (const id of ['mobile-upload-title', 'mobile-upload-crop-tools', 'mobile-upload-tabs', 'mobile-upload-actions']) {
        const element = document.getElementById(id);
        if (element) element.hidden = !active;
    }
    const patternSettings = document.getElementById('mobile-upload-pattern-settings');
    if (patternSettings) patternSettings.hidden = !active || mobileUploadTab !== 'pattern';
    if (!active) {
        const exitDialog = document.getElementById('mobile-upload-exit-dialog');
        if (exitDialog?.open) exitDialog.close();
        return;
    }
    updateMobileCropTools();
    setHidden('image-adjustments-panel', mobileUploadTab !== 'image');
    for (const button of document.querySelectorAll('[data-upload-tab]')) {
        button.setAttribute('aria-pressed', String(button.dataset.uploadTab === mobileUploadTab));
    }
    for (const button of document.querySelectorAll('[data-upload-colors]')) {
        button.setAttribute('aria-pressed', String(Number(button.dataset.uploadColors) === mobileUploadColorLimit));
    }
    const name = String(AppState.patternName || '').trim();
    setText('mobile-upload-name-value', name || '未命名图纸');
    document.getElementById('mobile-upload-name')?.classList.toggle('is-placeholder', !name);
    setText('mobile-upload-brand-value', AppState.brand === 'mard' ? `MARD–${AppState.mardSet}色` : getBrandLabel(AppState.brand));
    renderMobileUploadSizes();
}

export function installMobileUploadControls() {
    const tabs = document.getElementById('mobile-upload-tabs');
    const settings = document.getElementById('mobile-upload-pattern-settings');
    const exitDialog = document.getElementById('mobile-upload-exit-dialog');
    if (!tabs || !settings || !exitDialog) return;

    tabs.addEventListener('click', event => {
        const tab = event.target.closest('[data-upload-tab]');
        if (!tab) return;
        mobileUploadTab = tab.dataset.uploadTab;
        renderMobileUploadControls(true);
    });
    settings.addEventListener('click', event => {
        const size = event.target.closest('[data-upload-size]');
        const colors = event.target.closest('[data-upload-colors]');
        if (size) {
            mobileUploadLongEdge = Number(size.dataset.uploadSize);
            updateGridDimensions();
        }
        if (colors) {
            mobileUploadColorLimit = Number(colors.dataset.uploadColors);
            renderMobileUploadControls(true);
        }
    });
    document.getElementById('mobile-upload-name').addEventListener('click', () => openMobileSettingsModal('name'));
    document.getElementById('mobile-upload-brand').addEventListener('click', () => openMobileSettingsModal('scheme'));
    document.getElementById('mobile-upload-preview').addEventListener('click', handleGeneratePattern);
    document.getElementById('mobile-upload-crop-confirm').addEventListener('click', () => {
        if (!isMobileUploadSetup()) return;
        const rect = ensureCropRect();
        if (!isPendingMobileCrop(rect, getMobileCropBounds())) return;
        mobileUploadCropHistory.push(rect);
        stopCropInteraction();
        updateGridDimensions();
    });
    document.getElementById('mobile-upload-crop-undo').addEventListener('click', () => {
        if (!isMobileUploadSetup() || !mobileUploadCropHistory.length) return;
        mobileUploadCropHistory.pop();
        restoreMobileCropBounds();
    });
    document.getElementById('mobile-upload-crop-cancel').addEventListener('click', () => {
        if (isMobileUploadSetup()) restoreMobileCropBounds();
    });
    document.getElementById('mobile-upload-back').addEventListener('click', () => {
        if (isMobileUploadSetup() && !exitDialog.open) exitDialog.showModal();
    });
    document.getElementById('mobile-upload-discard').addEventListener('click', event => {
        event.preventDefault();
        exitDialog.close();
        if (!isMobileUploadSetup()) return;
        AppState.mobileSettingsModal = null;
        AppState.patternPreviewPixelGridDetection = null;
        AppState.patternPreviewLooksLikePixelArt = false;
        if (mobileUploadInitialBrand) Object.assign(AppState, mobileUploadInitialBrand);
        resetMobileUploadSettings();
        exitWorkbenchToUpload();
        const preview = document.getElementById('workbench-source-preview');
        if (preview) preview.width = preview.height = 0;
    });
}

function syncMobileColorLimitDisplay() {
    if (!isWorkbenchMobileLayout()) return;
    const display = document.getElementById('max-colors-display');
    const toggle = document.getElementById('color-limit-toggle');
    const header = toggle?.closest('.flex.justify-between.items-center');
    const title = header?.querySelector('label.text-sm.font-bold');
    if (!display || !header || !title || display.parentElement === header) return;
    title.insertAdjacentElement('afterend', display);
}

function renderMobileSettingsModal() {
    const modal = document.getElementById('mobile-settings-modal');
    if (!modal) return;
    const isOpen = isWorkbenchMobileLayout() && Boolean(AppState.mobileSettingsModal);
    modal.classList.toggle('hidden', !isOpen);
    modal.classList.toggle('flex', isOpen);
    document.getElementById('mobile-name-panel')?.classList.toggle('hidden', AppState.mobileSettingsModal !== 'name');
    document.getElementById('mobile-scheme-panel')?.classList.toggle('hidden', AppState.mobileSettingsModal !== 'scheme');

    const nameInput = document.getElementById('mobile-pattern-name-input');
    if (nameInput && document.activeElement !== nameInput) {
        nameInput.value = AppState.patternName || '';
    }

    const brandOptions = document.getElementById('mobile-brand-options');
    if (brandOptions) {
        const brands = ['mard', 'perler', 'hama', 'artkal'];
        brandOptions.innerHTML = brands.map((brand) => {
            const disabled = brand !== 'mard';
            const active = AppState.brand === brand;
            const appearance = active && !disabled ? 'bg-gray-900 text-white border-gray-900' : 'bg-gray-50 text-gray-700 border-gray-100';
            return `<button type="button" data-mobile-brand="${brand}" aria-pressed="${active}" ${disabled ? 'disabled' : ''} class="py-3 rounded-2xl text-sm font-bold border ${appearance}">${getBrandLabel(brand)}</button>`;
        }).join('');
    }

    const setWrap = document.getElementById('mobile-mard-set-options-wrap');
    if (setWrap) setWrap.classList.toggle('hidden', AppState.brand !== 'mard');
    const setOptions = document.getElementById('mobile-mard-set-options');
    if (setOptions) {
        const sets = [264, 221, 216, 144, 120, 96, 72, 48, 24];
        setOptions.innerHTML = sets.map((set) => {
            const active = Number(AppState.mardSet) === set;
            return `<button type="button" data-mobile-mard-set="${set}" class="py-3 rounded-2xl text-sm font-bold border ${active ? 'bg-primary text-white border-primary' : 'bg-gray-50 text-gray-700 border-gray-100'}">${set}色</button>`;
        }).join('');
    }
}

export function openMobileSettingsModal(type) {
    if (!isWorkbenchMobileLayout() || !['name', 'scheme'].includes(type)) return false;
    AppState.mobileSettingsModal = type;
    updateWorkbenchUI();
    if (type === 'name') {
        window.setTimeout(() => document.getElementById('mobile-pattern-name-input')?.focus(), 30);
    }
    return true;
}

export function closeMobileSettingsModal() {
    AppState.mobileSettingsModal = null;
    updateWorkbenchUI();
}

export function applyMobilePatternName() {
    const input = document.getElementById('mobile-pattern-name-input');
    AppState.patternName = input?.value || '';
    closeMobileSettingsModal();
}

export function selectMobileBrand(brand) {
    if (brand !== 'mard') return;
    AppState.brand = brand;
    syncBrandControls();
    updateWorkbenchUI();
}

export function selectMobileMardSet(value) {
    const nextValue = Number(value);
    if (!Number.isFinite(nextValue)) return;
    AppState.mardSet = nextValue;
    syncBrandControls();
    updateWorkbenchUI();
}

const WORKBENCH_CURSORS = {
    bucket: `url("${new URL('../assets/cursors/figma/bucket-cursor.svg?v=mirror-1', import.meta.url).href}") 21 20, crosshair`,
    eyedropper: `url("${new URL('../assets/cursors/figma/eyedropper-cursor.svg?v=landing-ring-1', import.meta.url).href}") 7 22, crosshair`,
    brush: `url("${new URL('../assets/cursors/figma/brush-cursor.svg?v=landing-ring-3', import.meta.url).href}") 7 21, crosshair`,
    eraser: `url("${new URL('../assets/cursors/figma/eraser-cursor.svg?v=landing-ring-1', import.meta.url).href}") 8 21, crosshair`,
    pan: `url("${new URL('../assets/cursors/figma/pan-cursor.svg', import.meta.url).href}") 14 14, grab`,
    grabbing: `url("${new URL('../assets/cursors/figma/grabbing-cursor.svg', import.meta.url).href}") 14 14, grabbing`,
    crosshair: `url("${new URL('../assets/cursors/figma/crosshair-cursor.svg', import.meta.url).href}") 14 14, crosshair`,
    default: `url("${new URL('../assets/cursors/figma/default-cursor.svg', import.meta.url).href}") 7 6, default`,
};

const DEFAULT_PATTERN_PREVIEW_STYLE = 'original';

const PATTERN_PREVIEW_STYLES = {
    original: {
        label: '原图',
        contrast: 0,
        sharpen: 0,
        dominant: 50,
        precisionMode: 'high',
        colorMatchMode: 'deltae',
        dithering: true
    },
    cartoon: {
        label: '卡通',
        contrast: 32,
        sharpen: 80,
        dominant: 88,
        precisionMode: 'high',
        colorMatchMode: 'deltae',
        dithering: false
    },
    photo: {
        label: '照片',
        contrast: 4,
        sharpen: 8,
        dominant: 22,
        precisionMode: 'high',
        colorMatchMode: 'deltae',
        dithering: true
    },
    pixel: {
        label: '像素画',
        contrast: 0,
        sharpen: 0,
        dominant: 0,
        precisionMode: 'high',
        colorMatchMode: 'deltae',
        dithering: false
    }
};

function setCursor(id, cursor) {
    const el = document.getElementById(id);
    if (!el) return;
    el.style.cursor = cursor || '';
}

function getResultCanvasCursor() {
    if (!hasWorkbenchPattern()) return WORKBENCH_CURSORS.default;
    if (AppState.editor?.activeTool === 'pan') return AppState.zoomState?.isDragging ? WORKBENCH_CURSORS.grabbing : WORKBENCH_CURSORS.pan;
    if (AppState.workbenchViewportMode === 'desktop' && AppState.editor?.activeTool === 'eyedropper') return WORKBENCH_CURSORS.eyedropper;
    if (['color-eraser', 'area-erase', 'bucket'].includes(AppState.editor?.activeTool)) return WORKBENCH_CURSORS.crosshair;
    if (AppState.deleteMode || AppState.clearBaseMode) return WORKBENCH_CURSORS.eraser;
    if (AppState.fillMode) {
        if (AppState.fillColor) return AppState.editor?.activeTool === 'bucket' ? WORKBENCH_CURSORS.bucket : WORKBENCH_CURSORS.brush;
        return WORKBENCH_CURSORS.eyedropper;
    }
    if (AppState.edgeSelectionMode) return WORKBENCH_CURSORS.crosshair;
    if (AppState.editMode === 'adjust') return WORKBENCH_CURSORS.eyedropper;
    return WORKBENCH_CURSORS.default;
}

function updateWorkbenchCursors(compareVisible = false) {
    setCursor('result-canvas', getResultCanvasCursor());
    const originalPickerActive = (AppState.fillMode || AppState.eyedropperMode) && compareVisible;
    const compareCursor = AppState.comparePreviewDragging
        ? WORKBENCH_CURSORS.grabbing
        : originalPickerActive
            ? WORKBENCH_CURSORS.eyedropper
            : '';
    setCursor('compare-source-frame', compareCursor);
    setCursor('compare-source-preview', compareCursor);
    setCursor('source-canvas', AppState.isBgRemoving ? WORKBENCH_CURSORS.eraser : '');
}

function getWorkbenchSettingsSummary() {
    const brandLabels = {
        mard: 'MARD',
        perler: 'Perler',
        hama: 'Hama',
        artkal: 'Artkal'
    };
    const brand = brandLabels[AppState.brand] || AppState.brand.toUpperCase();
    const setText = AppState.brand === 'mard' ? ` ${AppState.mardSet}色` : '';
    const colorLimitToggle = document.getElementById('color-limit-toggle');
    const maxColorsSlider = document.getElementById('max-colors-slider');
    const colorLimitText = colorLimitToggle && colorLimitToggle.checked
        ? `最多${maxColorsSlider ? maxColorsSlider.value : 20}色`
        : '不限颜色';
    const gridWidth = AppState.pendingGridWidth || AppState.gridWidth;
    const gridHeight = AppState.pendingGridHeight || AppState.gridHeight;
    return `${gridWidth}x${gridHeight} · ${brand}${setText} · ${colorLimitText}`;
}

function getPaletteTitle() {
    if (AppState.brand === 'mard') return `MARD ${AppState.mardSet} 色`;
    return (AppState.brand || 'perler').toUpperCase();
}

function getPaletteTextColor(color) {
    const yiq = ((color.r * 299) + (color.g * 587) + (color.b * 114)) / 1000;
    return yiq >= 145 ? '#111827' : '#ffffff';
}

function getPaletteGroupKey(color) {
    const id = String(color.id || '').trim();
    const match = id.match(/[A-Za-z]/);
    return match ? match[0].toUpperCase() : '#';
}

function getPaletteColorButtonHtml(color) {
    const selected = String(AppState.highlightedColorId || '') === String(color.id);
    const viewport = getWorkbenchViewportMode();
    if (viewport === 'mobile') {
        const actions = [['select', '取色', 'pointer'], ['highlight', '查看', 'eye'], ['pick', '替换', 'replace']];
        return `<div class="mobile-palette-row" data-palette-color-id="${color.id}">
            <span class="mobile-palette-color">
                <span class="mobile-palette-dot" style="background:rgb(${color.r},${color.g},${color.b})"></span>
                <strong>${color.id}</strong><span>${color.count}颗</span>
            </span>
            <span class="mobile-palette-actions">${actions.map(([action, label, icon]) =>
                `<button type="button" data-palette-action="${action}" aria-label="${label} ${color.id}"><img src="assets/figma-ui/palette-${icon}.svg" alt="">${label}</button>`
            ).join('')}</span>
        </div>`;
    }
    const textColor = getPaletteTextColor(color);
    if (viewport === 'desktop') {
        return `<button type="button" data-palette-color-id="${color.id}" class="figma-palette-card" title="${color.id} · ${color.count}颗">
            <span class="figma-palette-color-details"><span class="figma-palette-dot" style="background:rgb(${color.r},${color.g},${color.b})"></span><span class="figma-palette-code">${color.id}</span><span class="figma-palette-count">${color.count}颗</span></span>
            <span class="figma-palette-actions"><span role="button" tabindex="0" data-palette-action="secondary" aria-label="选择颜色" class="figma-palette-icon figma-palette-pointer"></span><span role="button" tabindex="0" data-palette-action="highlight" aria-pressed="${selected}" aria-label="高亮颜色" class="figma-palette-icon figma-palette-eye ${selected ? 'is-active' : ''}"></span><span role="button" tabindex="0" data-palette-action="pick" aria-label="替换颜色" class="figma-palette-icon figma-palette-replace"></span></span>
        </button>`;
    }
    return `
        <button type="button" data-palette-color-id="${color.id}"
            class="h-10 flex items-center justify-between gap-2 px-2 rounded-full border ${selected ? 'border-primary ring-2 ring-primary/30' : 'border-transparent'} bg-white text-[11px] font-bold font-mono active:scale-95 transition"
            title="${color.id} · RGB(${color.r}, ${color.g}, ${color.b})"
            style="color: var(--pb-color-deep);">
            <span class="palette-used-color-chip" style="background-color: rgb(${color.r},${color.g},${color.b}); color: ${textColor};"><span>${color.id}</span><span class="opacity-75 font-normal">${color.count ? `(${color.count})` : ''}</span></span>
            <span class="palette-row-actions"><span role="button" tabindex="0" data-palette-action="pick" aria-label="吸色替换"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m19 3 2 2-9.5 9.5-3 1 1-3L19 3Z"/><path d="m14 6 4 4M5 19h4"/></svg></span><span role="button" tabindex="0" data-palette-action="secondary" aria-label="其他颜色操作"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h5v5H5zM14 4h5v5h-5zM5 15h5v5H5zM14 15h5v5h-5z"/><path d="M10 6.5h4M10 17.5h4M6.5 10v5M17.5 10v5"/></svg></span></span>
        </button>
    `;
}

function applyPalettePanelPosition(panel) {
    if (getWorkbenchViewportMode() === 'desktop') {
        positionDesktopPalettePanel(panel);
        return;
    }
    panel.style.position = '';
    const position = AppState.palettePanelPosition;
    if (!position) {
        panel.style.left = '';
        panel.style.top = '';
        panel.style.right = '';
        panel.style.bottom = '';
        panel.style.transform = '';
        return;
    }

    panel.style.left = `${position.x}px`;
    panel.style.top = `${position.y}px`;
    panel.style.right = 'auto';
    panel.style.bottom = 'auto';
    panel.style.transform = 'none';
}

function resetPalettePanelPosition() {
    AppState.palettePanelPosition = null;
    AppState.palettePanelDrag = null;
}

const WORKBENCH_DRAFTS_DB = 'perler_beads_workbench_drafts_db';
const WORKBENCH_DRAFTS_STORE = 'drafts';

function hasWorkbenchPattern() {
    return Array.isArray(AppState.pixelData)
        && AppState.pixelData.length === AppState.gridWidth * AppState.gridHeight
        && AppState.pixelData.length > 0;
}

export function toggleWorkbenchMirror() {
    if (!isWorkbenchLayout() || getWorkbenchViewportMode() !== 'desktop' || !hasWorkbenchPattern()) return;
    if (AppState.paintStroke || AppState.eraserStroke) _endFillSelection();

    const width = AppState.gridWidth;
    const mirrorIndex = (index) => Math.floor(index / width) * width + width - 1 - (index % width);
    AppState.pixelData = mirrorPixelRows(AppState.pixelData, width);
    AppState.stagedPixelData = mirrorPixelRows(AppState.stagedPixelData, width);
    AppState.generatedPixelData = mirrorPixelRows(AppState.generatedPixelData, width);
    const originalWidth = AppState.editor.originalGridWidth || width;
    AppState.editor.originalPixelData = mirrorPixelRows(AppState.editor.originalPixelData, originalWidth);
    AppState.editor.originalGeneratedPixelData = mirrorPixelRows(AppState.editor.originalGeneratedPixelData, originalWidth);
    AppState.batchReplace.nearBaseline = mirrorPixelRows(AppState.batchReplace.nearBaseline, width);
    mirrorEditorHistory(width);

    if (Number.isInteger(AppState.receiverIndex)) AppState.receiverIndex = mirrorIndex(AppState.receiverIndex);
    if (Number.isInteger(AppState.fillSourceIndex)) AppState.fillSourceIndex = mirrorIndex(AppState.fillSourceIndex);
    AppState.selectedEdgeBeadsIndices = AppState.selectedEdgeBeadsIndices.map(mirrorIndex);
    if (AppState.fillSelection) {
        AppState.fillSelection.startX = width - 1 - AppState.fillSelection.startX;
        AppState.fillSelection.endX = width - 1 - AppState.fillSelection.endX;
    }

    AppState.isMirrored = !AppState.isMirrored;
    const canvas = document.getElementById('result-canvas');
    renderResult(canvas, AppState.stagedPixelData || AppState.pixelData, width, AppState.gridHeight, AppState.highlightedColorId);
    calculateStats();
    updateAdjustUndoButton();
    updateWorkbenchUI();
}

let desktopPaletteSortAscending = false;
let mobilePaletteSortAscending = false;

function mountMobilePaletteSheet(mobile) {
    const dialog = document.getElementById('mobile-palette-dialog');
    const used = document.getElementById('palette-panel');
    const all = document.getElementById('all-colors-panel');
    if (!dialog || !used || !all) return;
    if (mobile && used.parentElement !== dialog) {
        all.classList.remove('-translate-x-1/2');
        for (const panel of [used, all]) {
            for (const property of ['position', 'left', 'right', 'top', 'bottom', 'transform']) panel.style.removeProperty(property);
            dialog.append(panel);
        }
    } else if (!mobile && used.parentElement === dialog) {
        if (dialog.open) dialog.close();
        document.getElementById('workbench-stage')?.append(used);
        all.classList.add('-translate-x-1/2');
        dialog.after(all);
    }
}

function syncMobilePaletteSheet(enabled) {
    const dialog = document.getElementById('mobile-palette-dialog');
    if (!dialog) return;
    const open = enabled && (AppState.palettePanelOpen || AppState.allColorsPanelOpen);
    const toggle = document.getElementById('toggle-palette-panel-btn');
    if (enabled) toggle?.setAttribute('aria-expanded', String(open));
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
}

let mobilePaletteNotice;
let mobilePaletteNoticeTimer;

function setMobilePaletteNotice(kind, colorId) {
    clearTimeout(mobilePaletteNoticeTimer);
    mobilePaletteNotice = { kind, colorId: String(colorId), patternId: AppState.colorSelectionPatternId };
    if (kind === 'select') {
        mobilePaletteNoticeTimer = setTimeout(() => {
            mobilePaletteNotice = null;
            syncMobilePaletteHint(AppState.workbenchViewportMode === 'mobile' && AppState.currentStep === 3);
        }, 2400);
    }
}

function isPaletteReplacementPending() {
    return AppState.batchReplace?.active && AppState.batchReplace.origin === 'palette';
}

const mobileToolHints = {
    pan: '拖动 · 单指移动画布',
    eyedropper: '吸管 · 点按图纸取色',
    eraser: '橡皮 · 滑过要擦除的格子',
    'area-erase': '区域擦除 · 点按要擦除的区域',
    'color-eraser': '按颜色擦除 · 点按要擦除的颜色'
};
const mobilePaintToolHints = {
    brush: '画笔',
    bucket: '油漆桶',
    edge: '边框'
};

let mobileToolHintKey;
let mobileToolHintUntil = 0;
let mobileToolHintTimer;

function syncMobilePaletteHint(enabled) {
    const hint = document.getElementById('mobile-palette-hint');
    if (!hint) return;
    const notice = mobilePaletteNotice;
    const isCurrent = notice && notice.patternId === AppState.colorSelectionPatternId;
    const kind = enabled && (isPaletteReplacementPending() ? 'replace' : isCurrent ? notice.kind : null);
    const colorId = kind === 'replace' ? AppState.batchReplace.sourceColorId : notice?.colorId;
    const showNotice = Boolean(kind && (kind !== 'highlight' || AppState.highlightedColorId === colorId)
        && (kind !== 'select' || (AppState.editor.activeTool === 'brush' && AppState.paintColor?.id === colorId)));
    const tool = AppState.editor.activeTool;
    const key = enabled ? JSON.stringify([AppState.colorSelectionPatternId, tool]) : null;
    clearTimeout(mobileToolHintTimer);
    if (key !== mobileToolHintKey && !showNotice) {
        mobileToolHintKey = key;
        mobileToolHintUntil = enabled ? Date.now() + 3000 : 0;
    }
    const remaining = enabled && key === mobileToolHintKey ? Math.max(0, mobileToolHintUntil - Date.now()) : 0;
    if (remaining) {
        const nextTick = remaining % 1000 || 1000;
        mobileToolHintTimer = setTimeout(() => {
            syncMobilePaletteHint(AppState.workbenchViewportMode === 'mobile' && AppState.currentStep === 3 && hasWorkbenchPattern());
        }, nextTick);
    }
    const showCountdown = remaining > 0 && !showNotice;
    const countdown = document.getElementById('mobile-tool-countdown');
    if (countdown) {
        countdown.hidden = !showCountdown;
        if (showCountdown) countdown.textContent = `${Math.ceil(remaining / 1000)}s`;
    }

    const paintTool = mobilePaintToolHints[tool];
    const color = paintTool && AppState.paintColor?.id !== 'NONE' ? AppState.paintColor : null;
    let text = mobileToolHints[tool] || '';
    if (paintTool && !color) text = `${paintTool} · 请先选色`;
    if (color) {
        if (tool === 'brush') text = '画笔 · 滑过要上色的格子';
        if (tool === 'bucket') text = '油漆桶 · 点按填充相连的同色格';
        if (tool === 'edge') text = '边框 · 点按高亮边缘上色';
    }
    if (showNotice) {
        const messages = { select: '已选中', highlight: '已选中所有', replace: '点击颜色替换' };
        text = messages[kind] + colorId;
    } else if (!remaining) {
        text = '';
    }

    hint.hidden = !enabled || !text;
    if (hint.hidden) return;
    const message = document.getElementById('mobile-palette-message');
    if (message.textContent !== text) message.textContent = text;
    const dismiss = document.getElementById('mobile-palette-hint-dismiss');
    dismiss.hidden = !showNotice || kind === 'select';
    dismiss.setAttribute('aria-label', kind === 'replace' ? '取消替换' : '取消高亮');
}

export function dismissMobilePaletteHint() {
    if (getWorkbenchViewportMode() !== 'mobile') return;
    const replacing = isPaletteReplacementPending();
    const viewing = mobilePaletteNotice?.kind === 'highlight'
        && mobilePaletteNotice.patternId === AppState.colorSelectionPatternId
        && AppState.highlightedColorId === mobilePaletteNotice.colorId;
    clearTimeout(mobilePaletteNoticeTimer);
    mobilePaletteNotice = null;
    if (replacing || viewing) {
        AppState.highlightedColorId = null;
        if (replacing) {
            resetBatchReplaceState();
            restorePaletteToolSession();
        }
        const canvas = document.getElementById('result-canvas');
        if (canvas) renderResult(canvas, AppState.stagedPixelData || AppState.pixelData, AppState.gridWidth, AppState.gridHeight, null);
    }
    syncMobilePaletteHint(true);
}


function positionDesktopPalettePanel(panel) {
    const toolbar = document.getElementById('workbench-figma-main-toolbar');
    if (!toolbar) return;
    const rect = toolbar.getBoundingClientRect();
    panel.style.position = 'fixed';
    const position = AppState.palettePanelPosition;
    const panelRect = panel.getBoundingClientRect();
    if (position) {
        position.x = Math.min(Math.max(12, position.x), Math.max(12, window.innerWidth - panelRect.width - 12));
        position.y = Math.min(Math.max(12, position.y), Math.max(12, window.innerHeight - panelRect.height - 12));
    }
    panel.style.left = `${position ? position.x : rect.left + rect.width / 2}px`;
    panel.style.top = `${position ? position.y : Math.max(12, rect.top - 328)}px`;
    panel.style.right = 'auto';
    panel.style.bottom = 'auto';
    panel.style.transform = AppState.palettePanelPosition ? 'none' : 'translateX(-50%)';
}

function bindPaletteTabs(panel) {
    panel.querySelectorAll('[data-palette-view]').forEach((button) => {
        button.onclick = () => {
            AppState.palettePanelOpen = button.dataset.paletteView === 'used';
            AppState.allColorsPanelOpen = !AppState.palettePanelOpen;
            updateWorkbenchUI();
            if (getWorkbenchViewportMode() === 'mobile') {
                const panelId = AppState.palettePanelOpen ? 'palette-panel' : 'all-colors-panel';
                document.getElementById(panelId)?.querySelector('[aria-selected="true"]')?.focus({ preventScroll: true });
            }
        };
    });
}

function renderPalettePanel() {
    if (!isWorkbenchLayout()) return;
    const panel = document.getElementById('palette-panel');
    const grid = document.getElementById('palette-color-grid');
    const summary = document.getElementById('palette-panel-summary');
    const searchInput = document.getElementById('palette-search-input');
    const toggleBtn = document.getElementById('toggle-palette-panel-btn');
    if (!panel || !grid || !summary) return;

    const hasPattern = hasWorkbenchPattern();
    const shouldShow = hasPattern && AppState.palettePanelOpen;
    panel.classList.toggle('hidden', !shouldShow);
    toggleBtn?.classList.toggle('bg-primary/10', shouldShow);
    toggleBtn?.classList.toggle('text-primary', shouldShow);
    toggleBtn?.setAttribute('aria-expanded', String(shouldShow));
    if (!shouldShow) return;
    const mobile = getWorkbenchViewportMode() === 'mobile';
    if (!mobile) applyPalettePanelPosition(panel);
    bindPaletteTabs(panel);

    const query = mobile ? '' : (AppState.palettePanelQuery || '').trim().toLowerCase();
    const source = AppState.stagedPixelData || AppState.pixelData;
    const usedColors = new Map();
    (Array.isArray(source) ? source : []).forEach((pixel) => {
        if (!pixel || pixel.id === 'NONE') return;
        const existing = usedColors.get(String(pixel.id));
        if (existing) existing.count += 1;
        else usedColors.set(String(pixel.id), { ...pixel, count: 1 });
    });
    const desktop = getWorkbenchViewportMode() === 'desktop';
    const ascending = mobile ? mobilePaletteSortAscending : desktop && desktopPaletteSortAscending;
    const palette = [...usedColors.values()].sort((a, b) => (ascending ? a.count - b.count : b.count - a.count) || String(a.id).localeCompare(String(b.id)));
    const filtered = query
        ? palette.filter((color) => String(color.id).toLowerCase().includes(query))
        : palette;

    const totalUsed = palette.reduce((total, color) => total + color.count, 0);
    summary.textContent = `${palette.length}色${desktop ? '·' : ' · '}${totalUsed}颗`;
    const sortButton = document.getElementById('figma-palette-sort');
    if (sortButton) {
        sortButton.querySelector('strong').textContent = ascending ? '少到多' : '多到少';
        sortButton.classList.toggle('is-ascending', ascending);
        sortButton.onclick = () => {
            if (mobile) mobilePaletteSortAscending = !mobilePaletteSortAscending;
            else desktopPaletteSortAscending = !desktopPaletteSortAscending;
            renderPalettePanel();
        };
    }
    if (searchInput && searchInput.value !== AppState.palettePanelQuery) {
        searchInput.value = AppState.palettePanelQuery;
    }

    grid.innerHTML = filtered.length
        ? filtered.map(getPaletteColorButtonHtml).join('')
        : '<p class="col-span-full py-8 text-center text-xs text-gray-400">当前图纸未使用匹配颜色</p>';
}

export function togglePalettePanel() {
    if (!hasWorkbenchPattern()) return;
    if (getWorkbenchViewportMode() === 'desktop') return toggleAllColorsPanel();
    AppState.palettePanelOpen = !AppState.palettePanelOpen;
    if (AppState.palettePanelOpen) AppState.allColorsPanelOpen = false;
    renderPalettePanel();
    renderAllColorsPanel();
}

// The eye highlight is scoped to the open PC palette, not to the next tool.
function clearPaletteHighlight() {
    if (getWorkbenchViewportMode() !== 'desktop' || AppState.highlightedColorId === null) return;
    AppState.highlightedColorId = null;
    const canvas = document.getElementById('result-canvas');
    if (canvas) renderResult(canvas, AppState.stagedPixelData || AppState.pixelData, AppState.gridWidth, AppState.gridHeight, null);
}

export function closePalettePanel({ restoreTool = true } = {}) {
    const wasOpen = AppState.palettePanelOpen;
    if (wasOpen) clearPaletteHighlight();
    AppState.palettePanelOpen = false;
    if (wasOpen && getWorkbenchViewportMode() === 'desktop' && restoreTool) {
        restorePaletteToolSession();
        updateWorkbenchUI();
    }
    AppState.palettePanelDrag = null;
    renderPalettePanel();
}

function getAllColorsButtonHtml(color) {
    const textColor = getPaletteTextColor(color);
    const selected = String(AppState.fillColorId || '') === String(color.id);
    return `<button type="button" data-all-color-id="${color.id}" class="all-colors-swatch ${selected ? 'ring-2 ring-primary ring-offset-2' : ''}" title="${color.id} · RGB(${color.r}, ${color.g}, ${color.b})" style="background-color: rgb(${color.r}, ${color.g}, ${color.b}); color: ${textColor};">${color.id}</button>`;
}

function positionAllColorsPanel(panel, toggleBtn) {
    if (getWorkbenchViewportMode() === 'desktop') {
        positionDesktopPalettePanel(panel);
        return;
    }
    if (!toggleBtn) return;
    const toggleRect = toggleBtn.getBoundingClientRect();
    const gap = 12;
    const panelHeight = panel.getBoundingClientRect().height;
    const centerX = toggleRect.left + toggleRect.width / 2;
    const top = toggleRect.top - panelHeight - gap;
    panel.style.setProperty('position', 'fixed', 'important');
    panel.style.setProperty('left', `${centerX}px`, 'important');
    panel.style.setProperty('right', 'auto', 'important');
    panel.style.setProperty('transform', 'translateX(-50%)', 'important');
    if (top >= 12) {
        panel.style.setProperty('top', `${top}px`, 'important');
        panel.style.setProperty('bottom', 'auto', 'important');
    } else {
        panel.style.setProperty('top', '12px', 'important');
        panel.style.setProperty('bottom', 'auto', 'important');
    }
}

function renderAllColorsPanel() {
    if (!isWorkbenchLayout()) return;
    const panel = document.getElementById('all-colors-panel');
    const grid = document.getElementById('all-colors-grid');
    const summary = document.getElementById('all-colors-panel-summary');
    const searchInput = document.getElementById('all-colors-search-input');
    const toggleBtn = document.getElementById('toggle-all-colors-panel-btn');
    if (!panel || !grid || !summary) return;

    const shouldShow = hasWorkbenchPattern() && AppState.allColorsPanelOpen;
    panel.classList.toggle('hidden', !shouldShow);
    toggleBtn?.classList.toggle('is-active', shouldShow);
    toggleBtn?.setAttribute('aria-expanded', String(shouldShow));
    if (!shouldShow) return;

    const query = (AppState.allColorsPanelQuery || '').trim().toLowerCase();
    const palette = getCurrentPalette().slice().sort((a, b) => String(a.id).localeCompare(String(b.id), undefined, { numeric: getWorkbenchViewportMode() === 'desktop' }));
    const filtered = query
        ? palette.filter((color) => String(color.id).toLowerCase().includes(query))
        : palette;
    summary.textContent = `${getPaletteTitle()} · ${palette.length} 色`;
    if (searchInput && searchInput.value !== AppState.allColorsPanelQuery) {
        searchInput.value = AppState.allColorsPanelQuery;
    }
    const desktop = getWorkbenchViewportMode() === 'desktop';
    bindPaletteTabs(panel);
    if (searchInput) searchInput.placeholder = desktop ? '输入色号搜索' : '搜索色号，例如 C29';
    if (desktop && filtered.length) {
        const groups = new Map();
        filtered.forEach((color) => {
            const key = getPaletteGroupKey(color);
            if (!groups.has(key)) groups.set(key, []);
            groups.get(key).push(color);
        });
        grid.innerHTML = [...groups.entries()].map(([key, colors]) => `<section class="figma-palette-group"><h4>${key}</h4><div>${colors.map(getAllColorsButtonHtml).join('')}</div></section>`).join('');
    } else {
        grid.innerHTML = filtered.length ? filtered.map(getAllColorsButtonHtml).join('') : '<p class="col-span-full py-8 text-center text-xs text-gray-400">未找到匹配颜色</p>';
    }
    const mobile = getWorkbenchViewportMode() === 'mobile';
    if (!mobile) {
        positionAllColorsPanel(panel, toggleBtn);
        requestAnimationFrame(() => {
            if (AppState.allColorsPanelOpen && getWorkbenchViewportMode() !== 'mobile') positionAllColorsPanel(panel, toggleBtn);
        });
    }

    let suppressAllColorsClickUntil = 0;
    grid.querySelectorAll('button[data-all-color-id]').forEach((button) => {
        const selectColor = (event) => {
            event.preventDefault();
            event.stopPropagation();
            handleAllColorsSelect(button.dataset.allColorId);
        };
        button.onpointerdown = mobile ? null : (event) => {
            suppressAllColorsClickUntil = Date.now() + 600;
            selectColor(event);
        };
        button.onclick = (event) => {
            if (Date.now() < suppressAllColorsClickUntil) {
                event.preventDefault();
                event.stopPropagation();
                return;
            }
            selectColor(event);
        };
    });
}

export function toggleAllColorsPanel() {
    if (!hasWorkbenchPattern()) return;
    if (getWorkbenchViewportMode() === 'desktop') {
        const wasOpen = AppState.palettePanelOpen || AppState.allColorsPanelOpen;
        if (!wasOpen && !openPaletteToolSession()) return;
        if (wasOpen) { clearPaletteHighlight(); restorePaletteToolSession(); }
        AppState.palettePanelOpen = !wasOpen;
        AppState.allColorsPanelOpen = false;
        if (!wasOpen) setActiveEditorTool('palette');
        updateWorkbenchUI();
        return;
    }
    AppState.allColorsPanelOpen = !AppState.allColorsPanelOpen;
    if (AppState.allColorsPanelOpen) {
        AppState.palettePanelOpen = false;
        AppState.editor.activeTool = 'palette';
    }
    updateWorkbenchUI();
}

export function closeAllColorsPanel({ restoreTool = true } = {}) {
    const wasOpen = AppState.allColorsPanelOpen;
    if (wasOpen) clearPaletteHighlight();
    AppState.allColorsPanelOpen = false;
    if (getWorkbenchViewportMode() === 'desktop') {
        if (wasOpen && restoreTool) { restorePaletteToolSession(); updateWorkbenchUI(); }
    } else if (AppState.editor.activeTool === 'palette') AppState.editor.activeTool = 'brush';
    document.getElementById('toggle-all-colors-panel-btn')?.classList.remove('is-active');
    document.getElementById('toggle-all-colors-panel-btn')?.setAttribute('aria-expanded', 'false');
    renderAllColorsPanel();
}

export function updateAllColorsPanelQuery(value) {
    AppState.allColorsPanelQuery = value || '';
    renderAllColorsPanel();
}

export function handleAllColorsSelect(colorId) {
    const color = getCurrentPalette().find((item) => String(item.id) === String(colorId));
    if (!color) return false;
    AppState.allColorsPanelOpen = false;
    AppState.palettePanelOpen = false;
    AppState.paletteToolSnapshot = null;
    AppState.highlightedColorId = null;
    resetBatchReplaceState();
    _selectPaletteFillColor(color);
    if (getWorkbenchViewportMode() === 'mobile') setMobilePaletteNotice('select', color.id);
    updateWorkbenchUI();
    return true;
}

export function updatePalettePanelQuery(value) {
    AppState.palettePanelQuery = value || '';
    renderPalettePanel();
}

export function handlePaletteColorSelect(colorId) {
    const viewport = getWorkbenchViewportMode();
    if (viewport === 'desktop') return handleAllColorsSelect(colorId);
    if (viewport === 'mobile') return false;
    const color = getCurrentPalette().find((item) => String(item.id) === String(colorId));
    if (!color) return false;
    AppState.highlightedColorId = String(color.id);
    const canvas = document.getElementById('result-canvas');
    if (canvas) renderResult(canvas, AppState.stagedPixelData || AppState.pixelData, AppState.gridWidth, AppState.gridHeight, AppState.highlightedColorId);
    updateWorkbenchUI();
    return true;
}

export function handlePaletteAction(colorId, action) {
    const viewport = getWorkbenchViewportMode();
    const mobile = viewport === 'mobile';
    if (mobile && action === 'select') return handleAllColorsSelect(colorId);
    if (mobile && action === 'highlight') {
        const color = getCurrentPalette().find(item => String(item.id) === String(colorId));
        if (!color) return false;
        dismissMobilePaletteHint();
        AppState.highlightedColorId = String(color.id);
        AppState.palettePanelOpen = false;
        AppState.allColorsPanelOpen = false;
        setMobilePaletteNotice('highlight', color.id);
        const canvas = document.getElementById('result-canvas');
        if (canvas) renderResult(canvas, AppState.stagedPixelData || AppState.pixelData, AppState.gridWidth, AppState.gridHeight, AppState.highlightedColorId);
        updateWorkbenchUI();
        return true;
    }
    if (viewport === 'desktop') {
        if (action === 'secondary') return handleAllColorsSelect(colorId);
        if (action === 'highlight') {
            AppState.highlightedColorId = AppState.highlightedColorId === String(colorId) ? null : String(colorId);
            const canvas = document.getElementById('result-canvas');
            if (canvas) renderResult(canvas, AppState.stagedPixelData || AppState.pixelData, AppState.gridWidth, AppState.gridHeight, AppState.highlightedColorId);
            updateWorkbenchUI();
            return true;
        }
    }
    if (action !== 'pick') return false;
    const color = getCurrentPalette().find((item) => String(item.id) === String(colorId));
    if (!color) return false;
    if (mobile) {
        if (!openPaletteToolSession()) return false;
        clearTimeout(mobilePaletteNoticeTimer);
        mobilePaletteNotice = null;
    }
    AppState.highlightedColorId = String(color.id);
    AppState.palettePanelOpen = false;
    AppState.allColorsPanelOpen = false;
    _startPaletteBatchReplace(color.id);
    const canvas = document.getElementById('result-canvas');
    if (canvas) renderResult(canvas, AppState.stagedPixelData || AppState.pixelData, AppState.gridWidth, AppState.gridHeight, AppState.highlightedColorId);
    updateWorkbenchUI();
    return true;
}

export function handleRecentColorSelect(index) {
    const color = AppState.recentColors?.[index];
    if (!color) return false;
    _selectPaletteFillColor(color, { preserveTool: true });
    AppState.palettePanelOpen = false;
    updateWorkbenchUI();
    return true;
}

function syncRecentColorChips() {
    const currentId = AppState.paintColor?.id || AppState.fillColorId;
    const colorList = document.querySelector('#workbench-figma-brush-toolbar .figma-brush-color-list');
    const previousPositions = captureRecentColors(colorList);

    document.querySelectorAll('[data-recent-color]').forEach((button) => {
        const color = AppState.recentColors?.[Number(button.dataset.recentColor)];
        button.classList.toggle('is-empty', !color);
        button.classList.toggle('is-current', Boolean(color && String(color.id) === String(currentId)));
        if (button.classList.contains('figma-brush-color')) {
            button.dataset.renderedColorId = color ? String(color.id) : '';
            const selected = Boolean(color && String(color.id) === String(currentId));
            const rgb = color ? `rgb(${color.r}, ${color.g}, ${color.b})` : '';
            // Keep the actual palette hue; add a separate boundary for pale colors.
            const light = color && (color.r * .299 + color.g * .587 + color.b * .114 > 200);
            const textColor = color ? getPaletteTextColor(color) : '';
            button.style.setProperty('--chip-color', rgb);
            button.style.setProperty('--chip-outline', rgb || 'var(--pb-color-muted)');
            button.style.setProperty('--chip-text', textColor);
            button.classList.toggle('is-light-color', Boolean(light));
            button.classList.toggle('has-dark-text', Boolean(color && textColor !== '#ffffff' && textColor !== '#fff'));
            button.disabled = !color;
            button.setAttribute('aria-pressed', String(selected));
            button.setAttribute('aria-label', color ? `${color.id} · 选择颜色` : '暂无颜色');
            button.title = color ? `${color.id} · 选择颜色` : '暂无颜色';
            button.innerHTML = `<span class="figma-brush-check" aria-hidden="true"><img src="assets/figma-ui/brush-bar-check.svg" alt=""></span><span>${color?.id || '--'}</span>`;
            return;
        }
        button.textContent = color?.id || '';
        button.title = color ? `${color.id} · 选择颜色` : '暂无颜色';
        if (color) {
            button.style.backgroundColor = `rgb(${color.r}, ${color.g}, ${color.b})`;
            button.style.color = getPaletteTextColor(color);
        } else {
            button.style.backgroundColor = '';
            button.style.color = '';
        }
    });
    animateRecentColors(colorList, previousPositions, AppState.colorSelectionPatternId,
        window.matchMedia('(prefers-reduced-motion: reduce)').matches);
}

function syncEditorToolVisualState() {
    const tool = AppState.editor?.activeTool || 'brush';
    const toolButton = document.getElementById('toggle-fill-btn');
    const eraserButton = document.getElementById('toggle-delete-btn');
    const buttons = {
        brush: {
            button: toolButton,
            label: '画笔工具',
            viewBox: '0 0 16 16',
            icon: '<path d="M6.6666 2H5.3333M10.0046 3.3389l2.658 2.6573M13.3333 10v2.6667M14.1161 4.5417a1.3333 1.3333 0 0 0-1.8824-1.8824L2.5615 10.783a1.3333 1.3333 0 0 0-.3333.553l-.8807 2.901a.6667.6667 0 0 0 .8295.8295l2.902-0.88a1.3333 1.3333 0 0 0 .553-.3333zM14.6667 11.333H12M2.6667 3.333v2.6667M4 4.667H1.3333M6 1.333v1.333"/>'
        },
        bucket: {
            button: toolButton,
            label: '油漆桶',
            icon: '<path d="m7 3 10 10M5 6l5-3 7 7-3 5-7-7 3-5"/><path d="M17 16c0 2-1.3 3-3 3s-3-1-3-3c0-1.6 3-4 3-4s3 2.4 3 4Z"/>'
        },
        edge: {
            button: toolButton,
            label: '边框上色',
            icon: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M8 4v3M12 4v3M16 4v3M8 17v3M12 17v3M16 17v3M4 8h3M4 12h3M4 16h3M17 8h3M17 12h3M17 16h3"/>'
        },
        eraser: {
            button: eraserButton,
            label: '橡皮工具',
            viewBox: '0 0 16 16',
            icon: '<path d="M13.9999 14H5.33321C5.15741 14.0004 4.98327 13.9661 4.8208 13.8989C4.65833 13.8318 4.51075 13.7331 4.38654 13.6087L1.72388 10.9427C1.47392 10.6927 1.3335 10.3536 1.3335 10C1.3335 9.6465 1.47392 9.30742 1.72388 9.05738L8.39055 2.39072C8.51436 2.26685 8.66137 2.16859 8.82318 2.10155C8.98498 2.03451 9.1584 2 9.33354 2C9.50869 2 9.68211 2.03451 9.84391 2.10155C10.0057 2.16859 10.1527 2.26685 10.2765 2.39072L14.2759 6.39072C14.5258 6.64075 14.6663 6.97983 14.6663 7.33338C14.6663 7.68693 14.5258 8.02601 14.2759 8.27605L8.55588 14M3.38794 7.39355L9.27327 13.2789"/>'
        },
        'area-erase': {
            button: eraserButton,
            label: '区域擦除',
            icon: '<path d="M4 4h16v16H4z"/><path d="M8 8h8v8H8z"/><path d="m4 4 4 4M20 4l-4 4M4 20l4-4M20 20l-4-4"/>'
        },
        'color-eraser': {
            button: eraserButton,
            label: '按颜色擦除',
            icon: '<path d="m7 16 8.5-8.5a2.12 2.12 0 0 1 3 0l1 1a2.12 2.12 0 0 1 0 3L11 20H6l-3-3 4-4Z"/><path d="M15 15h5M17.5 12.5v5"/>'
        }
    };
    [toolButton, eraserButton].forEach((button) => {
        if (!button) return;
        button.dataset.activeTool = tool;
        button.classList.toggle('is-active', button === buttons[tool]?.button);
        button.style.backgroundColor = '';
    });
    const renderButton = (button, definition) => {
        if (!button || !definition) return;
        const caret = button.querySelector('.workbench-tool-caret')?.outerHTML || '';
        button.innerHTML = `<svg viewBox="${definition.viewBox || '0 0 24 24'}" aria-hidden="true">${definition.icon}</svg>${caret}`;
        button.setAttribute('aria-label', definition.label);
        button.title = definition.label;
    };
    renderButton(toolButton, buttons[tool] && buttons[tool].button === toolButton ? buttons[tool] : buttons.brush);
    renderButton(eraserButton, buttons[tool] && buttons[tool].button === eraserButton ? buttons[tool] : buttons.eraser);
    document.querySelectorAll('[data-tool-action]').forEach((menuButton) => {
        menuButton.classList.toggle('is-active', menuButton.dataset.toolAction === tool);
    });
}

export function startPalettePanelDrag(event) {
    const desktop = getWorkbenchViewportMode() === 'desktop';
    if (event.button != null && event.button !== 0) return false;
    const panelId = desktop && AppState.allColorsPanelOpen ? 'all-colors-panel' : 'palette-panel';
    const panel = document.getElementById(panelId);
    if (!panel || (!AppState.palettePanelOpen && !(desktop && AppState.allColorsPanelOpen))) return false;
    if (desktop && event.target.closest('#palette-color-grid, #all-colors-grid')) return false;
    if (event.target.closest('button, input, select, textarea')) return false;

    const rect = panel.getBoundingClientRect();
    const stage = document.getElementById('workbench-stage');
    const stageRect = stage?.getBoundingClientRect();
    const point = event.touches && event.touches[0] ? event.touches[0] : event;
    if ((!desktop && !stageRect) || typeof point.clientX !== 'number') return false;

    AppState.palettePanelDrag = {
        panelId,
        desktop,
        pointerId: event.pointerId,
        startX: point.clientX,
        startY: point.clientY,
        originX: rect.left,
        originY: rect.top
    };
    AppState.palettePanelPosition = { x: rect.left - (desktop ? 0 : stageRect.left), y: rect.top - (desktop ? 0 : stageRect.top) };
    applyPalettePanelPosition(panel);
    return true;
}

export function movePalettePanelDrag(event) {
    const drag = AppState.palettePanelDrag;
    if (!drag) return false;

    if (drag.pointerId != null && event.pointerId !== drag.pointerId) return false;
    const panel = document.getElementById(drag.panelId);
    const stage = document.getElementById('workbench-stage');
    const point = event.touches && event.touches[0] ? event.touches[0] : event;
    if (!panel || (!drag.desktop && !stage) || typeof point.clientX !== 'number') return false;

    const stageRect = drag.desktop ? { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight } : stage.getBoundingClientRect();
    const panelRect = panel.getBoundingClientRect();
    const padding = 12;
    const maxX = Math.max(padding, stageRect.width - panelRect.width - padding);
    const maxY = Math.max(padding, stageRect.height - panelRect.height - padding);
    const nextX = Math.min(Math.max(drag.originX - stageRect.left + point.clientX - drag.startX, padding), maxX);
    const nextY = Math.min(Math.max(drag.originY - stageRect.top + point.clientY - drag.startY, padding), maxY);

    AppState.palettePanelPosition = { x: nextX, y: nextY };
    applyPalettePanelPosition(panel);
    return true;
}

export function endPalettePanelDrag() {
    if (!AppState.palettePanelDrag) return false;
    AppState.palettePanelDrag = null;
    return true;
}

function getDraftTimestampLabel(timestamp) {
    try {
        return new Date(timestamp).toLocaleString('zh-CN', {
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit'
        });
    } catch {
        return '刚刚';
    }
}

function buildDraftSummary(draft) {
    return `${draft.gridWidth}x${draft.gridHeight} · ${draft.brand.toUpperCase()} · ${draft.colorCount || 0} 色`;
}

function getCurrentDraftSourcePixels() {
    return AppState.stagedPixelData ? deepClonePixels(AppState.stagedPixelData) : deepClonePixels(AppState.pixelData);
}

function getCurrentSourceCanvasSnapshot() {
    const sourceCanvas = document.getElementById('source-canvas');
    if (!sourceCanvas || !sourceCanvas.width || !sourceCanvas.height) return null;
    try {
        return sourceCanvas.toDataURL('image/png');
    } catch {
        return null;
    }
}

function createDraftThumbnail(pixelData, gridWidth, gridHeight) {
    if (!pixelData || !gridWidth || !gridHeight) return null;
    const maxSize = 96;
    const cellSize = Math.max(1, Math.floor(maxSize / Math.max(gridWidth, gridHeight)));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, gridWidth * cellSize);
    canvas.height = Math.max(1, gridHeight * cellSize);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingEnabled = false;

    for (let y = 0; y < gridHeight; y++) {
        for (let x = 0; x < gridWidth; x++) {
            const pixel = pixelData[y * gridWidth + x];
            if (!pixel || pixel.id === 'NONE') continue;
            ctx.fillStyle = `rgb(${pixel.r},${pixel.g},${pixel.b})`;
            ctx.fillRect(x * cellSize, y * cellSize, cellSize, cellSize);
        }
    }

    try {
        return canvas.toDataURL('image/png');
    } catch {
        return null;
    }
}

function escapeHtml(value) {
    return String(value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function makeDraftFileName(name, suffix = 'draft') {
    const safeName = String(name || suffix)
        .trim()
        .replace(/[\\/:*?"<>|]+/g, '-')
        .replace(/\s+/g, '-')
        .slice(0, 48) || suffix;
    return `${safeName}-${new Date().toISOString().slice(0, 10)}.json`;
}

function downloadJsonFile(payload, fileName) {
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = fileName;
    link.click();
    URL.revokeObjectURL(link.href);
}

function isValidDraftPayload(draft) {
    return Boolean(
        draft &&
        Number.isFinite(Number(draft.gridWidth)) &&
        Number.isFinite(Number(draft.gridHeight)) &&
        Array.isArray(draft.pixelData) &&
        draft.pixelData.length === Number(draft.gridWidth) * Number(draft.gridHeight)
    );
}

function normalizeImportedDraft(draft, index = 0) {
    if (!isValidDraftPayload(draft)) return null;
    const gridWidth = Number(draft.gridWidth);
    const gridHeight = Number(draft.gridHeight);
    const pixelData = draft.pixelData.map((pixel) => ({
        id: pixel?.id || 'NONE',
        r: Number(pixel?.r) || 0,
        g: Number(pixel?.g) || 0,
        b: Number(pixel?.b) || 0,
        a: pixel?.a
    }));
    const colorIds = new Set(pixelData.filter((item) => item && item.id !== 'NONE').map((item) => item.id));
    const importedAt = Date.now();
    return {
        id: `draft_import_${importedAt}_${index}`,
        name: `${draft.name || '导入草稿'}（导入）`,
        patternName: draft.patternName || draft.name || '',
        updatedAt: new Date(importedAt + index).toISOString(),
        gridWidth,
        gridHeight,
        brand: draft.brand || 'mard',
        mardSet: draft.mardSet || 221,
        colorCount: draft.colorCount || colorIds.size,
        isMirrored: draft.isMirrored === true,
        colorSelection: draft.colorSelection ? { ...draft.colorSelection, patternId: `import_${importedAt}_${index}` } : null,
        cropRect: draft.cropRect ? { ...draft.cropRect } : null,
        sourceImageDataUrl: draft.sourceImageDataUrl || null,
        thumbnailDataUrl: draft.thumbnailDataUrl || createDraftThumbnail(pixelData, gridWidth, gridHeight),
        pixelData,
        generationSettings: draft.generationSettings || null,
        versions: Array.isArray(draft.versions) ? draft.versions.filter(version => {
            try { unpackDraftVersion(draft, version); return true; } catch { return false; }
        }).slice(0, 10).map(version => ({ ...version, colorSelection: version.colorSelection ? { ...version.colorSelection, patternId: `import_${importedAt}_${index}` } : null })) : [],
        versionSources: draft.versionSources || {}
    };
}

function openDraftsDb() {
    return new Promise((resolve, reject) => {
        const request = window.indexedDB.open(WORKBENCH_DRAFTS_DB, 1);
        request.onupgradeneeded = () => {
            const db = request.result;
            if (!db.objectStoreNames.contains(WORKBENCH_DRAFTS_STORE)) {
                db.createObjectStore(WORKBENCH_DRAFTS_STORE, { keyPath: 'id' });
            }
        };
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
}

async function loadWorkbenchDrafts() {
    try {
        const db = await openDraftsDb();
        const drafts = await new Promise((resolve, reject) => {
            const tx = db.transaction(WORKBENCH_DRAFTS_STORE, 'readonly');
            const store = tx.objectStore(WORKBENCH_DRAFTS_STORE);
            const request = store.getAll();
            request.onsuccess = () => resolve(request.result || []);
            request.onerror = () => reject(request.error);
        });
        db.close();
        AppState.autoSaves = (Array.isArray(drafts) ? drafts : []).filter(item => item.kind === 'autosave').sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
        AppState.drafts = Array.isArray(drafts)
            ? drafts.filter(item => item.kind !== 'autosave').sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt))
            : [];
    } catch (error) {
        console.warn('Failed to load drafts.', error);
        AppState.drafts = [];
    }
}

async function upsertWorkbenchDraft(draft) {
    const db = await openDraftsDb();
    try {
        await new Promise((resolve, reject) => {
            const tx = db.transaction(WORKBENCH_DRAFTS_STORE, 'readwrite');
            tx.objectStore(WORKBENCH_DRAFTS_STORE).put(draft);
            tx.oncomplete = () => resolve();
            tx.onerror = () => reject(tx.error);
            tx.onabort = () => reject(tx.error || new Error('保存事务被中止'));
        });
    } finally { db.close(); }
}

async function removeWorkbenchDraftFromDb(draftId) {
    const db = await openDraftsDb();
    try {
        await new Promise((resolve, reject) => {
            const tx = db.transaction(WORKBENCH_DRAFTS_STORE, 'readwrite');
            tx.objectStore(WORKBENCH_DRAFTS_STORE).delete(draftId);
            tx.oncomplete = () => resolve();
            tx.onerror = () => reject(tx.error);
            tx.onabort = () => reject(tx.error || new Error('删除事务被中止'));
        });
    } finally { db.close(); }
}

function renderDraftBox() {
    if (!isWorkbenchLayout()) return;
    renderAutoSaveRecords();
    const empty = document.getElementById('draft-box-empty');
    const list = document.getElementById('draft-box-list');
    const saveBtn = document.getElementById('save-draft-btn');
    const drawer = document.getElementById('draft-drawer');
    const toggleBtn = document.getElementById('toggle-draft-drawer-btn');
    if (!empty || !list || !saveBtn || !drawer || !toggleBtn) return;

    const hasPattern = hasWorkbenchPattern();
    renderWorkbenchHistory();

    saveBtn.disabled = draftSaveFeedback?.phase === 'saving' && draftSaveFeedback.patternId === AppState.colorSelectionPatternId;
    saveBtn.classList.toggle('opacity-40', false);
    saveBtn.classList.toggle('cursor-not-allowed', false);

    const drafts = Array.isArray(AppState.drafts) ? AppState.drafts : [];
    const draftLabel = hasPattern ? '保存草稿' : `草稿箱（${drafts.length}）`;
    // Keep the click target stable while panels and editor state refresh.
    const saveLabel = saveBtn.querySelector('.draft-save-label');
    if (saveLabel && saveLabel.textContent !== draftLabel) saveLabel.textContent = draftLabel;
    syncDraftSaveFeedback();
    drawer.classList.toggle('hidden', hasPattern || !AppState.draftDrawerOpen);
    toggleBtn.classList.toggle('is-open', AppState.draftDrawerOpen);
    toggleBtn.setAttribute('aria-label', hasPattern ? (AppState.draftDrawerOpen ? '关闭草稿记录' : '查看草稿记录') : (AppState.draftDrawerOpen ? '收起草稿列表' : '展开草稿列表'));
    toggleBtn.classList.toggle('hidden', !hasPattern);
    empty.classList.toggle('hidden', drafts.length > 0);
    list.classList.toggle('hidden', drafts.length === 0);

    if (!drafts.length) {
        list.innerHTML = '';
        return;
    }

    list.innerHTML = drafts.map((draft) => {
        const versions = Array.isArray(draft.versions) ? draft.versions : [];
        const historyOpen = AppState.draftHistoryOpenId === draft.id;
        const thumbnail = draft.thumbnailDataUrl
            ? `<img src="${draft.thumbnailDataUrl}" alt="${escapeHtml(draft.name)}" class="w-full h-full object-contain image-pixelated">`
            : '<span class="text-[10px] text-gray-400">无预览</span>';
        return `
        <div class="rounded-2xl border border-gray-100 bg-gray-50 p-3">
            <div class="flex items-start gap-3">
                <div class="w-16 h-16 shrink-0 rounded-xl bg-white border border-gray-200 overflow-hidden flex items-center justify-center">
                    ${thumbnail}
                </div>
                <div class="min-w-0 flex-1">
                    <input id="draft-name-${escapeHtml(draft.id)}" name="draft-name" type="text" autocomplete="off"
                        data-draft-action="rename" data-draft-id="${draft.id}" value="${escapeHtml(draft.name)}"
                        class="w-full bg-transparent text-sm font-bold text-gray-800 truncate border border-transparent rounded-lg px-1 py-0.5 focus:bg-white focus:border-primary focus:outline-none">
                    <div class="text-xs text-gray-500 mt-1">${buildDraftSummary(draft)}</div>
                    <div class="text-[11px] text-gray-400 mt-1">${getDraftTimestampLabel(draft.updatedAt)}</div>
                    <div class="flex items-center gap-2 mt-2">
                        <button type="button" data-draft-action="restore" data-draft-id="${draft.id}" class="px-2.5 py-1.5 rounded-lg bg-white border border-gray-200 text-xs font-bold text-gray-700 hover:border-primary hover:text-primary">恢复</button>
                        <button type="button" data-draft-action="history" data-draft-id="${escapeHtml(draft.id)}" aria-expanded="${historyOpen}" class="draft-history-toggle">历史版本（${versions.length || 1}）</button>
                        <button type="button" data-draft-action="export" data-draft-id="${draft.id}" class="px-2.5 py-1.5 rounded-lg bg-white border border-gray-200 text-xs font-bold text-gray-700 hover:border-primary hover:text-primary">导出</button>
                        <button type="button" data-draft-action="delete" data-draft-id="${draft.id}" class="px-2.5 py-1.5 rounded-lg bg-white border border-gray-200 text-xs font-bold text-gray-500 hover:border-red-300 hover:text-red-500">删除</button>
                    </div>
                    ${historyOpen ? `<div class="draft-version-list"><p>保留最近 5 个保存版本；恢复不会删除较新版本。</p>${versions.length ? versions.map((version, index) => `<div class="draft-version-row"><span>${escapeHtml(getDraftTimestampLabel(version.savedAt))}${index === 0 ? ' · 最新' : ''}</span><button type="button" data-draft-action="restore-version" data-draft-id="${escapeHtml(draft.id)}" data-version-id="${escapeHtml(version.id)}">恢复此版本</button></div>`).join('') : '<p>旧草稿将在下次保存时开始记录版本。</p>'}</div>` : ''}
                </div>
            </div>
        </div>
    `;
    }).join('');
}

function getNextDraftName() {
    const names = (AppState.drafts || []).map((draft) => draft.name || '');
    let maxIndex = 0;
    for (const name of names) {
        const match = /^草稿\s*(\d+)$/.exec(name.trim());
        if (match) {
            maxIndex = Math.max(maxIndex, Number(match[1]));
        }
    }
    return `草稿 ${maxIndex + 1}`;
}

let autoSaving = false;
function autoSaveKey() { return `autosave:${AppState.currentDraftId ? `draft:${AppState.currentDraftId}` : AppState.colorSelectionPatternId}`; }
function autoSaveContent(record) {
    const { updatedAt, thumbnailDataUrl, colorSelection, ...content } = record;
    return JSON.stringify(content);
}
function renderAutoSaveRecords() {
    renderWorkbenchHistory();
    const status = document.getElementById('workbench-autosave-status');
    if (status) { status.textContent = AppState.autoSaveError ? '自动保存失败，请手动保存' : ''; status.classList.toggle('hidden', !AppState.autoSaveError); }
    const box = document.getElementById('autosave-records');
    if (!box) return;
    const records = AppState.autoSaves || [];
    box.classList.toggle('hidden', records.length === 0 && !AppState.autoSaveError);
    box.innerHTML = `<h3 class="text-sm font-bold text-gray-700 mb-2">自动恢复记录</h3><p class="text-xs text-gray-500 mb-2">每张图纸保留一份，不占手动历史版本。</p>${AppState.autoSaveError ? '<p role="status" class="text-xs text-red-500 mb-2">自动保存失败，请手动保存草稿。</p>' : ''}` + records.map(record => `<div class="rounded-xl bg-gray-50 p-3 mb-2"><p class="text-sm font-bold">${escapeHtml(record.name)}</p><p class="text-xs text-gray-500 mt-1">${escapeHtml(getDraftTimestampLabel(record.updatedAt))}</p><button type="button" data-autosave-id="${escapeHtml(record.id)}" ${hasWorkbenchPattern() ? 'disabled' : ''} class="mt-2 text-sm text-primary disabled:opacity-50">${hasWorkbenchPattern() ? '请先保存或退出当前图纸' : '恢复自动进度'}</button></div>`).join('');
}
export async function saveWorkbenchAutomatically(options = {}) {
    if (autoSaving || savingDraft || AppState.draftRestorePending || AppState.paintStroke || AppState.eraserStroke || AppState.fillSelection || returningFromWorkbench || draftNamingPending || !hasWorkbenchPattern()) return false;
    await workbenchDraftsReady;
    if (autoSaving || savingDraft || AppState.draftRestorePending || AppState.paintStroke || AppState.eraserStroke || !hasWorkbenchPattern()) return false;
    autoSaving = true;
    try {
        if (!hasUnsavedWorkbenchChanges()) {
            const key = autoSaveKey();
            if ((AppState.autoSaves || []).some(item => item.id === key)) {
                await removeWorkbenchDraftFromDb(key);
                AppState.autoSaves = AppState.autoSaves.filter(item => item.id !== key);
            }
            AppState.autoSaveError = false;
            renderAutoSaveRecords();
            return true;
        }
        const pixels = getCurrentDraftSourcePixels();
        const savedPatternId = AppState.colorSelectionPatternId;
        const record = {
            id: autoSaveKey(), kind: 'autosave', baseDraftId: AppState.currentDraftId,
            sourcePatternId: AppState.colorSelectionPatternId, updatedAt: new Date().toISOString(),
            name: AppState.patternName || '未命名图纸', patternName: AppState.patternName || '',
            gridWidth: AppState.gridWidth, gridHeight: AppState.gridHeight, brand: AppState.brand, mardSet: AppState.mardSet,
            colorCount: new Set(pixels.filter(p => p && p.id !== 'NONE').map(p => p.id)).size,
            isMirrored: AppState.isMirrored, colorSelection: getColorSelectionSnapshot(),
            cropRect: AppState.cropRect ? { ...AppState.cropRect } : null, generationSettings: captureDraftGenerationSettings(),
            sourceImageDataUrl: options.sourceImageDataUrl !== undefined ? options.sourceImageDataUrl
                : AppState.image ? getCurrentSourceCanvasSnapshot() || AppState.draftSourceImageDataUrl : AppState.draftSourceImageDataUrl,
            ...(options.sourceImageSize ? { sourceImageSize: options.sourceImageSize } : {}),
            pixelData: pixels
        };
        const previous = (AppState.autoSaves || []).find(item => item.id === record.id);
        if (previous && autoSaveContent(previous) === autoSaveContent(record)) {
            if (AppState.autoSaveError) { AppState.autoSaveError = false; renderAutoSaveRecords(); }
            return true;
        }
        await upsertWorkbenchDraft(record);
        AppState.autoSaves = [record, ...(AppState.autoSaves || []).filter(item => item.id !== record.id)];
        if (savedPatternId === AppState.colorSelectionPatternId) {
            AppState.autoSaveError = false;
            renderAutoSaveRecords();
        }
        return true;
    } catch (error) {
        console.warn('Automatic draft save failed.', error);
        AppState.autoSaveError = true;
        renderAutoSaveRecords();
        return false;
    } finally { autoSaving = false; }
}
let autoSaveTimer = null;
export function installWorkbenchAutoSave() {
    if (autoSaveTimer !== null) return;
    let dueAt = Date.now() + 5 * 60 * 1000;
    autoSaveTimer = window.setInterval(async () => {
        if (Date.now() < dueAt || AppState.currentStep !== 3 || document.hidden) return;
        if ([...document.querySelectorAll('[role="dialog"]')].some(element => !element.classList.contains('hidden') && element.getClientRects().length)) return;
        const saved = await saveWorkbenchAutomatically();
        if (saved || AppState.autoSaveError) dueAt = Date.now() + 5 * 60 * 1000;
    }, 15000);
    document.getElementById('autosave-records')?.addEventListener('click', event => {
        const button = event.target.closest('button[data-autosave-id]');
        if (button) restoreWorkbenchDraft(button.dataset.autosaveId, null, true);
    });
}
let savingDraft = false;
let draftSaveFeedback = null;
let draftSaveFeedbackTimer = null;
function syncDraftSaveFeedback() {
    const button = document.getElementById('save-draft-btn');
    const label = button?.querySelector('.draft-save-label');
    if (!button || !label) return;
    label.setAttribute?.('aria-live', 'polite');
    label.setAttribute?.('aria-atomic', 'true');
    const active = ['desktop', 'mobile'].includes(AppState.workbenchViewportMode) && hasWorkbenchPattern()
        && draftSaveFeedback?.patternId === AppState.colorSelectionPatternId;
    button.disabled = Boolean(active && draftSaveFeedback.phase === 'saving');
    button.setAttribute('aria-busy', button.disabled ? 'true' : 'false');
    button.classList?.toggle('is-saving', button.disabled);
    button.classList?.toggle('is-saved', Boolean(active && draftSaveFeedback.phase === 'saved'));
    if (active) label.textContent = draftSaveFeedback.phase === 'saving' ? '保存中…'
        : AppState.workbenchViewportMode === 'mobile' ? '保存成功' : '已保存';
    else if (hasWorkbenchPattern()) label.textContent = '保存草稿';
}
const DRAFT_SETTING_IDS = ['color-limit-toggle', 'max-colors-slider', 'dithering-toggle', 'precision-mode-select', 'color-match-mode-select'];
function captureDraftGenerationSettings() {
    const settings = Object.fromEntries(DRAFT_SETTING_IDS.map(id => {
        const element = document.getElementById(id);
        return [id, element?.type === 'checkbox' ? element.checked : element?.value];
    }));
    const adjustments = normalizeImageAdjustments(AppState.generatedImageAdjustments);
    // Optional scalar fields preserve old neutral drafts and existing comparisons.
    for (const key of IMAGE_ADJUSTMENT_KEYS) {
        if (adjustments[key]) settings['image-' + key] = adjustments[key];
    }
    return settings;
}
export async function saveWorkbenchDraft({ saveAs = false, name = null, inlineError = false, forceVersion = false } = {}) {
    if (!hasWorkbenchPattern() || savingDraft || autoSaving || AppState.draftRestorePending || AppState.paintStroke || AppState.eraserStroke) return false;
    savingDraft = true;
    try {
        await workbenchDraftsReady;
        const existing = saveAs ? null : (AppState.drafts || []).find(draft => draft.id === AppState.currentDraftId);
        const pixels = getCurrentDraftSourcePixels();
        const colorIds = new Set(pixels.filter(item => item && item.id !== 'NONE').map(item => item.id));
        const patternName = String(name ?? AppState.patternName ?? '').trim();
        const draft = buildDraftWithVersions({
            id: existing?.id || `draft_${Date.now()}_${Math.random().toString(36).slice(2)}`,
            name: patternName || existing?.name || getNextDraftName(),
            patternName,
            updatedAt: new Date().toISOString(),
            gridWidth: AppState.gridWidth,
            gridHeight: AppState.gridHeight,
            brand: AppState.brand,
            mardSet: AppState.mardSet,
            colorCount: colorIds.size,
            isMirrored: AppState.isMirrored,
            colorSelection: getColorSelectionSnapshot(),
            cropRect: AppState.cropRect ? { ...AppState.cropRect } : null,
            generationSettings: captureDraftGenerationSettings(),
            sourceImageDataUrl: AppState.image ? getCurrentSourceCanvasSnapshot() || AppState.draftSourceImageDataUrl || existing?.sourceImageDataUrl || null : AppState.draftSourceImageDataUrl || null,
            thumbnailDataUrl: createDraftThumbnail(pixels, AppState.gridWidth, AppState.gridHeight),
            pixelData: pixels
        }, existing, { forceVersion });
        const autoRecordId = autoSaveKey();
        const savedPatternId = AppState.colorSelectionPatternId;
        if (saveAs) draft.colorSelection.patternId = `draft:${draft.id}`;
        // Apply the copy's independent color-selection identity to its first version too.
        if (saveAs) draft.versions[0].colorSelection.patternId = draft.colorSelection.patternId;
        await upsertWorkbenchDraft(draft);
        try {
            await removeWorkbenchDraftFromDb(autoRecordId);
            AppState.autoSaves = (AppState.autoSaves || []).filter(item => item.id !== autoRecordId);
            AppState.autoSaveError = false;
        } catch (error) { console.warn('Automatic recovery cleanup failed.', error); }
        AppState.drafts = [draft, ...(AppState.drafts || []).filter(item => item.id !== draft.id)];
        if (AppState.colorSelectionPatternId !== savedPatternId) { renderDraftBox(); return true; }
        AppState.currentDraftId = draft.id;
        AppState.draftSourceImageDataUrl = draft.sourceImageDataUrl;
        AppState.currentDraftVersionId = draft.versions[0]?.id || null;
        if (saveAs) AppState.colorSelectionPatternId = draft.colorSelection.patternId;
        if (saveAs && patternName) {
            AppState.patternName = patternName;
            const input = document.getElementById('pattern-name-input');
            if (input) input.value = patternName;
        }
        renderDraftBox();
        return true;
    } catch (error) {
        console.warn('Draft save failed.', error);
        if (!saveAs && !inlineError) window.alert('草稿保存失败，当前图纸仍然保留。请检查本地存储空间后重试。');
        return false;
    } finally { savingDraft = false; }
}
/** PC save and history are separate actions; touch layouts retain the existing flow. */
export async function saveWorkbenchDraftFromButton() {
    if (!AppState.pixelData?.length) { toggleDraftDrawer(); return false; }
    if (savingDraft || autoSaving || AppState.draftRestorePending || AppState.paintStroke || AppState.eraserStroke) return false;
    if (draftSaveFeedback?.phase === 'saving' && draftSaveFeedback.patternId === AppState.colorSelectionPatternId) return false;
    const showFeedback = ['desktop', 'mobile'].includes(AppState.workbenchViewportMode);
    const patternId = AppState.colorSelectionPatternId;
    const feedbackStartedAt = Date.now();
    const feedback = showFeedback ? { patternId, phase: 'saving' } : null;
    if (showFeedback) {
        clearTimeout(draftSaveFeedbackTimer);
        draftSaveFeedback = feedback;
        syncDraftSaveFeedback();
    }
    try {
        const saved = await saveWorkbenchDraft({ forceVersion: true });
        if (saved && feedback && AppState.colorSelectionPatternId === patternId) {
            const remaining = 1500 - (Date.now() - feedbackStartedAt);
            if (remaining > 0) await new Promise(resolve => setTimeout(resolve, remaining));
        }
        if (feedback && draftSaveFeedback === feedback) {
            draftSaveFeedback = saved ? { ...feedback, phase: 'saved' } : null;
            syncDraftSaveFeedback();
            if (saved) draftSaveFeedbackTimer = setTimeout(() => {
                draftSaveFeedback = null;
                syncDraftSaveFeedback();
            }, AppState.workbenchViewportMode === 'mobile' ? 1000 : 2000);
        }
        if (AppState.workbenchViewportMode === 'tablet' && AppState.colorSelectionPatternId === patternId) {
            AppState.draftDrawerOpen = true;
            updateWorkbenchUI();
        }
        return saved;
    } finally {
        if (draftSaveFeedback === feedback) {
            draftSaveFeedback = null;
            syncDraftSaveFeedback();
        }
    }
}

let draftNamingPending = null;
export function saveWorkbenchDraftAs() {
    if (draftNamingPending) return draftNamingPending;
    if (!hasWorkbenchPattern() || savingDraft || AppState.draftRestorePending || AppState.paintStroke || AppState.eraserStroke) return Promise.resolve(false);
    const modal = document.getElementById('draft-save-as-modal');
    const form = document.getElementById('draft-save-as-form');
    const input = document.getElementById('draft-save-as-name');
    const cancel = document.getElementById('draft-save-as-cancel');
    const submit = document.getElementById('draft-save-as-submit');
    const error = document.getElementById('draft-save-as-error');
    if (!modal || !form || !input || !cancel || !submit || !error) return Promise.resolve(false);
    const current = (AppState.drafts || []).find(draft => draft.id === AppState.currentDraftId);
    const previousFocus = document.activeElement;
    const patternId = AppState.colorSelectionPatternId;
    input.value = `${AppState.patternName || current?.name || getNextDraftName()}（副本）`.slice(0, 60);
    error.textContent = '';
    input.disabled = cancel.disabled = submit.disabled = false;
    submit.textContent = '保存副本';
    modal.classList.remove('hidden');
    let busy = false;
    let resolveDialog;
    draftNamingPending = new Promise(resolve => { resolveDialog = resolve; });
    const finish = result => {
        modal.classList.add('hidden');
        form.removeEventListener('submit', onSubmit);
        cancel.removeEventListener('click', onCancel);
        modal.removeEventListener('click', onBackdrop);
        modal.removeEventListener('keydown', onKeydown);
        draftNamingPending = null;
        if (previousFocus?.isConnected) previousFocus.focus();
        resolveDialog(result);
    };
    const onCancel = () => { if (!busy) finish(false); };
    const onBackdrop = event => { if (event.target === modal) onCancel(); };
    const onKeydown = event => {
        if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); onCancel(); }
        if (event.key === 'Tab') {
            const controls = [input, cancel, submit].filter(control => !control.disabled);
            if (!controls.length) { event.preventDefault(); return; }
            if (event.shiftKey && document.activeElement === controls[0]) { event.preventDefault(); controls.at(-1).focus(); }
            else if (!event.shiftKey && document.activeElement === controls.at(-1)) { event.preventDefault(); controls[0].focus(); }
        }
    };
    const onSubmit = async event => {
        event.preventDefault();
        if (busy) return;
        const name = input.value.trim();
        if (!name) { error.textContent = '请输入草稿名称'; input.focus(); return; }
        if (patternId !== AppState.colorSelectionPatternId) { finish(false); return; }
        busy = true;
        input.disabled = cancel.disabled = submit.disabled = true;
        submit.textContent = '保存中…';
        if (await saveWorkbenchDraft({ saveAs: true, name })) { finish(true); return; }
        busy = false;
        input.disabled = cancel.disabled = submit.disabled = false;
        submit.textContent = '保存副本';
        error.textContent = '保存失败，请重试。当前图纸仍然保留。';
        input.focus();
    };
    form.addEventListener('submit', onSubmit);
    cancel.addEventListener('click', onCancel);
    modal.addEventListener('click', onBackdrop);
    modal.addEventListener('keydown', onKeydown);
    input.focus();
    input.select();
    return draftNamingPending;
}
let exportSaving = false;
export async function downloadAndSaveWorkbenchDraft(download) {
    if (exportSaving || savingDraft || AppState.draftRestorePending || AppState.paintStroke || AppState.eraserStroke || !hasWorkbenchPattern()) return false;
    exportSaving = true;
    const status = document.getElementById('export-save-status');
    const buttons = ['download-image-btn', 'download-mirrored-image-btn', 'download-raw-image-btn'].map(id => document.getElementById(id)).filter(Boolean);
    buttons.forEach(button => { button.disabled = true; });
    try {
        // Trigger the download synchronously while the user's click is still active.
        // Export the same staged content that draft saving uses without changing edit history.
        const original = AppState.pixelData;
        const patternId = AppState.colorSelectionPatternId;
        try { AppState.pixelData = AppState.stagedPixelData || original; download(); }
        finally { AppState.pixelData = original; }
        if (status) status.textContent = '下载已开始，正在保存草稿…';
        const saved = await saveWorkbenchDraft({ inlineError: true });
        if (status && patternId === AppState.colorSelectionPatternId) {
            status.textContent = saved ? '下载已开始，草稿已保存。' : '下载已开始，草稿保存失败。请返回编辑后重试保存。';
        }
        return saved;
    } catch (error) {
        console.warn('Pattern export failed.', error);
        if (status) status.textContent = '导出失败，当前图纸仍然保留，请重试。';
        return false;
    } finally {
        exportSaving = false;
        buttons.forEach(button => { button.disabled = false; });
    }
}
export function warnBeforeWorkbenchUnload(event) {
    if (!hasUnsavedWorkbenchChanges()) return;
    event.preventDefault();
    event.returnValue = '';
}
// Compare saved content, not undo count: undoing back to the saved diagram is clean.
export function hasUnsavedWorkbenchChanges() {
    if (!hasWorkbenchPattern()) return false;
    const draft = (AppState.drafts || []).find(item => item.id === AppState.currentDraftId);
    if (!draft) return true;
    if (AppState.gridWidth !== Number(draft.gridWidth) || AppState.gridHeight !== Number(draft.gridHeight)
        || AppState.brand !== draft.brand || String(AppState.mardSet) !== String(draft.mardSet)
        || Boolean(AppState.isMirrored) !== Boolean(draft.isMirrored)
        || String(AppState.patternName || '').trim() !== String(draft.patternName || draft.name || '').trim()) return true;
    const pixels = AppState.stagedPixelData || AppState.pixelData;
    if (pixels.length !== draft.pixelData?.length) return true;
    for (let i = 0; i < pixels.length; i++) {
        const a = pixels[i], b = draft.pixelData[i];
        if (!a || !b || a.id !== b.id || a.r !== b.r || a.g !== b.g || a.b !== b.b || (a.a ?? 255) !== (b.a ?? 255)) return true;
    }
    const settings = captureDraftGenerationSettings();
    for (const [key, value] of Object.entries(draft.generationSettings || {})) {
        if (value !== undefined && settings[key] !== value) return true;
    }
    return JSON.stringify(AppState.cropRect || null) !== JSON.stringify(draft.cropRect || null);
}
let unsavedEntryBaseline = null;
function captureWorkbenchReturnContent() {
    return JSON.stringify({
        pixels: AppState.stagedPixelData || AppState.pixelData,
        width: AppState.gridWidth,
        height: AppState.gridHeight,
        brand: AppState.brand,
        mardSet: AppState.mardSet,
        mirrored: Boolean(AppState.isMirrored),
        name: String(AppState.patternName || '').trim(),
        crop: AppState.cropRect || null,
        settings: captureDraftGenerationSettings()
    });
}
let returningFromWorkbench = null;
function exitWorkbenchToUpload() {
    resetGlobalEditorSession();
    resetBatchReplaceState();
    Object.assign(AppState, {
        stagedPixelData: null, stagedActions: [], editMode: 'none', adjustPhase: 'waiting_receiver',
        receiverIndex: null, receiverColorId: null, highlightedColorId: null,
        deleteMode: false, colorEraseMode: false, edgeSelectionMode: false, selectedEdgeBeadsIndices: [],
        clearBaseMode: false, fillMode: false, fillSelection: null, fillColor: null, fillColorId: null,
        fillSourceIndex: null, fillSourceSample: null, eyedropperMode: false,
        palettePanelOpen: false, allColorsPanelOpen: false, paletteToolSnapshot: null,
        eraserHoverColorId: null, operationHoverIndex: null, qualityOverlayVisible: false,
        workbenchTabletPanel: null, comparePreviewVisible: false, comparePreviewDragging: false,
        zoomState: { scale: 1, fitScale: 1, x: 0, y: 0, isDragging: false, lastX: 0, lastY: 0, lastDist: 0 }
    });
    removeWorkbenchImage();
    const upload = document.getElementById('file-upload');
    if (upload) upload.value = '';
    const name = document.getElementById('pattern-name-input');
    if (name) name.value = '';
    goToStep(1);
}
export async function returnFromWorkbench() {
    if (returningFromWorkbench) return returningFromWorkbench;
    if (savingDraft || autoSaving || AppState.draftRestorePending || AppState.paintStroke || AppState.eraserStroke) return false;
    await workbenchDraftsReady;
    if (savingDraft || autoSaving || AppState.draftRestorePending || AppState.paintStroke || AppState.eraserStroke) return false;
    const hasSavedDraft = (AppState.drafts || []).some(draft => draft.id === AppState.currentDraftId);
    const matchesEntry = !hasSavedDraft && unsavedEntryBaseline?.patternId === AppState.colorSelectionPatternId
        && unsavedEntryBaseline.content === captureWorkbenchReturnContent();
    if (matchesEntry || !hasUnsavedWorkbenchChanges()) { exitWorkbenchToUpload(); return true; }
    const modal = document.getElementById('workbench-exit-modal');
    const save = document.getElementById('workbench-exit-save');
    const discard = document.getElementById('workbench-exit-discard');
    const cancel = document.getElementById('workbench-exit-cancel');
    const error = document.getElementById('workbench-exit-error');
    if (!modal || !save || !discard || !cancel || !error) return false;
    // Another return request may have opened the dialog during the draft-load await.
    if (returningFromWorkbench) return returningFromWorkbench;
    const previousFocus = document.activeElement;
    const patternId = AppState.colorSelectionPatternId;
    let busy = false, resolveDialog;
    returningFromWorkbench = new Promise(resolve => { resolveDialog = resolve; });
    const buttons = [save, discard, cancel];
    buttons.forEach(button => { button.disabled = false; });
    save.textContent = '保存并返回';
    error.textContent = '';
    modal.classList.remove('hidden');
    const finish = result => {
        modal.classList.add('hidden');
        save.removeEventListener('click', onSave);
        discard.removeEventListener('click', onDiscard);
        cancel.removeEventListener('click', onCancel);
        modal.removeEventListener('click', onBackdrop);
        modal.removeEventListener('keydown', onKeydown);
        returningFromWorkbench = null;
        if (!result && previousFocus?.isConnected) previousFocus.focus();
        resolveDialog(result);
    };
    const exit = () => {
        if (patternId !== AppState.colorSelectionPatternId) { finish(false); return; }
        exitWorkbenchToUpload();
        finish(true);
    };
    const onCancel = () => { if (!busy) finish(false); };
    const onDiscard = () => { if (!busy) exit(); };
    const onSave = async () => {
        if (busy) return;
        if (patternId !== AppState.colorSelectionPatternId) { finish(false); return; }
        busy = true;
        buttons.forEach(button => { button.disabled = true; });
        save.textContent = '保存中…';
        const success = await saveWorkbenchDraft({ inlineError: true });
        if (success) { exit(); return; }
        busy = false;
        buttons.forEach(button => { button.disabled = false; });
        save.textContent = '保存并返回';
        error.textContent = '保存失败，当前图纸仍然保留。请重试或取消返回。';
        cancel.focus();
    };
    const onBackdrop = event => { if (event.target === modal) onCancel(); };
    const onKeydown = event => {
        if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); onCancel(); }
        if (event.key === 'Tab') {
            if (busy) { event.preventDefault(); return; }
            if (event.shiftKey && document.activeElement === save) { event.preventDefault(); cancel.focus(); }
            else if (!event.shiftKey && document.activeElement === cancel) { event.preventDefault(); save.focus(); }
        }
    };
    save.addEventListener('click', onSave);
    discard.addEventListener('click', onDiscard);
    cancel.addEventListener('click', onCancel);
    modal.addEventListener('click', onBackdrop);
    modal.addEventListener('keydown', onKeydown);
    cancel.focus();
    return returningFromWorkbench;
}
export function toggleWorkbenchDraftHistory(draftId) {
    AppState.draftHistoryOpenId = AppState.draftHistoryOpenId === draftId ? null : draftId;
    renderDraftBox();
}

export function exportWorkbenchDraft(draftId) {
    const draft = (AppState.drafts || []).find((item) => item.id === draftId);
    if (!draft) return;
    downloadJsonFile({
        type: 'perler-beads-workbench-draft',
        version: 2,
        exportedAt: new Date().toISOString(),
        ...draft
    }, makeDraftFileName(draft.name || 'perler-beads-draft', 'draft'));
}

export function exportWorkbenchDrafts() {
    const drafts = Array.isArray(AppState.drafts) ? AppState.drafts : [];
    if (!drafts.length) return;
    downloadJsonFile({
        type: 'perler-beads-workbench-drafts',
        version: 2,
        exportedAt: new Date().toISOString(),
        drafts
    }, makeDraftFileName('perler-beads-drafts', 'drafts'));
}

export async function importWorkbenchDraftFile(file) {
    if (!file) return;
    let payload;
    try {
        payload = JSON.parse(await file.text());
    } catch (error) {
        window.alert('导入失败：草稿文件不是有效的 JSON。');
        return;
    }

    const rawDrafts = Array.isArray(payload)
        ? payload
        : Array.isArray(payload?.drafts)
            ? payload.drafts
            : payload?.pixelData
                ? [payload]
                : [];
    const importedDrafts = rawDrafts
        .map((draft, index) => normalizeImportedDraft(draft, index))
        .filter(Boolean);

    if (!importedDrafts.length) {
        window.alert('导入失败：没有找到可用的草稿数据。');
        return;
    }

    for (const draft of importedDrafts) {
        await upsertWorkbenchDraft(draft);
    }
    AppState.drafts = [...importedDrafts, ...(AppState.drafts || [])]
        .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
    AppState.draftDrawerOpen = true;
    renderDraftBox();
    updateWorkbenchUI();
    window.alert(`已导入 ${importedDrafts.length} 个草稿。`);
}

export function restoreWorkbenchDraft(draftId, versionId = null, automatic = false, { confirmed = false } = {}) {
    if (automatic && hasWorkbenchPattern() && (!confirmed || getCurrentPatternHistory().automatic?.id !== draftId)) return false;
    if (savingDraft || autoSaving || AppState.draftRestorePending || AppState.paintStroke || AppState.eraserStroke) return false;
    let draft = (automatic ? AppState.autoSaves || [] : AppState.drafts || []).find((item) => item.id === draftId);
    if (!draft) return false;

    if (!isValidDraftPayload(draft)) {
        window.alert('恢复失败：草稿数据不完整。');
        return false;
    }

    const parentDraft = draft;
    if (versionId) {
        const version = draft.versions?.find(item => item.id === versionId);
        if (!version) return false;
        if (!confirmed && !window.confirm('恢复此保存版本？当前未保存修改将被替换，较新的保存版本仍会保留。')) return false;
        try { draft = unpackDraftVersion(parentDraft, version); }
        catch { window.alert('恢复失败：历史版本数据不完整。'); return false; }
    }
    return openWorkbenchPattern(draft, parentDraft, versionId, automatic);
}

export function openMobileHomeExample(pattern) {
    if (!isWorkbenchMobileLayout() || AppState.image || hasWorkbenchPattern() || AppState.draftRestorePending) return false;
    if (!isValidDraftPayload(pattern)) return false;
    return openWorkbenchPattern(pattern);
}

// A compact recovery image uses the original coordinate space for crops and generation settings.
function applyRecoveryImageSize(image, size) {
    if (Number.isInteger(size?.width) && size.width >= image.naturalWidth
        && Number.isInteger(size.height) && size.height >= image.naturalHeight) {
        image.width = size.width;
        image.height = size.height;
    }
}

function openWorkbenchPattern(draft, parentDraft = null, versionId = null, automatic = false) {
    AppState.imageAdjustments = normalizeImageAdjustments(Object.fromEntries(
        IMAGE_ADJUSTMENT_KEYS.map(key => [key, draft.generationSettings?.['image-' + key]])
    ));
    AppState.generatedImageAdjustments = { ...AppState.imageAdjustments };
    AppState.patternPreviewImageAdjustments = null;
    syncImageAdjustmentControls();
    AppState.currentDraftId = automatic ? parentDraft.baseDraftId || null : parentDraft?.id || null;
    AppState.draftSourceImageDataUrl = draft.sourceImageDataUrl || null;
    AppState.currentDraftVersionId = versionId || parentDraft?.versions?.[0]?.id || null;
    AppState.draftRestorePending = true;
    resetGlobalEditorSession();
    AppState.colorEraseMode = false;
    AppState.gridWidth = Number(draft.gridWidth);
    AppState.gridHeight = Number(draft.gridHeight);
    AppState.pendingGridWidth = null;
    AppState.pendingGridHeight = null;
    AppState.patternName = draft.patternName || draft.name || '';
    AppState.brand = draft.brand || 'mard';
    AppState.mardSet = draft.mardSet || 221;
    AppState.pixelArtData = null;
    AppState.pixelData = deepClonePixels(draft.pixelData);
    AppState.generatedPixelData = deepClonePixels(draft.pixelData);
    AppState.isMirrored = draft.isMirrored === true;
    AppState.stagedPixelData = null;
    AppState.stagedActions = [];
    AppState.cropRect = draft.cropRect ? { ...draft.cropRect } : null;
    AppState.cropInteraction = null;
    AppState.bgRemovalSelection = null;
    AppState.isBgRemoving = false;
    AppState.highlightedColorId = null;
    AppState.editMode = 'none';
    AppState.adjustPhase = 'waiting_receiver';
    AppState.receiverIndex = null;
    AppState.deleteMode = false;
    AppState.edgeSelectionMode = false;
    AppState.clearBaseMode = false;
    AppState.fillMode = false;
    AppState.fillSourceMode = 'canvas';
    AppState.fillColor = null;
    AppState.fillColorId = null;
    AppState.fillSourceIndex = null;
    AppState.fillSourceSample = null;
    AppState.fillSelection = null;
    AppState.palettePanelOpen = false;
    AppState.palettePanelQuery = '';
    resetPalettePanelPosition();
    AppState.qualityIssues = [];
    AppState.qualityOverlayVisible = false;
    AppState.selectedEdgeBeadsIndices = [];
    AppState.comparePreviewScale = 1;
    AppState.comparePreviewOffsetX = 0;
    AppState.comparePreviewOffsetY = 0;
    AppState.comparePreviewDragging = false;
    AppState.comparePreviewDidDrag = false;
    AppState.comparePreviewLastX = 0;
    AppState.comparePreviewLastY = 0;
    AppState.comparePreviewVisible = false;
    AppState.workbenchSettingsCollapsed = true;
    AppState.workbenchTabletPanel = null;
    AppState.workbenchToolbarCollapsed = false;
    AppState.draftDrawerOpen = false;
    resetBatchReplaceState();
    resetPatternColorSelection(draft.colorSelection, automatic ? draft.sourcePatternId : parentDraft ? `draft:${draft.id}` : null);

    const gridSizeSlider = document.getElementById('grid-size-slider');
    if (gridSizeSlider) {
        gridSizeSlider.value = String(Math.max(AppState.gridWidth, AppState.gridHeight));
    }
    const brandSelect = document.getElementById('brand-select');
    if (brandSelect) brandSelect.value = AppState.brand;
    const mardSetSelect = document.getElementById('mard-set-select');
    if (mardSetSelect) mardSetSelect.value = String(AppState.mardSet);
    const patternNameInput = document.getElementById('pattern-name-input');
    if (patternNameInput) patternNameInput.value = AppState.patternName;
    for (const id of DRAFT_SETTING_IDS) {
        const element = document.getElementById(id);
        const value = draft.generationSettings?.[id];
        if (!element || value === undefined) continue;
        if (element.type === 'checkbox') element.checked = Boolean(value);
        else element.value = String(value);
    }
    const limitDisplay = document.getElementById('max-colors-display');
    if (limitDisplay) limitDisplay.textContent = document.getElementById('max-colors-slider')?.value || '20';


    const restorationPatternId = AppState.colorSelectionPatternId;
    const finishRestore = () => {
        const sourceCanvas = document.getElementById('source-canvas');
        const sourceCtx = sourceCanvas?.getContext('2d');
        if (sourceCanvas && sourceCtx && draft.sourceImageDataUrl) {
            const restoredImage = new Image();
            restoredImage.onload = () => {
                if (AppState.colorSelectionPatternId !== restorationPatternId) return;
                if (automatic) applyRecoveryImageSize(restoredImage, draft.sourceImageSize);
                AppState.image = restoredImage;
                sourceCanvas.width = restoredImage.width;
                sourceCanvas.height = restoredImage.height;
                sourceCtx.clearRect(0, 0, sourceCanvas.width, sourceCanvas.height);
                sourceCtx.drawImage(restoredImage, 0, 0, sourceCanvas.width, sourceCanvas.height);
                AppState.originalImageData = sourceCtx.getImageData(0, 0, sourceCanvas.width, sourceCanvas.height);
                AppState.history = [sourceCtx.getImageData(0, 0, sourceCanvas.width, sourceCanvas.height)];
                AppState.draftRestorePending = false;
                goToStep(3);
            };
            restoredImage.onerror = () => {
                if (AppState.colorSelectionPatternId !== restorationPatternId) return;
                AppState.image = null;
                AppState.originalImageData = null;
                AppState.history = [];
                AppState.draftRestorePending = false;
                goToStep(3);
            };
            restoredImage.src = draft.sourceImageDataUrl;
            return;
        }
        if (!draft.sourceImageDataUrl) {
            AppState.image = null;
            AppState.originalImageData = null;
            AppState.history = [];
        }
        AppState.draftRestorePending = false;
        goToStep(3);
    };

    finishRestore();
    return true;
}

export async function deleteWorkbenchDraft(draftId) {
    await removeWorkbenchDraftFromDb(draftId);
    AppState.drafts = (AppState.drafts || []).filter((item) => item.id !== draftId);
    if (AppState.currentDraftId === draftId) { AppState.currentDraftId = null; AppState.currentDraftVersionId = null; }
    renderDraftBox();
}

export async function renameWorkbenchDraft(draftId, nextName) {
    const draft = (AppState.drafts || []).find((item) => item.id === draftId);
    if (!draft) return;
    const trimmedName = nextName.trim();
    if (!trimmedName || trimmedName === draft.name) {
        renderDraftBox();
        return;
    }
    const renamed = { ...draft, name: trimmedName, patternName: trimmedName, updatedAt: new Date().toISOString() };
    await upsertWorkbenchDraft(renamed);
    AppState.drafts = (AppState.drafts || []).map(item => item.id === draftId ? renamed : item)
        .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
    if (AppState.currentDraftId === draftId) {
        AppState.patternName = trimmedName;
        const input = document.getElementById('pattern-name-input');
        if (input) input.value = trimmedName;
    }
    renderDraftBox();
}

export function toggleDraftDrawer() {
    AppState.draftDrawerOpen = !AppState.draftDrawerOpen;
    updateWorkbenchUI();
}

function clamp(value, min, max) {
    return Math.min(Math.max(value, min), max);
}

function normalizeCropRect(rect, width, height) {
    if (!rect) return null;
    const mobileSetup = isMobileUploadSetup();
    const minWidth = mobileSetup ? Math.min(16, width) : 16;
    const minHeight = mobileSetup ? Math.min(16, height) : 16;
    const left = clamp(Math.min(rect.x, rect.x + rect.width), 0, Math.max(0, width - minWidth));
    const top = clamp(Math.min(rect.y, rect.y + rect.height), 0, Math.max(0, height - minHeight));
    const right = clamp(Math.max(rect.x, rect.x + rect.width), left + minWidth, width);
    const bottom = clamp(Math.max(rect.y, rect.y + rect.height), top + minHeight, height);
    return {
        x: Math.round(left),
        y: Math.round(top),
        width: Math.max(minWidth, Math.round(right - left)),
        height: Math.max(minHeight, Math.round(bottom - top))
    };
}

function getDefaultCropRect() {
    if (!AppState.image) return null;
    return {
        x: 0,
        y: 0,
        width: AppState.image.width,
        height: AppState.image.height
    };
}

function colorDistanceSq(a, b) {
    const dr = a.r - b.r;
    const dg = a.g - b.g;
    const db = a.b - b.b;
    return dr * dr + dg * dg + db * db;
}

function getImageDataColor(data, width, x, y) {
    const index = (y * width + x) * 4;
    return {
        r: data[index],
        g: data[index + 1],
        b: data[index + 2],
        a: data[index + 3]
    };
}

function getPixelLuminance(data, width, x, y) {
    const index = (y * width + x) * 4;
    return data[index] * 0.299 + data[index + 1] * 0.587 + data[index + 2] * 0.114;
}

function padCropRect(rect, width, height, ratio = 0.04) {
    if (!rect) return null;
    const padding = Math.max(1, Math.round(Math.max(rect.width, rect.height) * ratio));
    return normalizeCropRect({
        x: rect.x - padding,
        y: rect.y - padding,
        width: rect.width + padding * 2,
        height: rect.height + padding * 2
    }, width, height);
}

function detectEdgeCropRect(data, width, height) {
    const scores = [];
    const step = Math.max(1, Math.floor(Math.max(width, height) / 360));
    let sum = 0;
    let sumSq = 0;

    for (let y = step; y < height - step; y += step) {
        for (let x = step; x < width - step; x += step) {
            const centerIndex = (y * width + x) * 4;
            if (data[centerIndex + 3] < 24) continue;
            const lx = Math.abs(getPixelLuminance(data, width, x + step, y) - getPixelLuminance(data, width, x - step, y));
            const ly = Math.abs(getPixelLuminance(data, width, x, y + step) - getPixelLuminance(data, width, x, y - step));
            const score = lx + ly;
            scores.push({ x, y, score });
            sum += score;
            sumSq += score * score;
        }
    }

    if (scores.length < 16) return null;
    const mean = sum / scores.length;
    const variance = Math.max(0, sumSq / scores.length - mean * mean);
    const threshold = Math.max(42, mean + Math.sqrt(variance) * 2.2);

    let minX = width;
    let minY = height;
    let maxX = -1;
    let maxY = -1;
    let hitCount = 0;

    for (const point of scores) {
        if (point.score < threshold) continue;
        minX = Math.min(minX, point.x);
        minY = Math.min(minY, point.y);
        maxX = Math.max(maxX, point.x);
        maxY = Math.max(maxY, point.y);
        hitCount++;
    }

    if (hitCount < Math.max(12, scores.length * 0.002)) return null;
    const rect = {
        x: minX,
        y: minY,
        width: maxX - minX + 1,
        height: maxY - minY + 1
    };
    if (rect.width < width * 0.08 || rect.height < height * 0.08) return null;
    if (rect.width >= width * 0.96 && rect.height >= height * 0.96) return null;
    return padCropRect(rect, width, height, 0.06);
}

function mixColor(a, b, ratio) {
    return {
        r: a.r + (b.r - a.r) * ratio,
        g: a.g + (b.g - a.g) * ratio,
        b: a.b + (b.b - a.b) * ratio
    };
}

function getBorderAverageColor(data, width, height, side, index, radius) {
    let sumR = 0;
    let sumG = 0;
    let sumB = 0;
    let count = 0;
    const half = Math.max(1, Math.floor(radius / 2));

    for (let offset = -half; offset <= half; offset++) {
        let x = 0;
        let y = 0;
        if (side === 'left' || side === 'right') {
            x = side === 'left' ? 0 : width - 1;
            y = clamp(index + offset, 0, height - 1);
        } else {
            x = clamp(index + offset, 0, width - 1);
            y = side === 'top' ? 0 : height - 1;
        }
        const color = getImageDataColor(data, width, x, y);
        if (color.a < 24) continue;
        sumR += color.r;
        sumG += color.g;
        sumB += color.b;
        count++;
    }

    if (!count) return { r: 0, g: 0, b: 0 };
    return {
        r: sumR / count,
        g: sumG / count,
        b: sumB / count
    };
}

function detectBorderModeledCropRect(data, width, height) {
    const step = Math.max(1, Math.floor(Math.max(width, height) / 420));
    const borderRadius = Math.max(3, Math.round(Math.min(width, height) * 0.015));
    const threshold = 34 * 34;
    const rowLeft = new Array(height);
    const rowRight = new Array(height);
    const colTop = new Array(width);
    const colBottom = new Array(width);
    for (let y = 0; y < height; y += step) {
        rowLeft[y] = getBorderAverageColor(data, width, height, 'left', y, borderRadius);
        rowRight[y] = getBorderAverageColor(data, width, height, 'right', y, borderRadius);
    }
    for (let x = 0; x < width; x += step) {
        colTop[x] = getBorderAverageColor(data, width, height, 'top', x, borderRadius);
        colBottom[x] = getBorderAverageColor(data, width, height, 'bottom', x, borderRadius);
    }
    let minX = width;
    let minY = height;
    let maxX = -1;
    let maxY = -1;
    let hitCount = 0;

    for (let y = 0; y < height; y += step) {
        const left = rowLeft[y];
        const right = rowRight[y];
        const yRatio = height > 1 ? y / (height - 1) : 0;

        for (let x = 0; x < width; x += step) {
            const index = (y * width + x) * 4;
            if (data[index + 3] < 24) continue;
            const top = colTop[x];
            const bottom = colBottom[x];
            const xRatio = width > 1 ? x / (width - 1) : 0;
            const horizontalBg = mixColor(left, right, xRatio);
            const verticalBg = mixColor(top, bottom, yRatio);
            const background = {
                r: (horizontalBg.r + verticalBg.r) / 2,
                g: (horizontalBg.g + verticalBg.g) / 2,
                b: (horizontalBg.b + verticalBg.b) / 2
            };
            const distance = colorDistanceSq({
                r: data[index],
                g: data[index + 1],
                b: data[index + 2]
            }, background);
            if (distance < threshold) continue;
            minX = Math.min(minX, x);
            minY = Math.min(minY, y);
            maxX = Math.max(maxX, x);
            maxY = Math.max(maxY, y);
            hitCount++;
        }
    }

    if (hitCount < Math.max(16, (width / step) * (height / step) * 0.003)) return null;
    const rect = {
        x: minX,
        y: minY,
        width: maxX - minX + step,
        height: maxY - minY + step
    };
    if (rect.width < width * 0.08 || rect.height < height * 0.08) return null;
    if (rect.width >= width * 0.96 && rect.height >= height * 0.96) return null;
    return padCropRect(rect, width, height, 0.025);
}

function detectInsetCropRect(data, width, height) {
    const step = Math.max(1, Math.floor(Math.max(width, height) / 420));
    const edgeBand = Math.max(2, Math.round(Math.min(width, height) * 0.025));
    const threshold = 38 * 38;
    const minRowHits = Math.max(3, Math.round((width / step) * 0.045));
    const minColHits = Math.max(3, Math.round((height / step) * 0.045));

    const rowHits = new Array(height).fill(0);
    const colHits = new Array(width).fill(0);

    for (let y = 0; y < height; y += step) {
        const left = getBorderAverageColor(data, width, height, 'left', y, edgeBand);
        const right = getBorderAverageColor(data, width, height, 'right', y, edgeBand);
        for (let x = 0; x < width; x += step) {
            const index = (y * width + x) * 4;
            if (data[index + 3] < 24) continue;
            const background = mixColor(left, right, width > 1 ? x / (width - 1) : 0);
            const distance = colorDistanceSq({
                r: data[index],
                g: data[index + 1],
                b: data[index + 2]
            }, background);
            if (distance > threshold) {
                rowHits[y]++;
            }
        }
    }

    for (let x = 0; x < width; x += step) {
        const top = getBorderAverageColor(data, width, height, 'top', x, edgeBand);
        const bottom = getBorderAverageColor(data, width, height, 'bottom', x, edgeBand);
        for (let y = 0; y < height; y += step) {
            const index = (y * width + x) * 4;
            if (data[index + 3] < 24) continue;
            const background = mixColor(top, bottom, height > 1 ? y / (height - 1) : 0);
            const distance = colorDistanceSq({
                r: data[index],
                g: data[index + 1],
                b: data[index + 2]
            }, background);
            if (distance > threshold) {
                colHits[x]++;
            }
        }
    }

    const findStart = (hits, minHits) => {
        for (let i = 0; i < hits.length; i += step) {
            if (hits[i] >= minHits) return i;
        }
        return -1;
    };
    const findEnd = (hits, minHits) => {
        for (let i = hits.length - 1; i >= 0; i -= step) {
            if (hits[i] >= minHits) return i;
        }
        return -1;
    };

    const top = findStart(rowHits, minRowHits);
    const bottom = findEnd(rowHits, minRowHits);
    const left = findStart(colHits, minColHits);
    const right = findEnd(colHits, minColHits);
    if (top < 0 || bottom < 0 || left < 0 || right < 0) return null;

    const rect = {
        x: left,
        y: top,
        width: right - left + step,
        height: bottom - top + step
    };
    if (rect.width < width * 0.08 || rect.height < height * 0.08) return null;
    if (rect.width >= width * 0.96 && rect.height >= height * 0.96) return null;
    return padCropRect(rect, width, height, 0.025);
}

function detectContentCropRect(initialImageData) {
    const sourceCanvas = document.getElementById('source-canvas');
    if (!sourceCanvas || !AppState.image) return null;
    const width = sourceCanvas.width;
    const height = sourceCanvas.height;
    if (!width || !height) return null;

    const ctx = sourceCanvas.getContext('2d', { willReadFrequently: true });
    const imageData = initialImageData ?? ctx.getImageData(0, 0, width, height);
    const data = imageData.data;
    const corners = [
        getImageDataColor(data, width, 0, 0),
        getImageDataColor(data, width, width - 1, 0),
        getImageDataColor(data, width, 0, height - 1),
        getImageDataColor(data, width, width - 1, height - 1)
    ];
    const background = {
        r: Math.round(corners.reduce((sum, color) => sum + color.r, 0) / corners.length),
        g: Math.round(corners.reduce((sum, color) => sum + color.g, 0) / corners.length),
        b: Math.round(corners.reduce((sum, color) => sum + color.b, 0) / corners.length)
    };
    const backgroundAlpha = corners.reduce((sum, color) => sum + color.a, 0) / corners.length;
    const hasTransparentBackground = backgroundAlpha < 32;
    const cornerVariance = corners.reduce((sum, color) => sum + colorDistanceSq(color, background), 0) / corners.length;
    const backgroundThreshold = Math.max(28 * 28, cornerVariance * 3.5);

    let minX = width;
    let minY = height;
    let maxX = -1;
    let maxY = -1;
    let hitCount = 0;
    let alphaMinX = width;
    let alphaMinY = height;
    let alphaMaxX = -1;
    let alphaMaxY = -1;
    let transparentCount = 0;
    let opaqueCount = 0;

    // Collect both candidate bounds in the same pass. Transparency still has
    // priority over corner-color detection and the existing fallback scans.
    for (let y = 0; y < height; y++) {
        let index = y * width * 4;
        let rowMin = width;
        let rowMax = -1;
        let alphaRowMin = width;
        let alphaRowMax = -1;
        for (let x = 0; x < width; x++, index += 4) {
            const alpha = data[index + 3];
            if (alpha < 245) transparentCount++;
            if (alpha <= 24) continue;
            if (alphaRowMax === -1) alphaRowMin = x;
            alphaRowMax = x;
            opaqueCount++;

            if (!hasTransparentBackground && alpha >= 245) {
                const dr = data[index] - background.r;
                const dg = data[index + 1] - background.g;
                const db = data[index + 2] - background.b;
                if (dr * dr + dg * dg + db * db <= backgroundThreshold) continue;
            }
            if (rowMax === -1) rowMin = x;
            rowMax = x;
            hitCount++;
        }
        if (alphaRowMax !== -1) {
            alphaMinX = Math.min(alphaMinX, alphaRowMin);
            alphaMaxX = Math.max(alphaMaxX, alphaRowMax);
            alphaMinY = Math.min(alphaMinY, y);
            alphaMaxY = y;
        }
        if (rowMax !== -1) {
            minX = Math.min(minX, rowMin);
            maxX = Math.max(maxX, rowMax);
            minY = Math.min(minY, y);
            maxY = y;
        }
    }

    if (opaqueCount >= Math.max(32, width * height * 0.002) && transparentCount >= width * height * 0.01) {
        const rect = { x: alphaMinX, y: alphaMinY, width: alphaMaxX - alphaMinX + 1, height: alphaMaxY - alphaMinY + 1 };
        if (rect.width < width * 0.98 || rect.height < height * 0.98) return padCropRect(rect, width, height, 0.012);
    }

    const fallbackRect = () => detectInsetCropRect(data, width, height) || detectBorderModeledCropRect(data, width, height) || detectEdgeCropRect(data, width, height);
    if (hitCount < Math.max(32, width * height * 0.002)) return fallbackRect();
    const detectedWidth = maxX - minX + 1;
    const detectedHeight = maxY - minY + 1;
    if (detectedWidth * detectedHeight >= width * height * 0.72 || detectedWidth >= width * 0.92 || detectedHeight >= height * 0.92) return fallbackRect();

    return padCropRect({
        x: minX,
        y: minY,
        width: detectedWidth,
        height: detectedHeight
    }, width, height, 0.02);
}

function normalizeWorkbenchCropRect(rect) {
    if (!isMobileUploadSetup()) return normalizeCropRect(rect, AppState.image.width, AppState.image.height);

    const bounds = getMobileCropBounds();
    const local = normalizeCropRect({ ...rect, x: rect.x - bounds.x, y: rect.y - bounds.y }, bounds.width, bounds.height);
    return { ...local, x: local.x + bounds.x, y: local.y + bounds.y };
}

function ensureCropRect() {
    if (!AppState.image) return null;
    AppState.cropRect = normalizeWorkbenchCropRect(AppState.cropRect || getDefaultCropRect());
    return AppState.cropRect;
}

function getActiveSourceRatio() {
    if (!AppState.image) return 1;
    if (isWorkbenchLayout()) {
        const rect = ensureCropRect();
        if (rect && rect.width > 0 && rect.height > 0) {
            return rect.width / rect.height;
        }
    }
    return AppState.image.width / AppState.image.height;
}

function updateCropSummary() {
    if (!isWorkbenchLayout()) return;
    const summary = document.getElementById('crop-summary');
    if (!summary || !AppState.image) return;
    const rect = ensureCropRect();
    const isFullImage = rect.x === 0 && rect.y === 0 && rect.width === AppState.image.width && rect.height === AppState.image.height;
    if (isFullImage) {
        summary.textContent = `当前使用整张图片 (${AppState.image.width} x ${AppState.image.height})`;
        return;
    }
    summary.textContent = `范围 ${rect.width} x ${rect.height}，起点 (${rect.x}, ${rect.y})`;
}

function renderWorkbenchCropOverlay() {
    if (!isWorkbenchLayout()) return;
    const overlay = document.getElementById('workbench-crop-overlay');
    const cropBox = document.getElementById('workbench-crop-box');
    const previewCanvas = document.getElementById('workbench-source-preview');
    const hasPattern = Array.isArray(AppState.pixelData) && AppState.pixelData.length > 0;
    const mobileSetup = isMobileUploadSetup();
    const shouldShow = Boolean(AppState.image) && !hasPattern && !AppState.pixelArtData;
    setHidden('workbench-crop-overlay', !shouldShow);
    if (!overlay || !cropBox || !previewCanvas || !shouldShow) {
        updateCropSummary();
        return;
    }

    const rect = ensureCropRect();
    const bounds = getCropDisplayBounds(previewCanvas, mobileSetup);
    const scaleX = previewCanvas.clientWidth / bounds.width;
    const scaleY = previewCanvas.clientHeight / bounds.height;
    const overlayRect = overlay.getBoundingClientRect();
    const previewRect = previewCanvas.getBoundingClientRect();
    const previewLeft = previewRect.left - overlayRect.left;
    const previewTop = previewRect.top - overlayRect.top;
    cropBox.classList.remove('hidden');
    const left = previewLeft + (rect.x - bounds.x) * scaleX;
    const top = previewTop + (rect.y - bounds.y) * scaleY;
    cropBox.style.left = `${left}px`;
    cropBox.style.top = `${top}px`;
    const minDisplaySize = mobileSetup ? 1 : 24;
    cropBox.style.width = `${Math.max(minDisplaySize, rect.width * scaleX)}px`;
    cropBox.style.height = `${Math.max(minDisplaySize, rect.height * scaleY)}px`;
    const mask = document.getElementById('workbench-crop-mask');
    if (mobileSetup && mask) {
        const right = left + rect.width * scaleX;
        const bottom = top + rect.height * scaleY;
        const corners = (x1, y1, x2, y2) => `${x1}px ${y1}px, ${x2}px ${y1}px, ${x2}px ${y2}px, ${x1}px ${y2}px, ${x1}px ${y1}px`;
        mask.style.clipPath = `polygon(evenodd, ${corners(previewLeft, previewTop, previewLeft + previewRect.width, previewTop + previewRect.height)}, ${corners(left, top, right, bottom)})`;
    }
    updateCropSummary();
}

function clientPointFromEvent(event) {
    if (event.touches && event.touches[0]) {
        return { x: event.touches[0].clientX, y: event.touches[0].clientY };
    }
    if (event.changedTouches && event.changedTouches[0]) {
        return { x: event.changedTouches[0].clientX, y: event.changedTouches[0].clientY };
    }
    return { x: event.clientX, y: event.clientY };
}

function getCropDisplayBounds(previewCanvas, mobileSetup) {
    return mobileSetup ? getMobileCropBounds()
        : { x: 0, y: 0, width: previewCanvas.width, height: previewCanvas.height };
}

function getCropPointerData(event) {
    const overlay = document.getElementById('workbench-crop-overlay');
    const previewCanvas = document.getElementById('workbench-source-preview');
    if (!overlay || !previewCanvas || !AppState.image) return null;
    const point = clientPointFromEvent(event);
    const previewRect = previewCanvas.getBoundingClientRect();
    if (!previewRect.width || !previewRect.height) return null;
    const bounds = getCropDisplayBounds(previewCanvas, isMobileUploadSetup());
    return {
        imageX: bounds.x + Math.round(clamp((point.x - previewRect.left) / previewRect.width, 0, 1) * bounds.width),
        imageY: bounds.y + Math.round(clamp((point.y - previewRect.top) / previewRect.height, 0, 1) * bounds.height)
    };
}

function updateCropRectFromInteraction(pointer) {
    const interaction = AppState.cropInteraction;
    if (!interaction || !AppState.image || !pointer) return;
    const mobileSetup = isMobileUploadSetup();
    const nextRect = { ...interaction.startRect };

    if (interaction.mode === 'move') {
        nextRect.x = interaction.startRect.x + (pointer.imageX - interaction.startPoint.x);
        nextRect.y = interaction.startRect.y + (pointer.imageY - interaction.startPoint.y);
        if (mobileSetup) {
            const bounds = getMobileCropBounds();
            nextRect.x = clamp(nextRect.x, bounds.x, bounds.x + bounds.width - nextRect.width);
            nextRect.y = clamp(nextRect.y, bounds.y, bounds.y + bounds.height - nextRect.height);
        }
    } else {
        const right = interaction.startRect.x + interaction.startRect.width;
        const bottom = interaction.startRect.y + interaction.startRect.height;
        if (interaction.mode.includes('n')) {
            nextRect.y = pointer.imageY;
            nextRect.height = bottom - pointer.imageY;
        }
        if (interaction.mode.includes('s')) {
            nextRect.height = pointer.imageY - interaction.startRect.y;
        }
        if (interaction.mode.includes('w')) {
            nextRect.x = pointer.imageX;
            nextRect.width = right - pointer.imageX;
        }
        if (interaction.mode.includes('e')) {
            nextRect.width = pointer.imageX - interaction.startRect.x;
        }
    }

    AppState.cropRect = normalizeWorkbenchCropRect(nextRect);
    renderWorkbenchCropOverlay();
    if (mobileSetup) {
        renderMobileUploadSizes();
        updateMobileCropTools();
    }
}

function stopCropInteraction() {
    AppState.cropInteraction = null;
}

function restoreMobileCropBounds() {
    AppState.cropRect = { ...getMobileCropBounds() };
    stopCropInteraction();
    updateGridDimensions();
}

export function resetWorkbenchCropRect() {
    if (!AppState.image) return;
    AppState.cropRect = detectContentCropRect() || getDefaultCropRect();
    updateGridDimensions();
}

export function autoFitWorkbenchCropRect() {
    if (!AppState.image) return false;
    const detected = detectContentCropRect();
    AppState.cropRect = detected || getDefaultCropRect();
    AppState.cropInteraction = null;
    updateGridDimensions();
    return Boolean(detected);
}

export function startWorkbenchCropInteraction(event) {
    if (!isWorkbenchLayout() || !AppState.image) return;
    const mobileSetup = isMobileUploadSetup();
    const cropBox = document.getElementById('workbench-crop-box');
    const pointer = getCropPointerData(event);
    if (!pointer || !cropBox) return;
    const handle = event.target.closest('[data-crop-handle]')?.dataset.cropHandle;
    const isInsideBox = event.target === cropBox || cropBox.contains(event.target);
    if (mobileSetup && !handle && !isInsideBox) return;
    const rect = ensureCropRect();

    AppState.cropInteraction = {
        mode: handle || (isInsideBox ? 'move' : 'create'),
        startPoint: pointer,
        startRect: { ...rect }
    };

    if (AppState.cropInteraction.mode === 'create') {
        AppState.cropInteraction.startRect = {
            x: pointer.imageX,
            y: pointer.imageY,
            width: 16,
            height: 16
        };
        AppState.cropRect = { ...AppState.cropInteraction.startRect };
        AppState.cropInteraction.mode = 'se';
        renderWorkbenchCropOverlay();
    }

    event.preventDefault();
}

export function moveWorkbenchCropInteraction(event) {
    if (!AppState.cropInteraction) return;
    const pointer = getCropPointerData(event);
    if (!pointer) return;
    updateCropRectFromInteraction(pointer);
    event.preventDefault();
}

export function endWorkbenchCropInteraction() {
    if (!AppState.cropInteraction) return;
    AppState.cropRect = ensureCropRect();
    stopCropInteraction();
    updateGridDimensions();
}

function getSourceImageDataForGeneration(adjusted = true) {
    const sourceCanvas = document.getElementById('source-canvas');
    const ctx = sourceCanvas.getContext('2d');
    const rect = isWorkbenchLayout() && AppState.image
        ? ensureCropRect() : { x: 0, y: 0, width: sourceCanvas.width, height: sourceCanvas.height };
    const source = ctx.getImageData(rect.x, rect.y, rect.width, rect.height);
    return adjusted ? applyImageAdjustments(source, AppState.imageAdjustments) : source;
}

function syncImageAdjustmentControls() {
    const values = normalizeImageAdjustments(AppState.imageAdjustments);
    for (const key of IMAGE_ADJUSTMENT_KEYS) {
        const slider = document.getElementById('image-' + key + '-slider');
        if (slider) slider.value = String(values[key]);
        setText('image-' + key + '-display', values[key] > 0 ? '+' + values[key] : String(values[key]));
    }
}

let imageAdjustmentFrame = null;
export function updateImageAdjustments() {
    if (hasWorkbenchPattern()) return;
    AppState.imageAdjustments = normalizeImageAdjustments(Object.fromEntries(
        IMAGE_ADJUSTMENT_KEYS.map(key => [key, document.getElementById('image-' + key + '-slider')?.value])
    ));
    syncImageAdjustmentControls();
    AppState.pixelArtData = null;
    AppState.patternPreviewPixelData = null;
    AppState.patternPreviewPixelArtData = null;
    AppState.patternPreviewImageAdjustments = null;
    AppState.patternPreviewVisible = false;
    if (imageAdjustmentFrame !== null) return;
    imageAdjustmentFrame = requestAnimationFrame(() => {
        imageAdjustmentFrame = null;
        if (!AppState.image || hasWorkbenchPattern()) return;
        updateWorkbenchSourcePreview();
        renderMobileSettingsThumbnail();
    });
}

export function resetImageAdjustments() {
    if (hasWorkbenchPattern()) return;
    AppState.imageAdjustments = normalizeImageAdjustments();
    syncImageAdjustmentControls();
    updateImageAdjustments();
}

// Use a display-sized copy while dragging; full-resolution pixels feed generation.
function drawAdjustedSourcePreview(ctx, crop, width, height) {
    const source = document.getElementById('source-canvas');
    const image = source?.width ? source : AppState.image;
    const copy = document.createElement('canvas');
    const scale = Math.min(1, 1000 / Math.max(width, height));
    copy.width = Math.max(1, Math.round(width * scale));
    copy.height = Math.max(1, Math.round(height * scale));
    const copyCtx = copy.getContext('2d');
    copyCtx.drawImage(image, crop.x, crop.y, crop.width, crop.height, 0, 0, copy.width, copy.height);
    copyCtx.putImageData(applyImageAdjustments(copyCtx.getImageData(0, 0, copy.width, copy.height), AppState.imageAdjustments), 0, 0);
    ctx.drawImage(copy, 0, 0, width, height);
}

function getPixelArtSettingsFromUI() {
    const contrast = Number(document.getElementById('pixel-contrast-slider')?.value || 0);
    const sharpen = Number(document.getElementById('pixel-sharpen-slider')?.value || 0);
    const dominant = Number(document.getElementById('pixel-dominant-slider')?.value || 50);
    AppState.pixelArtSettings = { contrast, sharpen, dominant };
    return AppState.pixelArtSettings;
}

function drawMobileSourcePreview(canvas, image, crop, displayWidth, displayHeight) {
    const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.max(1, Math.round(displayWidth * pixelRatio));
    const height = Math.max(1, Math.round(displayHeight * pixelRatio));
    const sourceSnapshot = AppState.history[AppState.history.length - 1];
    const cropKey = `${crop.x},${crop.y},${crop.width},${crop.height}`;
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    if (mobileSourcePreview?.image !== image || mobileSourcePreview.sourceSnapshot !== sourceSnapshot
        || mobileSourcePreview.cropKey !== cropKey || mobileSourcePreview.width !== width || mobileSourcePreview.height !== height) {
        mobileSourcePreview = { image, sourceSnapshot, cropKey, width, height, adjustmentKey: null, sourcePixels: null };
    }

    const adjustments = normalizeImageAdjustments(AppState.imageAdjustments);
    const values = Object.values(adjustments);
    const adjustmentKey = values.join(',');
    if (mobileSourcePreview.adjustmentKey === adjustmentKey) return;

    const ctx = canvas.getContext('2d');
    if (values.some(Boolean)) {
        if (!mobileSourcePreview.sourcePixels) {
            const source = document.getElementById('source-canvas');
            const sample = document.createElement('canvas');
            sample.width = width;
            sample.height = height;
            const sampleCtx = sample.getContext('2d', { willReadFrequently: true });
            sampleCtx.drawImage(source?.width ? source : image, crop.x, crop.y, crop.width, crop.height, 0, 0, width, height);
            mobileSourcePreview.sourcePixels = sampleCtx.getImageData(0, 0, width, height);
        }
        ctx.putImageData(applyImageAdjustments(mobileSourcePreview.sourcePixels, adjustments), 0, 0);
    } else {
        ctx.clearRect(0, 0, width, height);
        const source = image.width !== image.naturalWidth || image.height !== image.naturalHeight
            ? document.getElementById('source-canvas') : image;
        ctx.drawImage(source, crop.x, crop.y, crop.width, crop.height, 0, 0, width, height);
    }
    mobileSourcePreview.adjustmentKey = adjustmentKey;
}

function updateWorkbenchSourcePreview() {
    if (!isWorkbenchLayout() || !AppState.image) return;
    const previewCanvas = document.getElementById('workbench-source-preview');
    const resultContainer = document.getElementById('result-container-single');
    if (!previewCanvas || !resultContainer) return;

    const img = AppState.image;
    const mobileSetup = isMobileUploadSetup();
    const crop = mobileSetup ? getMobileCropBounds() : getDefaultCropRect();
    const sourceWidth = crop.width;
    const sourceHeight = crop.height;
    const containerWidth = resultContainer.clientWidth || window.innerWidth;
    const containerHeight = resultContainer.clientHeight || window.innerHeight;
    const padding = mobileSetup ? 32 : 96;
    const minPreviewSize = mobileSetup ? 1 : 240;
    const maxWidth = Math.max(minPreviewSize, containerWidth - padding);
    const maxHeight = Math.max(minPreviewSize, containerHeight - padding);
    const scale = Math.min(maxWidth / sourceWidth, maxHeight / sourceHeight, mobileSetup ? Infinity : 1);
    const displayWidth = Math.max(1, Math.round(sourceWidth * scale));
    const displayHeight = Math.max(1, Math.round(sourceHeight * scale));

    previewCanvas.style.width = `${displayWidth}px`;
    previewCanvas.style.height = `${displayHeight}px`;
    previewCanvas.style.left = `${(containerWidth - displayWidth) / 2}px`;
    previewCanvas.style.top = `${(containerHeight - displayHeight) / 2}px`;

    if (mobileSetup) {
        drawMobileSourcePreview(previewCanvas, img, crop, displayWidth, displayHeight);
        renderWorkbenchCropOverlay();
        return;
    }

    previewCanvas.width = sourceWidth;
    previewCanvas.height = sourceHeight;
    const ctx = previewCanvas.getContext('2d');
    ctx.clearRect(0, 0, previewCanvas.width, previewCanvas.height);
    const adjusting = Object.values(normalizeImageAdjustments(AppState.imageAdjustments)).some(Boolean);
    if (adjusting) {
        drawAdjustedSourcePreview(ctx, { x: 0, y: 0, width: img.width, height: img.height }, sourceWidth, sourceHeight);
    } else {
        ctx.drawImage(img, 0, 0, sourceWidth, sourceHeight);
    }
    renderWorkbenchCropOverlay();
}

function renderMobileSettingsThumbnail() {
    const card = document.getElementById('mobile-settings-preview-card');
    const canvas = document.getElementById('mobile-settings-thumbnail');
    const summary = document.getElementById('mobile-settings-thumbnail-summary');
    const shouldShow = isWorkbenchMobileLayout()
        && AppState.image
        && !hasWorkbenchPattern()
        && AppState.mobileSetupStep === 'settings';
    if (card) card.classList.toggle('hidden', !shouldShow);
    if (!shouldShow || !canvas || !AppState.image) return;

    const crop = ensureCropRect();
    const maxSize = 120;
    const scale = Math.min(maxSize / crop.width, maxSize / crop.height, 1);
    const width = Math.max(1, Math.round(crop.width * scale));
    const height = Math.max(1, Math.round(crop.height * scale));
    canvas.width = width;
    canvas.height = height;
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, width, height);
    drawAdjustedSourcePreview(ctx, crop, width, height);
    if (summary) {
        const gridWidth = AppState.pendingGridWidth || AppState.gridWidth;
        const gridHeight = AppState.pendingGridHeight || AppState.gridHeight;
        summary.textContent = `${gridWidth}x${gridHeight} · 裁剪范围已确认`;
    }
}

function renderPixelArtPreview() {
    if (!isWorkbenchLayout() || !AppState.pixelArtData) return;
    mobileSourcePreview = null;
    const previewCanvas = document.getElementById('workbench-source-preview');
    const resultContainer = document.getElementById('result-container-single');
    if (!previewCanvas || !resultContainer) return;

    const containerWidth = resultContainer.clientWidth || window.innerWidth;
    const containerHeight = resultContainer.clientHeight || window.innerHeight;
    const padding = 96;
    const maxWidth = Math.max(240, containerWidth - padding);
    const maxHeight = Math.max(240, containerHeight - padding);
    const scale = Math.min(maxWidth / AppState.gridWidth, maxHeight / AppState.gridHeight);
    const displayWidth = Math.max(1, Math.round(AppState.gridWidth * scale));
    const displayHeight = Math.max(1, Math.round(AppState.gridHeight * scale));

    previewCanvas.width = AppState.gridWidth;
    previewCanvas.height = AppState.gridHeight;
    previewCanvas.style.width = `${displayWidth}px`;
    previewCanvas.style.height = `${displayHeight}px`;
    previewCanvas.style.left = `${(containerWidth - displayWidth) / 2}px`;
    previewCanvas.style.top = `${(containerHeight - displayHeight) / 2}px`;

    const ctx = previewCanvas.getContext('2d');
    ctx.clearRect(0, 0, previewCanvas.width, previewCanvas.height);
    ctx.imageSmoothingEnabled = false;
    AppState.pixelArtData.forEach((pixel, index) => {
        if (!pixel || pixel.a < 128) return;
        const x = index % AppState.gridWidth;
        const y = Math.floor(index / AppState.gridWidth);
        ctx.fillStyle = `rgb(${pixel.r},${pixel.g},${pixel.b})`;
        ctx.fillRect(x, y, 1, 1);
    });
    renderWorkbenchCropOverlay();
}

function getPatternPreviewColorCount() {
    return new Set(AppState.patternPreviewPixelData
        .filter(pixel => pixel && pixel.id !== 'NONE' && pixel.a !== 0)
        .map(pixel => pixel.id)).size;
}

function getWorkbenchGenerationSummary() {
    const brandLabel = AppState.brand === 'mard' ? `MARD ${AppState.mardSet}色` : AppState.brand.toUpperCase();
    const colorLimitToggle = document.getElementById('color-limit-toggle');
    const maxColorsSlider = document.getElementById('max-colors-slider');
    const colorText = previewMobileColorLimit !== null
        ? `${getPatternPreviewColorCount()} 色`
        : colorLimitToggle?.checked ? `最多 ${maxColorsSlider?.value || 20} 色` : '不限颜色';
    return `${AppState.gridWidth} x ${AppState.gridHeight} · ${brandLabel} · ${colorText}`;
}

function renderPatternPreviewCanvas() {
    const canvas = document.getElementById('pattern-preview-canvas');
    const data = AppState.patternPreviewPixelData;
    if (!canvas || !Array.isArray(data) || !data.length) return;

    canvas.width = AppState.gridWidth;
    canvas.height = AppState.gridHeight;
    const layer = document.getElementById('pattern-preview-layer');
    const availableWidth = Math.max(240, (layer?.clientWidth || window.innerWidth) - 420);
    const availableHeight = Math.max(240, (layer?.clientHeight || window.innerHeight) - 64);
    const isNarrow = window.innerWidth < 1024;
    const isMobile = isWorkbenchMobileLayout();
    const frame = canvas.parentElement;
    const maxWidth = isMobile ? frame.clientWidth
        : (isNarrow ? Math.max(240, window.innerWidth - 24) : availableWidth);
    const maxHeight = isMobile ? frame.clientHeight
        : (isNarrow ? Math.max(220, Math.floor(window.innerHeight * 0.55)) : availableHeight);
    const fit = Math.min(maxWidth / AppState.gridWidth, maxHeight / AppState.gridHeight);
    const scale = isMobile ? fit : Math.max(1, Math.floor(fit));
    canvas.style.width = `${AppState.gridWidth * scale}px`;
    canvas.style.height = `${AppState.gridHeight * scale}px`;

    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingEnabled = false;
    data.forEach((pixel, index) => {
        if (!pixel || pixel.id === 'NONE' || pixel.a === 0) return;
        const x = index % AppState.gridWidth;
        const y = Math.floor(index / AppState.gridWidth);
        ctx.fillStyle = `rgb(${pixel.r},${pixel.g},${pixel.b})`;
        ctx.fillRect(x, y, 1, 1);
    });
}

let patternPreviewZoom;

function renderPatternPreviewLayer() {
    const layer = document.getElementById('pattern-preview-layer');
    if (!layer) return;
    const visible = AppState.patternPreviewVisible && Array.isArray(AppState.patternPreviewPixelData);
    setHidden('pattern-preview-layer', !visible);
    const viewportMode = getWorkbenchViewportMode();
    const touchPreview = visible && viewportMode !== 'desktop';
    if (touchPreview) patternPreviewZoom ??= createPatternPreviewZoom(layer);
    patternPreviewZoom?.setEnabled(touchPreview);
    if (!visible) return;

    const isMobile = viewportMode === 'mobile';
    const offersPixelStyle = viewportMode !== 'tablet';
    const styleOptions = document.getElementById('pattern-preview-style-options');
    setText('pattern-preview-cancel-btn', isMobile ? '返回' : '返回调整');
    setText('pattern-preview-confirm-btn', isMobile ? '进入编辑' : '使用这个效果');
    if (isMobile) setText('pattern-preview-mobile-color-count', `共 ${getPatternPreviewColorCount()} 色`);
    else setText('pattern-preview-summary', `${PATTERN_PREVIEW_STYLES[AppState.patternPreviewStyle]?.label || '预览'} · ${getWorkbenchGenerationSummary()}`);
    if (styleOptions) {
        styleOptions.classList.toggle('grid-cols-4', offersPixelStyle);
        styleOptions.classList.toggle('grid-cols-3', !offersPixelStyle);
    }
    syncPixelArtPreviewOption(viewportMode);
    document.querySelectorAll('.pattern-preview-style-btn').forEach((btn) => {
        const active = btn.dataset.previewStyle === AppState.patternPreviewStyle;
        btn.classList.toggle('bg-primary', active);
        btn.classList.toggle('text-white', active);
        btn.classList.toggle('border-primary', active);
        btn.classList.toggle('shadow-sm', active);
        btn.setAttribute('aria-pressed', String(active));
    });
    renderPatternPreviewCanvas();
    patternPreviewZoom?.refresh();
}

function syncPixelArtPreviewOption(viewportMode = getWorkbenchViewportMode()) {
    const button = document.querySelector('[data-preview-style="pixel"]');
    const hint = document.getElementById('pixel-art-detection-hint');
    const grid = AppState.patternPreviewPixelGridDetection;
    const looksLikePixelArt = AppState.patternPreviewLooksLikePixelArt;
    const canUsePixelArt = Boolean(grid || looksLikePixelArt);
    const pending = Boolean(mobilePatternPreviewCache?.cancelDetection);
    const label = viewportMode === 'mobile' ? '像素' : '像素画';
    const description = grid ? '已识别到排列整齐的像素格'
        : looksLikePixelArt ? '识别到像素画特征，将按每格主色取样' : '没有识别到明显的像素画特征';
    if (button) {
        button.classList.toggle('hidden', viewportMode === 'tablet');
        button.textContent = label;
        button.disabled = !canUsePixelArt;
        button.title = pending ? '' : description;
        button.setAttribute('aria-label', canUsePixelArt || pending ? label : `${label}（未识别到像素画特征）`);
    }
    if (hint) {
        hint.classList.toggle('hidden', viewportMode !== 'desktop' || pending);
        hint.textContent = grid
            ? `识别到约 ${grid.columns} × ${grid.rows} 格，将按原格取色。`
            : looksLikePixelArt
                ? '识别到像素画特征，但格子没有完全对齐；将按每个拼豆格里的主色取色。'
                : '没有识别到明显的像素画特征，像素画效果暂不可用。';
    }
}

function clearMobilePatternPreviewCache() {
    mobilePatternPreviewCache?.cancelDetection?.();
    mobilePatternPreviewCache = null;
}

function startMobilePixelArtDetection(cache, sourceImageData) {
    let worker;
    let frame;
    let timer;
    const isCurrent = () => mobilePatternPreviewCache === cache && AppState.patternPreviewVisible;
    const cancel = () => {
        worker?.terminate();
        if (frame !== undefined) cancelAnimationFrame(frame);
        if (timer !== undefined) window.clearTimeout(timer);
        cache.cancelDetection = null;
    };
    const publish = detection => {
        cancel();
        if (!isCurrent()) return;
        cache.detection = detection;
        AppState.patternPreviewPixelGridDetection = detection.grid;
        AppState.patternPreviewLooksLikePixelArt = detection.looksLikePixelArt;
        syncPixelArtPreviewOption();
    };
    const fallback = () => {
        worker?.terminate();
        worker = null;
        if (!isCurrent()) return;
        // In browsers without a module worker, display the normal preview
        // before doing the optional check on the main thread.
        frame = requestAnimationFrame(() => {
            timer = window.setTimeout(() => {
                if (!isCurrent()) return;
                try {
                    const source = sourceImageData.data.byteLength ? sourceImageData : getSourceImageDataForGeneration(false);
                    publish(detectPixelArtFeatures(source));
                } catch {
                    publish({ grid: null, looksLikePixelArt: false });
                }
            }, 0);
        });
    };

    cache.cancelDetection = cancel;
    try {
        worker = new Worker(new URL('./features/pixel-art-detection-worker.js?v=20261116-preview-first', import.meta.url), { type: 'module' });
        worker.onmessage = event => publish(event.data);
        worker.onerror = event => {
            event.preventDefault();
            fallback();
        };
        worker.onmessageerror = fallback;
        const { data, width, height } = sourceImageData;
        worker.postMessage({ data, width, height }, [data.buffer]);
    } catch {
        fallback();
    }
}

function* generatePatternPreview(style = DEFAULT_PATTERN_PREVIEW_STYLE) {
    const cache = previewMobileColorLimit === null ? null
        : (mobilePatternPreviewCache ??= { results: new Map(), samples: null, detection: null });
    let rawSourceImageData;
    let detection = cache?.detection;
    // A normal phone preset can be rendered without the optional pixel-art check.
    if (!detection && (!cache || style === 'pixel')) {
        yield 'image';
        rawSourceImageData = getSourceImageDataForGeneration(false);
        detection = detectPixelArtFeatures(rawSourceImageData);
        if (cache) cache.detection = detection;
    }
    AppState.patternPreviewPixelGridDetection = detection?.grid ?? null;
    AppState.patternPreviewLooksLikePixelArt = detection?.looksLikePixelArt ?? false;
    if (style === 'pixel' && (getWorkbenchViewportMode() === 'tablet' || (!AppState.patternPreviewPixelGridDetection && !AppState.patternPreviewLooksLikePixelArt))) {
        style = DEFAULT_PATTERN_PREVIEW_STYLE;
    }
    const config = PATTERN_PREVIEW_STYLES[style] || PATTERN_PREVIEW_STYLES[DEFAULT_PATTERN_PREVIEW_STYLE];
    let result = cache?.results.get(style);
    if (!result) {
        const { gridWidth, gridHeight } = AppState;
        let samples = style === 'pixel' ? null : cache?.samples;
        let sourceImageData;
        if (!samples) {
            if (!rawSourceImageData) {
                yield 'image';
                rawSourceImageData = getSourceImageDataForGeneration(false);
            }
            sourceImageData = applyImageAdjustments(rawSourceImageData, AppState.imageAdjustments);
            yield 'grid';
            if (style !== 'pixel') {
                samples = samplePixelArtGrid({ sourceImageData, gridWidth, gridHeight, precisionMode: config.precisionMode });
                if (cache) cache.samples = samples;
            }
        }

        const pixelArtData = style === 'pixel'
            ? (detection.grid && generateAlignedPixelArtData({ sourceImageData, gridWidth, gridHeight, pixelGrid: detection.grid }))
                || generateDominantPixelArtData({ sourceImageData, gridWidth, gridHeight })
            : applyPixelArtPreset(samples, { ...config, gridWidth, gridHeight });
        yield 'palette';
        const pixelData = mapPixelArtToBeads({
            pixelArtData,
            gridWidth,
            gridHeight,
            brand: AppState.brand,
            mardSet: AppState.mardSet,
            isColorLimitEnabled: previewMobileColorLimit !== null || document.getElementById('color-limit-toggle').checked,
            maxColors: previewMobileColorLimit ?? parseInt(document.getElementById('max-colors-slider').value),
            isDitheringEnabled: config.dithering,
            colorMatchMode: config.colorMatchMode,
            palettes: PALETTES,
            skipSmallRegionCleanup: style === 'pixel'
        });
        result = { pixelArtData, pixelData };
        if (cache) cache.results.set(style, result);
    }

    AppState.patternPreviewImageAdjustments = normalizeImageAdjustments(AppState.imageAdjustments);
    AppState.patternPreviewStyle = style;
    AppState.patternPreviewPixelArtData = result.pixelArtData;
    AppState.patternPreviewPixelData = result.pixelData;
    AppState.patternPreviewVisible = true;
    if (cache && !detection && rawSourceImageData && !cache.cancelDetection) {
        startMobilePixelArtDetection(cache, rawSourceImageData);
    }
}

function buildPatternPreview(style) {
    const generation = generatePatternPreview(style);
    while (!generation.next().done) { /* Run without presenting intermediate stages. */ }
}

async function buildMobilePatternPreview(style) {
    const loading = beginMobileLoading('image');
    const hadPreview = AppState.patternPreviewVisible;
    const crop = ensureCropRect();
    const shouldPaintFirst = crop.width * crop.height >= 512 * 512;
    let previousPaint = performance.now();
    let first = true;
    let failed = false;
    try {
        for (const stage of generatePatternPreview(style)) {
            loading?.setStage(stage);
            if (loading && !document.hidden && ((first && shouldPaintFirst) || performance.now() - previousPaint >= 8)) {
                // Let a frame paint before another long piece of synchronous work.
                await new Promise(resolve => requestAnimationFrame(() => window.setTimeout(resolve, 0)));
                previousPaint = performance.now();
            }
            first = false;
        }
        updateWorkbenchUI();
    } catch (error) {
        failed = true;
        console.error('Failed to generate a mobile preview.', error);
        if (!hadPreview) cancelPatternPreview();
    } finally {
        loading?.close();
    }
    if (failed) window.alert('图纸生成失败，请重试。');
}

function updateWorkbenchComparePreview(resetScale = false) {
    if (!isWorkbenchLayout() || !AppState.image) return;
    const previewCanvas = document.getElementById('compare-source-preview');
    const frame = document.getElementById('compare-source-frame');
    if (!previewCanvas || !frame) return;

    const sourceCanvas = document.getElementById('source-canvas');
    const sourceCtx = sourceCanvas?.getContext('2d');
    if (!sourceCanvas || !sourceCtx) return;
    const crop = ensureCropRect();
    const sourceImageData = sourceCtx.getImageData(crop.x, crop.y, crop.width, crop.height);
    const frameWidth = frame.clientWidth || 320;
    const frameHeight = frame.clientHeight || 320;
    const padding = 32;
    const fitScale = Math.min(
        (frameWidth - padding) / crop.width,
        (frameHeight - padding) / crop.height,
        1
    );

    if (resetScale || !AppState.comparePreviewScale) {
        AppState.comparePreviewScale = Math.max(fitScale, isWorkbenchMobileLayout() ? 0.01 : 0.1);
        AppState.comparePreviewOffsetX = 0;
        AppState.comparePreviewOffsetY = 0;
        AppState.comparePreviewDragging = false;
        AppState.comparePreviewDidDrag = false;
    }

    const displayWidth = Math.max(1, Math.round(crop.width * AppState.comparePreviewScale));
    const displayHeight = Math.max(1, Math.round(crop.height * AppState.comparePreviewScale));

    previewCanvas.width = crop.width;
    previewCanvas.height = crop.height;
    previewCanvas.style.width = `${displayWidth}px`;
    previewCanvas.style.height = `${displayHeight}px`;
    previewCanvas.style.left = `${Math.round((frameWidth - displayWidth) / 2 + AppState.comparePreviewOffsetX)}px`;
    previewCanvas.style.top = `${Math.round((frameHeight - displayHeight) / 2 + AppState.comparePreviewOffsetY)}px`;

    const ctx = previewCanvas.getContext('2d');
    ctx.clearRect(0, 0, previewCanvas.width, previewCanvas.height);
    ctx.putImageData(sourceImageData, 0, 0);
}

export function resetWorkbenchComparePreview() {
    if (!AppState.image) return;
    updateWorkbenchComparePreview(true);
}

export function toggleWorkbenchComparePreview() {
    if (!isWorkbenchLayout() || !hasWorkbenchPattern() || !AppState.image) return;
    AppState.comparePreviewVisible = !AppState.comparePreviewVisible;
    if (isWorkbenchMobileLayout()) {
        updateWorkbenchUI();
        if (AppState.comparePreviewVisible) updateWorkbenchComparePreview(true);
    } else {
        if (AppState.comparePreviewVisible) updateWorkbenchComparePreview(true);
        updateWorkbenchUI();
    }
}

export function toggleWorkbenchSettingsPanel() {
    if (!isWorkbenchLayout() || !hasWorkbenchPattern()) return;
    if (getWorkbenchViewportMode() === 'desktop') return;
    AppState.workbenchTabletPanel = AppState.workbenchTabletPanel === 'settings' ? null : 'settings';
    updateWorkbenchUI();
}

export function selectWorkbenchTabletPanel(panel) {
    if (!['settings', 'colors'].includes(panel)) return;
    if (panel === 'settings' && getWorkbenchViewportMode() === 'desktop' && hasWorkbenchPattern()) return;
    AppState.workbenchTabletPanel = AppState.workbenchTabletPanel === panel ? null : panel;
    updateWorkbenchUI();
}

export function recropMobileWorkbenchImage() {
    if (!isWorkbenchLayout() || !AppState.image) return;
    AppState.mobileSetupStep = 'crop';
    AppState.pixelArtData = null;
    updateWorkbenchSourcePreview();
    updateWorkbenchUI();
}

export function removeWorkbenchImage() {
    AppState.currentDraftId = null;
    AppState.draftSourceImageDataUrl = null;
    AppState.currentDraftVersionId = null;
    AppState.draftRestorePending = false;
    if (!isWorkbenchLayout()) return;
    resetPatternColorSelection();
    AppState.patternName = '';
    AppState.pendingGridWidth = null;
    AppState.pendingGridHeight = null;
    AppState.image = null;
    AppState.imageAdjustments = normalizeImageAdjustments();
    AppState.generatedImageAdjustments = normalizeImageAdjustments();
    AppState.patternPreviewImageAdjustments = null;
    AppState.originalImageData = null;
    AppState.history = [];
    AppState.pixelData = [];
    AppState.isMirrored = false;
    AppState.pixelArtData = null;
    AppState.generatedPixelData = null;
    AppState.patternPreviewVisible = false;
    AppState.patternPreviewPixelData = null;
    AppState.patternPreviewPixelArtData = null;
    AppState.cropRect = null;
    AppState.cropInteraction = null;
    AppState.mobileSetupStep = 'crop';
    AppState.draftDrawerOpen = false;
    const sourceCanvas = document.getElementById('source-canvas');
    const sourceCtx = sourceCanvas?.getContext('2d');
    if (sourceCanvas && sourceCtx) {
        sourceCtx.clearRect(0, 0, sourceCanvas.width, sourceCanvas.height);
        sourceCanvas.width = 0;
        sourceCanvas.height = 0;
    }
    updateWorkbenchUI();
}

function applyWorkbenchLayoutMode(hasPattern) {
    const layout = document.getElementById('workbench-layout');
    if (!layout) return;
    const viewportMode = getWorkbenchViewportMode();
    const activeShell = ensureWorkbenchShell(layout, viewportMode);
    mountWorkbenchSharedNodes(activeShell);
    const sidePanel = document.getElementById('workbench-side-panel');
    const topActions = document.getElementById('workbench-top-actions');
    const tabletTabs = document.getElementById('workbench-tablet-panel-tabs');
    const topDraftSlot = document.getElementById('workbench-top-draft-slot');
    const settingsPanel = document.getElementById('workbench-settings-panel');
    const settingsContent = document.getElementById('workbench-settings-content');
    const colorListPanel = document.getElementById('workbench-color-list-panel');
    const setupDraftSlot = document.getElementById('workbench-setup-draft-slot');
    const sideDraftSlot = document.getElementById('workbench-side-draft-slot');
    const draftActions = document.getElementById('workbench-draft-actions');
    const draftPrimaryControl = document.getElementById('draft-primary-control');
    const draftDrawer = document.getElementById('draft-drawer');
    if (!activeShell || !sidePanel || !setupDraftSlot || !sideDraftSlot || !draftActions) return;

    const isMobile = viewportMode === 'mobile';
    const isTablet = viewportMode === 'tablet';
    if (AppState.workbenchViewportMode !== viewportMode) {
        if (AppState.workbenchViewportMode === 'mobile') AppState.allColorsPanelOpen = false;
        AppState.workbenchViewportMode = viewportMode;
        AppState.draftDrawerOpen = false;
        AppState.workbenchTabletPanel = null;
        AppState.palettePanelOpen = false;
        AppState.palettePanelPosition = null;
        AppState.palettePanelDrag = null;
        AppState.comparePreviewDragging = false;
    }
    const hasImage = Boolean(AppState.image);
    layout.dataset.mode = hasPattern ? 'editor' : 'setup';
    layout.dataset.viewport = viewportMode;
    layout.dataset.mobileStep = isMobile && hasImage && !hasPattern ? 'upload' : '';
    const showMobileHome = isMobile && !hasPattern && !hasImage;
    layout.toggleAttribute('data-mobile-home', showMobileHome);
    const mobileHome = document.getElementById('mobile-home');
    if (mobileHome) mobileHome.hidden = !showMobileHome;
    layout.classList.toggle('draft-modal-open', AppState.draftDrawerOpen);
    activeShell.dataset.mode = hasPattern ? 'editor' : 'setup';
    const settingsButton = document.getElementById('show-workbench-settings-panel-btn');
    const settingsParent = document.getElementById(isMobile && hasPattern ? 'workbench-name-editor' : 'workbench-top-title');
    if (settingsButton && settingsParent && settingsButton.parentElement !== settingsParent) {
        settingsParent.appendChild(settingsButton);
    }
    const mobileSettingsModal = document.getElementById('mobile-settings-modal');
    const mobileUploadActions = document.getElementById('mobile-upload-actions');
    if (mobileSettingsModal && mobileUploadActions?.parentElement) {
        if (isMobile && hasPattern && mobileSettingsModal.parentElement !== document.body) {
            document.body.appendChild(mobileSettingsModal);
        } else if ((!isMobile || !hasPattern) && mobileSettingsModal.parentElement !== mobileUploadActions.parentElement) {
            mobileUploadActions.before(mobileSettingsModal);
        }
    }
    if (hasPattern) {
        const editorDraftParent = topDraftSlot || sideDraftSlot;
        if (draftActions.parentElement !== editorDraftParent) editorDraftParent.appendChild(draftActions);
        draftActions.classList.remove('hidden');
        activeShell.style.gridTemplateColumns = 'minmax(0, 1fr)';
        activeShell.style.gridTemplateRows = 'auto minmax(0, 1fr)';
        activeShell.style.gap = isMobile ? '12px' : (isTablet ? '16px' : '20px');
        sidePanel.style.display = 'block';
        sidePanel.style.gridTemplateColumns = '';
        sidePanel.style.gridTemplateRows = '';
        sidePanel.style.alignItems = '';
        sidePanel.style.minHeight = '';
        sidePanel.style.position = 'fixed';
        sidePanel.style.top = isMobile ? 'auto' : (isTablet ? '76px' : '84px');
        sidePanel.style.left = isMobile ? '0' : '';
        sidePanel.style.right = isMobile ? '0' : (isTablet ? '16px' : '24px');
        sidePanel.style.bottom = isMobile ? '0' : (isTablet ? '16px' : '24px');
        sidePanel.style.width = isMobile ? 'auto' : (isTablet ? 'min(720px, calc(100vw - 32px))' : '420px');
        sidePanel.style.height = isMobile ? 'min(72dvh, 620px)' : '';
        sidePanel.style.zIndex = '60';
        sidePanel.style.pointerEvents = 'auto';
        if (topActions) {
            topActions.style.display = 'flex';
            topActions.style.gridColumn = '1 / -1';
            topActions.style.margin = isTablet ? '-16px -16px 0' : '0';
            topActions.style.borderRadius = '0';
            topActions.style.position = isMobile || isTablet ? 'relative' : 'fixed';
            topActions.style.top = isMobile || isTablet ? '' : '0';
            topActions.style.left = isMobile || isTablet ? '' : '0';
            topActions.style.right = isMobile || isTablet ? '' : '0';
            topActions.style.zIndex = isMobile && AppState.draftDrawerOpen ? '240' : '80';
        }
        if (tabletTabs) tabletTabs.style.display = isTablet ? 'flex' : 'none';
        if (settingsPanel) {
            settingsPanel.style.maxHeight = '100%';
            settingsPanel.style.overflowY = 'auto';
        }
        if (settingsContent) {
            settingsContent.style.display = isTablet ? 'grid' : '';
            settingsContent.style.gridTemplateColumns = isTablet ? 'minmax(220px, 1fr) minmax(240px, 1fr)' : '';
            settingsContent.style.alignItems = isTablet ? 'start' : '';
            settingsContent.style.gap = isTablet ? '16px' : '';
        }
        if (colorListPanel) {
            colorListPanel.style.maxHeight = '100%';
            colorListPanel.style.overflowY = 'auto';
        }
        draftActions.style.width = isMobile ? 'auto' : (isTablet ? 'min(260px, 42vw)' : '100%');
        draftActions.style.margin = '';
        draftActions.style.gridColumn = '';
        draftActions.style.gridTemplateColumns = isMobile ? 'minmax(0, 1fr) 72px' : 'minmax(0, 1fr) 96px';
        if (draftPrimaryControl) draftPrimaryControl.style.gridTemplateColumns = 'minmax(0, 1fr) 48px';
        if (draftDrawer) {
            draftDrawer.style.position = isMobile ? 'fixed' : '';
            draftDrawer.style.top = isMobile ? 'auto' : 'calc(100% + 12px)';
            draftDrawer.style.bottom = isMobile ? '76px' : 'auto';
            draftDrawer.style.left = isMobile ? '12px' : 'auto';
            draftDrawer.style.right = isMobile ? '12px' : '104px';
            draftDrawer.style.width = isMobile ? 'auto' : 'min(420px, calc(100vw - 48px))';
            draftDrawer.style.transform = '';
            draftDrawer.style.maxHeight = isMobile ? 'calc(100dvh - 132px)' : '';
            draftDrawer.style.overflowY = isMobile ? 'auto' : '';
            draftDrawer.style.overscrollBehavior = isMobile ? 'contain' : '';
            draftDrawer.style.zIndex = isMobile ? '240' : '';
        }
        return;
    }

    const setupDraftParent = hasImage ? sideDraftSlot : setupDraftSlot;
    if (draftActions.parentElement !== setupDraftParent) setupDraftParent.appendChild(draftActions);
    const hideSetupDraftActions = isMobile && hasImage;
    draftActions.classList.toggle('hidden', hideSetupDraftActions);
    if (hideSetupDraftActions) AppState.draftDrawerOpen = false;
    const isCompactSetup = isMobile || isTablet;
    const mobileUploadSetup = isMobile && hasImage;
    activeShell.style.gridTemplateColumns = isCompactSetup ? 'minmax(0, 1fr)' : 'minmax(0, 1fr) 380px';
    activeShell.style.gridTemplateRows = mobileUploadSetup
        ? 'auto auto'
        : (isCompactSetup ? 'minmax(360px, 42dvh) auto' : '');
    activeShell.style.gap = mobileUploadSetup ? '0' : (isMobile ? '12px' : (isTablet ? '16px' : '20px'));
    sidePanel.style.display = showMobileHome ? 'none' : (isCompactSetup ? 'grid' : '');
    sidePanel.style.gridTemplateColumns = isTablet && hasImage ? 'minmax(0, 1fr) 280px' : '';
    sidePanel.style.gridTemplateRows = '';
    sidePanel.style.alignItems = mobileUploadSetup ? 'stretch' : (isCompactSetup ? 'start' : '');
    sidePanel.style.minHeight = isCompactSetup ? '0' : '';
    sidePanel.style.position = '';
    sidePanel.style.top = '';
    sidePanel.style.left = '';
    sidePanel.style.right = '';
    sidePanel.style.bottom = '';
    sidePanel.style.width = isMobile ? '100%' : '';
    sidePanel.style.height = '';
    sidePanel.style.zIndex = '';
    sidePanel.style.pointerEvents = '';
    sidePanel.style.overflow = isMobile ? 'visible' : '';
    if (topActions) {
        topActions.style.display = 'none';
        topActions.style.gridColumn = '';
        topActions.style.margin = '';
        topActions.style.borderRadius = '';
        topActions.style.position = '';
        topActions.style.zIndex = '';
    }
    if (tabletTabs) tabletTabs.style.display = 'none';
    if (settingsPanel) {
        settingsPanel.style.maxHeight = isMobile ? '' : (isTablet ? '47vh' : '');
        settingsPanel.style.overflow = isMobile ? 'visible' : '';
        settingsPanel.style.overflowY = !isMobile && isCompactSetup ? 'auto' : '';
    }
    if (settingsContent) {
        settingsContent.style.display = isTablet ? 'grid' : '';
        settingsContent.style.gridTemplateColumns = isTablet ? 'minmax(220px, 1fr) minmax(240px, 1fr)' : '';
        settingsContent.style.alignItems = isTablet ? 'start' : '';
        settingsContent.style.gap = isTablet ? '16px' : '';
    }
    if (colorListPanel) {
        colorListPanel.style.maxHeight = '';
        colorListPanel.style.overflowY = '';
    }
    draftActions.style.width = hasImage ? '' : '280px';
    draftActions.style.margin = hasImage ? '' : '0 auto';
    draftActions.style.gridColumn = '';
    draftActions.style.gridTemplateColumns = 'minmax(0, 1fr)';
    if (draftPrimaryControl) draftPrimaryControl.style.gridTemplateColumns = 'minmax(0, 1fr)';
    if (draftDrawer) {
        draftDrawer.style.position = isMobile ? 'fixed' : '';
        draftDrawer.style.top = isMobile ? 'auto' : 'calc(100% + 12px)';
        draftDrawer.style.bottom = isMobile ? '24px' : 'auto';
        draftDrawer.style.left = isMobile ? '12px' : '50%';
        draftDrawer.style.right = isMobile ? '12px' : 'auto';
        draftDrawer.style.width = isMobile ? 'auto' : 'min(420px, calc(100vw - 48px))';
        draftDrawer.style.transform = isMobile ? '' : 'translateX(-50%)';
        draftDrawer.style.maxHeight = isMobile ? 'calc(100dvh - 72px)' : '';
        draftDrawer.style.overflowY = isMobile ? 'auto' : '';
        draftDrawer.style.overscrollBehavior = isMobile ? 'contain' : '';
        draftDrawer.style.zIndex = isMobile ? '240' : '';
    }
}

export function zoomWorkbenchComparePreview(deltaY) {
    if (!isWorkbenchLayout() || !AppState.image || !hasWorkbenchPattern() || !AppState.comparePreviewVisible) return;
    const nextScale = clamp((AppState.comparePreviewScale || 1) * (deltaY < 0 ? 1.1 : 0.9), 0.1, 8);
    AppState.comparePreviewScale = nextScale;
    updateWorkbenchComparePreview(false);
}

let desktopEntryPatternId = null;
let mobileEntryPatternId = null;

// Presentation only: closing a hint never cancels or changes the editing tool.
let operationHintKey = null;
let dismissedOperationHintKey = null;
function syncWorkbenchOperationHint(enabled) {
    const panel = document.getElementById('workbench-operation-hint');
    if (!panel) return;
    const replacing = AppState.batchReplace?.active && AppState.batchReplace.origin === 'palette'
        && AppState.batchReplace.mode === 'from_canvas' && AppState.editor?.activeTool === 'eyedropper';
    const edge = AppState.editor?.activeTool === 'edge' && AppState.edgeSelectionMode;
    const kind = enabled && (replacing ? 'replace' : edge ? 'edge' : null);
    const key = kind ? `${AppState.colorSelectionPatternId}:${kind}` : null;
    if (key !== operationHintKey) dismissedOperationHintKey = null;
    operationHintKey = key;
    panel.classList.toggle('hidden', !kind || key === dismissedOperationHintKey);
    if (!kind) return;
    const color = replacing
        ? getCurrentPalette().find(item => String(item.id) === String(AppState.batchReplace.sourceColorId))
        : AppState.paintColor;
    if (!color || color.id === 'NONE') { panel.classList.add('hidden'); return; }
    panel.dataset.kind = kind;
    panel.querySelector('.operation-hint-icon').src = `assets/figma-ui/operation-${kind}.svg`;
    panel.querySelector('.operation-hint-message').textContent = replacing ? '吸取颜色替换全部' : '点击为边框上色';
    panel.querySelector('.operation-hint-current').hidden = replacing;
    panel.querySelector('.operation-hint-escape').hidden = !replacing;
    const swatch = panel.querySelector('.operation-hint-color');
    swatch.textContent = color.id;
    swatch.style.backgroundColor = `rgb(${color.r}, ${color.g}, ${color.b})`;
    swatch.style.color = getPaletteTextColor(color);
    panel.querySelector('.operation-hint-close').onclick = () => {
        dismissedOperationHintKey = operationHintKey;
        panel.classList.add('hidden');
    };
}

export function updateWorkbenchUI() {
    hidePickerColorPreview();
    if (!isWorkbenchLayout()) return;
    document.getElementById('precision-mode-select')?.closest('div')?.classList.add('hidden');
    document.getElementById('color-match-mode-select')?.closest('div')?.classList.add('hidden');
    document.getElementById('dithering-toggle')?.closest('label')?.classList.add('hidden');
    const hasImage = Boolean(AppState.image);
    const hasPattern = hasWorkbenchPattern();
    setHidden('image-adjustments-panel', hasPattern || !hasImage);
    syncImageAdjustmentControls();
    if (!hasPattern) unsavedEntryBaseline = null;
    if (hasPattern && unsavedEntryBaseline?.patternId !== AppState.colorSelectionPatternId) {
        unsavedEntryBaseline = {
            patternId: AppState.colorSelectionPatternId,
            content: captureWorkbenchReturnContent()
        };
    }
    if (!hasPattern) {
        desktopEntryPatternId = null;
        mobileEntryPatternId = null;
    }
    if (hasPattern && getWorkbenchViewportMode() === 'mobile' && mobileEntryPatternId !== AppState.colorSelectionPatternId) {
        mobileEntryPatternId = AppState.colorSelectionPatternId;
        setActiveEditorTool('pan');
    }
    if (hasPattern && getWorkbenchViewportMode() === 'desktop' && desktopEntryPatternId !== AppState.colorSelectionPatternId) {
        desktopEntryPatternId = AppState.colorSelectionPatternId;
        AppState.editor.activeTool = 'pan';
    }
    const mirrorButton = document.getElementById('workbench-top-mirror-visual');
    if (mirrorButton) {
        mirrorButton.classList.toggle('is-active', hasPattern && AppState.isMirrored);
        mirrorButton.setAttribute('aria-pressed', String(hasPattern && AppState.isMirrored));
    }
    const hasPixelArt = Boolean(AppState.pixelArtData) && !hasPattern;
    const isMobile = isWorkbenchMobileLayout();
    const mobileUploadSetup = isMobile && hasImage && !hasPattern;
    if (!mobileUploadSetup) mobileSourcePreview = null;
    renderMobileUploadControls(mobileUploadSetup);
    applyWorkbenchLayoutMode(hasPattern);
    const isTablet = isWorkbenchTabletLayout();
    const toolbarCollapsed = false;
    if (hasPattern && getWorkbenchViewportMode() === 'desktop' && AppState.workbenchTabletPanel === 'settings') AppState.workbenchTabletPanel = null;
    const tabletPanel = ['settings', 'colors'].includes(AppState.workbenchTabletPanel)
        ? AppState.workbenchTabletPanel
        : null;
    const settingsCollapsed = false;
    const showSettingsPanel = hasPattern ? tabletPanel === 'settings' : !isMobile || hasImage;
    const showColorListPanel = hasPattern && tabletPanel === 'colors';
    const compareVisible = hasPattern && hasImage && AppState.comparePreviewVisible;
    setHidden('workbench-upload-empty', hasImage || hasPattern);
    setHidden('workbench-change-image', isMobile || (!hasImage && !hasPattern));
    setHidden('workbench-preview-empty', !hasImage || hasPattern || hasPixelArt || isMobile);
    setHidden('workbench-stage', false);
    setHidden('workbench-source-preview', !hasImage || hasPattern);
    setHidden('result-canvas', !hasPattern);
    setHidden('workbench-single-stage', hasPattern);
    setHidden('workbench-edit-stage', !hasPattern);
    setHidden('toggle-compare-preview-btn', !hasPattern);
    setHidden('compare-source-pane', !compareVisible);
    // The tool palette stays available while editing; only the active tool changes.
    const desktopToolbar = getWorkbenchViewportMode() === 'desktop';
    const desktopPaletteVisible = desktopToolbar && (AppState.palettePanelOpen || AppState.allColorsPanelOpen);
    setHidden('workbench-edit-toolbar', !hasPattern || toolbarCollapsed || desktopToolbar);
    setHidden('workbench-figma-main-toolbar', !hasPattern || !desktopToolbar);
    setHidden('workbench-figma-brush-toolbar', !hasPattern || !desktopToolbar || desktopPaletteVisible || !['brush', 'bucket', 'edge'].includes(AppState.editor?.activeTool || 'brush'));
    setHidden('workbench-figma-eraser-toolbar', !hasPattern || !desktopToolbar || desktopPaletteVisible || !['eraser', 'area-erase', 'color-eraser'].includes(AppState.editor?.activeTool));
    syncWorkbenchOperationHint(hasPattern && desktopToolbar && !desktopPaletteVisible);
    const brushMenu = document.querySelector('[data-tool-menu="brush"]');
    const eraserMenu = document.querySelector('[data-tool-menu="eraser"]');
    const brushMenuTarget = desktopToolbar
        ? document.getElementById('figma-main-brush-wrap')
        : document.getElementById('toggle-fill-btn')?.parentElement;
    const eraserMenuTarget = desktopToolbar
        ? document.getElementById('figma-main-eraser-wrap')
        : document.getElementById('toggle-delete-btn')?.parentElement;
    if (brushMenu && brushMenuTarget && brushMenu.parentElement !== brushMenuTarget) brushMenuTarget.appendChild(brushMenu);
    if (eraserMenu && eraserMenuTarget && eraserMenu.parentElement !== eraserMenuTarget) eraserMenuTarget.appendChild(eraserMenu);
    setHidden('collapse-edit-toolbar-btn', true);
    setHidden('expand-edit-toolbar-btn', true);
    setHidden('workbench-active-toolbar', true);
    setHidden('workbench-color-panel-empty', hasPattern);
    setHidden('color-stats', !hasPattern);
    setHidden('workbench-side-panel', hasPattern && !tabletPanel);
    setHidden('workbench-top-actions', !hasPattern);
    setHidden('workbench-top-edit-actions', !hasPattern);
    const editActions = document.getElementById('workbench-top-edit-actions');
    const topActions = document.getElementById('workbench-top-actions');
    const mobileViewControls = document.getElementById('mobile-editor-view-controls');
    if (editActions && mobileViewControls && topActions) {
        if (hasPattern && isMobile) {
            if (editActions.parentElement !== mobileViewControls) mobileViewControls.append(editActions);
        } else if (editActions.parentElement !== topActions) {
            topActions.insertBefore(editActions, document.getElementById('quality-check-btn'));
        }
    }
    setHidden('mobile-editor-view-controls', !hasPattern || !isMobile);
    const sidePanel = document.getElementById('workbench-side-panel');
    if (sidePanel && hasPattern) {
        sidePanel.style.display = tabletPanel ? 'block' : 'none';
        sidePanel.style.pointerEvents = tabletPanel ? 'auto' : 'none';
    }
    setHidden('workbench-settings-panel', !showSettingsPanel);
    setHidden('workbench-color-list-panel', !showColorListPanel);
    setHidden('mobile-crop-actions', true);
    setHidden('mobile-crop-confirm-actions', true);
    setHidden('next-to-step-4', !hasPattern);
    setHidden('workbench-generate-actions', hasPattern || isMobile);
    setHidden('legacy-generate-pattern-btn', true);
    setHidden('apply-workbench-settings-btn', !hasPattern);
    setHidden('toggle-workbench-settings-btn', mobileUploadSetup);
    setHidden('workbench-settings-content', settingsCollapsed);
    setText('generate-pattern-label', isWorkbenchLayout() ? '生成预览' : (hasPattern ? '更新拼豆图纸' : '生成拼豆图纸'));
    setText('pixel-art-status', hasPixelArt ? '预览已生成' : '未生成预览');
    setText('workbench-settings-summary', getWorkbenchSettingsSummary());
    setText('workbench-settings-toggle-label', settingsCollapsed ? '展开' : '收起');
    setText('workbench-pattern-title', String(AppState.patternName || '').trim() || '未命名图纸');
    syncWorkbenchRename();
    setText('workbench-pattern-meta', `${AppState.gridWidth}x${AppState.gridHeight} · ${AppState.brand === 'mard' ? `MARD ${AppState.mardSet}色` : AppState.brand.toUpperCase()}`);
    const patternNameInput = document.getElementById('pattern-name-input');
    if (patternNameInput && document.activeElement !== patternNameInput) {
        patternNameInput.value = AppState.patternName || '';
    }
    syncBrandControls();
    syncMobileColorLimitDisplay();
    renderMobileSettingsModal();
    const settingsTab = document.getElementById('show-workbench-settings-panel-btn');
    const colorsTab = document.getElementById('show-workbench-colors-panel-btn');
    if (settingsTab) {
        const active = tabletPanel === 'settings';
        settingsTab.classList.toggle('is-active', desktopToolbar && hasPattern && active);
        if (desktopToolbar) settingsTab.setAttribute('aria-pressed', String(hasPattern && active));
        else settingsTab.removeAttribute('aria-pressed');
        settingsTab.classList.toggle('bg-gray-900', active);
        settingsTab.classList.toggle('text-white', active);
        settingsTab.classList.toggle('bg-gray-100', !active);
        settingsTab.classList.toggle('text-gray-700', !active);
        settingsTab.setAttribute('aria-expanded', String(active));
    }
    if (colorsTab) {
        const active = tabletPanel === 'colors';
        colorsTab.classList.toggle('bg-gray-900', active);
        colorsTab.classList.toggle('text-white', active);
        colorsTab.classList.toggle('bg-gray-100', !active);
        colorsTab.classList.toggle('text-gray-700', !active);
        colorsTab.setAttribute('aria-expanded', String(active));
    }
    if (hasPattern) refreshQualityIssues();
    else AppState.qualityIssues = [];
    setText('quality-check-label', '排查');
    document.getElementById('quality-check-btn')?.setAttribute('aria-pressed', String(AppState.qualityOverlayVisible));
    mountMobilePaletteSheet(isMobile);
    renderPalettePanel();
    renderAllColorsPanel();
    const mobileEditor = isMobile && hasPattern && AppState.currentStep === 3;
    syncMobilePaletteSheet(mobileEditor);
    syncMobilePaletteHint(mobileEditor);
    syncRecentColorChips();
    const generateBtn = document.getElementById('generate-pattern-btn');
    if (generateBtn) {
        const generateLabel = document.getElementById('generate-pattern-label');
        if (generateLabel && isWorkbenchLayout()) {
            generateLabel.textContent = '生成预览';
        }
        generateBtn.classList.toggle('hidden', AppState.patternPreviewVisible);
        generateBtn.disabled = !hasImage;
        generateBtn.classList.toggle('opacity-40', !hasImage);
        generateBtn.classList.toggle('cursor-not-allowed', !hasImage);
    }
    const pixelArtBtn = document.getElementById('generate-pixel-art-btn');
    if (pixelArtBtn) {
        pixelArtBtn.disabled = !hasImage;
        pixelArtBtn.textContent = hasPixelArt ? '重新生成像素预览' : '生成像素预览';
        pixelArtBtn.classList.toggle('hidden', isWorkbenchLayout());
        pixelArtBtn.classList.toggle('opacity-40', !hasImage);
        pixelArtBtn.classList.toggle('cursor-not-allowed', !hasImage);
    }
    const legacyGenerateBtn = document.getElementById('legacy-generate-pattern-btn');
    if (legacyGenerateBtn) {
        legacyGenerateBtn.disabled = !hasImage;
        legacyGenerateBtn.classList.toggle('opacity-40', !hasImage);
        legacyGenerateBtn.classList.toggle('cursor-not-allowed', !hasImage);
    }
    const qualityCheckBtn = document.getElementById('quality-check-btn');
    if (qualityCheckBtn) {
        qualityCheckBtn.classList.toggle('bg-primary', AppState.qualityOverlayVisible);
        qualityCheckBtn.classList.toggle('text-white', AppState.qualityOverlayVisible);
    }
    const exportBtn = document.getElementById('next-to-step-4');
    if (exportBtn) {
        exportBtn.disabled = !hasPattern;
        exportBtn.classList.toggle('opacity-40', !hasPattern);
        exportBtn.classList.toggle('cursor-not-allowed', !hasPattern);
    }
    const topUndoBtn = document.getElementById('workbench-top-undo-btn');
    if (topUndoBtn) {
        topUndoBtn.disabled = !AppState.editor.undoStack.length;
        topUndoBtn.classList.toggle('is-disabled', !AppState.editor.undoStack.length);
    }
    const topRedoBtn = document.getElementById('workbench-top-redo-btn');
    if (topRedoBtn) {
        topRedoBtn.disabled = !AppState.editor.redoStack.length;
        topRedoBtn.classList.toggle('is-disabled', !AppState.editor.redoStack.length);
    }
    const figmaUndoBtn = document.getElementById('figma-main-undo-btn');
    const figmaRedoBtn = document.getElementById('figma-main-redo-btn');
    if (figmaUndoBtn) figmaUndoBtn.disabled = !AppState.editor.undoStack.length;
    if (figmaRedoBtn) figmaRedoBtn.disabled = !AppState.editor.redoStack.length;
    const topCancelBtn = document.getElementById('workbench-top-cancel-btn');
    if (topCancelBtn) {
        topCancelBtn.disabled = AppState.editMode === 'none';
        topCancelBtn.classList.toggle('hidden', AppState.editMode === 'none');
    }
    const modeLabel = AppState.fillMode
        ? (AppState.fillColorId
            ? `填色 ${AppState.fillColorId}`
            : '取色填色')
        : AppState.eyedropperMode
            ? '吸色'
            : AppState.clearBaseMode
            ? '移除底色'
        : AppState.colorEraseMode
            ? '按颜色擦除'
            : AppState.deleteMode
            ? '删除色块'
            : AppState.edgeSelectionMode
                ? '边缘调整'
                : '编辑';
    document.getElementById('toggle-fill-btn')?.classList.toggle('is-active', AppState.fillMode);
    document.getElementById('eyedropper-tool-btn')?.classList.toggle('is-active', AppState.eyedropperMode);
    document.getElementById('toggle-delete-btn')?.classList.toggle('is-active', AppState.deleteMode);
    document.getElementById('toggle-edge-adjust-btn')?.classList.toggle('is-active', AppState.edgeSelectionMode);
    document.getElementById('toggle-clear-base-btn')?.classList.toggle('is-active', AppState.clearBaseMode);
    const activeTool = AppState.editor?.activeTool || 'brush';
    document.getElementById('result-canvas')?.classList.toggle('cursor-grab', activeTool === 'pan');
    document.getElementById('result-canvas')?.classList.toggle('cursor-crosshair', activeTool === 'eyedropper');
    document.querySelectorAll('#workbench-figma-main-toolbar [data-main-tool]').forEach((button) => {
        const selected = desktopPaletteVisible ? button.dataset.mainTool === 'palette' : (button.dataset.mainTool === 'brush' && ['brush', 'bucket', 'edge'].includes(activeTool))
            || (button.dataset.mainTool === 'eraser' && ['eraser', 'area-erase', 'color-eraser'].includes(activeTool))
            || button.dataset.mainTool === activeTool
            || (button.dataset.mainTool === 'palette' && AppState.allColorsPanelOpen);
        button.classList.toggle('is-active', selected);
        button.setAttribute('aria-pressed', String(selected));
    });
    syncEditorToolVisualState();
    const mobileToolbar = document.getElementById('workbench-edit-toolbar');
    if (mobileToolbar && isMobile) {
        const paletteOpen = AppState.palettePanelOpen || AppState.allColorsPanelOpen;
        const activeGroup = paletteOpen ? 'palette'
            : ['brush', 'bucket', 'edge'].includes(activeTool) ? 'brush'
            : ['eraser', 'area-erase', 'color-eraser'].includes(activeTool) ? 'eraser' : activeTool;
        mobileToolbar.dataset.activeGroup = activeGroup;
        document.getElementById('mobile-pan-tool-btn')?.setAttribute('aria-pressed', String(activeTool === 'pan' && !paletteOpen));
        for (const button of mobileToolbar.querySelectorAll('[data-tool-menu] [data-tool-action]')) {
            const selected = button.dataset.toolAction === activeTool
                || (button.dataset.toolAction === 'color-erase' && activeTool === 'color-eraser');
            button.setAttribute('aria-pressed', String(selected));
            const badge = button.querySelector('.mobile-brush-color');
            const color = AppState.paintColor;
            if (badge) {
                badge.hidden = !selected || !color || color.id === 'NONE';
                if (!badge.hidden) {
                    badge.textContent = color.id;
                    badge.style.setProperty('--mobile-brush-swatch', `rgb(${color.r}, ${color.g}, ${color.b})`);
                }
            }
        }
    }
    const compareSourceFrame = document.getElementById('compare-source-frame');
    const compareSourcePreview = document.getElementById('compare-source-preview');
    const shouldUseOriginalPickerCursor = AppState.fillMode && compareVisible;
    if (compareSourceFrame) {
        compareSourceFrame.classList.toggle('cursor-crosshair', shouldUseOriginalPickerCursor);
    }
    if (compareSourcePreview) {
        compareSourcePreview.classList.toggle('cursor-crosshair', shouldUseOriginalPickerCursor);
    }
    updateWorkbenchCursors(compareVisible);
    const compareBtn = document.getElementById('toggle-compare-preview-btn');
    if (compareBtn) {
        compareBtn.textContent = !hasImage ? '没有原图' : compareVisible ? '收起原图' : '对比原图';
        compareBtn.disabled = !hasImage;
        compareBtn.setAttribute('aria-disabled', String(!hasImage));
        compareBtn.setAttribute('aria-expanded', String(compareVisible));
    }
    const resultPane = document.getElementById('result-pane');
    const editStage = document.getElementById('workbench-edit-stage');
    const resultContainer = document.getElementById('result-container');
    const resultCanvas = document.getElementById('result-canvas');
    // Only mobile uses a vertical split. Preserve the viewed grid center and relative zoom.
    const mobileCompare = isMobile && compareVisible;
    const originalPane = document.getElementById('compare-source-pane');
    if (originalPane) originalPane.dataset.hasOriginal = String(hasImage);
    const splitChanged = editStage && (editStage.dataset.mobileCompare === 'true') !== mobileCompare;
    const oldWidth = resultContainer?.clientWidth;
    const oldHeight = resultContainer?.clientHeight;
    if (editStage) editStage.dataset.mobileCompare = String(mobileCompare);
    if (isMobile && splitChanged && resultCanvas && oldWidth && oldHeight) {
        const nextFit = getResetZoomState(resultContainer, resultCanvas).fitScale;
        const zoom = AppState.zoomState;
        const ratio = nextFit / (zoom.fitScale || nextFit);
        zoom.x = resultContainer.clientWidth / 2 - (oldWidth / 2 - zoom.x) * ratio;
        zoom.y = resultContainer.clientHeight / 2 - (oldHeight / 2 - zoom.y) * ratio;
        zoom.scale *= ratio;
        zoom.fitScale = nextFit;
        updateResultTransform(resultCanvas, zoom, document.getElementById('zoom-reset-btn'));
    }
    if (isMobile) {
        const note = document.querySelector('#compare-source-pane p + p');
        if (note) note.textContent = '双指缩放，拖动查看';
    } else {
        const note = document.querySelector('#compare-source-pane p + p');
        if (note) note.textContent = '滚轮缩放，按钮重置';
    }
    if (resultPane) {
        const paneLeft = compareVisible && !isMobile ? '34%' : '0%';
        if (resultPane.style.left !== paneLeft) {
            resultPane.style.left = paneLeft;
            renderFixedRuler();
        }
    }
    if (!mobileUploadSetup) renderWorkbenchCropOverlay();
    if (hasImage && !hasPattern) {
        if (AppState.pixelArtData) renderPixelArtPreview();
        else updateWorkbenchSourcePreview();
    }
    if (hasImage && compareVisible) {
        updateWorkbenchComparePreview(false);
    }
    renderPatternPreviewLayer();
    renderDraftBox();
}

/**
 * 切换页面步骤
 * @param {number} step - 步骤编号（1-4）
 */
export function goToStep(step) {
    document.querySelectorAll('.step-section').forEach(el => el.classList.remove('active'));
    const stepNames = ['home', 'settings', 'editor', 'export'];
    // Workbench upload/setup/editor share step-settings; step-home is an empty legacy shell.
    const targetStep = isWorkbenchLayout() && (step === 1 || step === 3) ? 2 : step;
    document.querySelector(`#step-${stepNames[targetStep - 1]}`).classList.add('active');
    AppState.currentStep = step;

    // 根据步骤初始化对应视图
    if (step === 2) initSettingsView();
    if (step === 3) initEditorView();
    if (step === 4) initExportView();
    updateWorkbenchUI();
}

/**
 * 初始化设置页（Step 2）
 */
function initSettingsView() {
    if (!AppState.image) return;
    
    const sourceCanvas = document.getElementById('source-canvas');
    const ctxSource = sourceCanvas.getContext('2d', { willReadFrequently: true });
    const container = document.getElementById('canvas-container');
    const img = AppState.image;

    // 计算预览区域尺寸
    const maxWidth = isWorkbenchLayout()
        ? Math.max(220, Math.min(container.parentElement.clientWidth - 24, 360))
        : window.innerWidth * 0.9;
    const maxHeight = isWorkbenchLayout() ? 220 : window.innerHeight * 0.65;
    const imgRatio = img.width / img.height;
    const containerRatio = maxWidth / maxHeight;
    
    let finalWidth, finalHeight;
    if (imgRatio > containerRatio) {
        finalWidth = maxWidth;
        finalHeight = maxWidth / imgRatio;
    } else {
        finalHeight = maxHeight;
        finalWidth = maxHeight * imgRatio;
    }

    container.style.width = `${finalWidth}px`;
    container.style.height = `${finalHeight}px`;
    sourceCanvas.width = img.width;
    sourceCanvas.height = img.height;
    ctxSource.drawImage(img, 0, 0, sourceCanvas.width, sourceCanvas.height);

    // The initial undo entry and crop detector can read the same snapshot.
    const mobileSetup = isMobileUploadSetup();
    AppState.originalImageData = ctxSource.getImageData(0, 0, sourceCanvas.width, sourceCanvas.height);
    AppState.history = [mobileSetup ? AppState.originalImageData
        : ctxSource.getImageData(0, 0, sourceCanvas.width, sourceCanvas.height)];
    AppState.cropRect = detectContentCropRect(mobileSetup ? AppState.originalImageData : undefined) || getDefaultCropRect();
    AppState.cropInteraction = null;
    AppState.comparePreviewVisible = false;
    updateUndoButton();

    if (mobileSetup) {
        updateGridDimensions({ refreshUI: false });
        return;
    }
    updateGridDimensions();
    updateWorkbenchSourcePreview();
    updateWorkbenchUI();
}

/**
 * 更新网格尺寸
 */
export function updateGridDimensions({ refreshUI = true } = {}) {
    const slider = document.getElementById('grid-size-slider');
    const sizeDisplay = document.getElementById('grid-size-display');
    const hadPattern = hasWorkbenchPattern();
    const val = parseInt(slider.value);
    const ratio = getActiveSourceRatio();
    let nextGridWidth;
    let nextGridHeight;
    
    mobileUploadGridApplied = isMobileUploadSetup();
    if (mobileUploadGridApplied) {
        ({ width: nextGridWidth, height: nextGridHeight } = getMobileUploadSize(mobileUploadLongEdge, ratio));
    } else if (ratio >= 1) {
        nextGridWidth = val;
        nextGridHeight = Math.round(val / ratio);
    } else {
        nextGridHeight = val;
        nextGridWidth = Math.round(val * ratio);
    }
    
    sizeDisplay.innerText = `${nextGridWidth}x${nextGridHeight}`;
    if (hadPattern) {
        AppState.pendingGridWidth = nextGridWidth;
        AppState.pendingGridHeight = nextGridHeight;
        updateBoardSizeUI(nextGridWidth, nextGridHeight);
        if (refreshUI) updateWorkbenchUI();
        return;
    }

    AppState.gridWidth = nextGridWidth;
    AppState.gridHeight = nextGridHeight;
    AppState.pendingGridWidth = null;
    AppState.pendingGridHeight = null;
    if (!hasWorkbenchPattern()) {
        AppState.pixelData = [];
        AppState.isMirrored = false;
        AppState.generatedPixelData = null;
        AppState.patternPreviewVisible = false;
        AppState.patternPreviewPixelData = null;
        AppState.patternPreviewPixelArtData = null;
        AppState.stagedPixelData = null;
        AppState.stagedActions = [];
        AppState.qualityIssues = [];
        AppState.qualityOverlayVisible = false;
        AppState.pixelArtData = null;
    }
    updateBoardSizeUI();
    if (refreshUI) updateWorkbenchUI();
}

/**
 * 更新板子尺寸 UI
 */
function updateBoardSizeUI(gridWidth = AppState.gridWidth, gridHeight = AppState.gridHeight) {
    const boardSizeDisplay = document.getElementById('board-size-display');
    const maxDim = Math.max(gridWidth, gridHeight);
    if (maxDim <= 52) {
        boardSizeDisplay.innerText = '52板';
        boardSizeDisplay.className = 'text-[10px] px-1.5 py-0.5 rounded-md font-bold bg-blue-100 text-blue-600';
    } else {
        boardSizeDisplay.innerText = '104板';
        boardSizeDisplay.className = 'text-[10px] px-1.5 py-0.5 rounded-md font-bold bg-purple-100 text-purple-600';
    }
}

/**
 * 更新背景移除撤回按钮状态
 */
export function updateUndoButton() {
    const btn = document.getElementById('undo-bg-btn');
    if (!btn) return;
    if (AppState.history.length > 1) {
        btn.disabled = false;
        btn.classList.remove('text-gray-400');
        btn.classList.add('text-gray-700');
    } else {
        btn.disabled = true;
        btn.classList.add('text-gray-400');
        btn.classList.remove('text-gray-700');
    }
}

function getSourceCanvasPoint(event) {
    const sourceCanvas = document.getElementById('source-canvas');
    if (!sourceCanvas) return null;

    const rect = sourceCanvas.getBoundingClientRect();
    const pointer = event.touches ? event.touches[0] : event.changedTouches ? event.changedTouches[0] : event;
    const displayX = pointer.clientX - rect.left;
    const displayY = pointer.clientY - rect.top;
    const scaleX = sourceCanvas.width / rect.width;
    const scaleY = sourceCanvas.height / rect.height;

    return {
        displayX,
        displayY,
        canvasX: Math.max(0, Math.min(sourceCanvas.width - 1, Math.floor(displayX * scaleX))),
        canvasY: Math.max(0, Math.min(sourceCanvas.height - 1, Math.floor(displayY * scaleY)))
    };
}

function getBgSelectionOverlay() {
    const container = document.getElementById('canvas-container');
    if (!container) return null;

    let overlay = document.getElementById('bg-selection-overlay');
    if (!overlay) {
        overlay = document.createElement('div');
        overlay.id = 'bg-selection-overlay';
        overlay.className = 'absolute border-2 border-primary bg-primary/20 pointer-events-none hidden z-20';
        container.appendChild(overlay);
    }
    return overlay;
}

function updateBgSelectionOverlay(start, current) {
    const overlay = getBgSelectionOverlay();
    if (!overlay) return;

    const sourceCanvas = document.getElementById('source-canvas');
    const container = document.getElementById('canvas-container');
    const canvasRect = sourceCanvas.getBoundingClientRect();
    const containerRect = container.getBoundingClientRect();
    const offsetX = canvasRect.left - containerRect.left;
    const offsetY = canvasRect.top - containerRect.top;
    const left = Math.min(start.displayX, current.displayX);
    const top = Math.min(start.displayY, current.displayY);
    const width = Math.abs(current.displayX - start.displayX);
    const height = Math.abs(current.displayY - start.displayY);

    overlay.style.left = `${left + offsetX}px`;
    overlay.style.top = `${top + offsetY}px`;
    overlay.style.width = `${width}px`;
    overlay.style.height = `${height}px`;
    overlay.classList.remove('hidden');
}

function clearBgSelectionOverlay() {
    const overlay = document.getElementById('bg-selection-overlay');
    if (overlay) {
        overlay.classList.add('hidden');
        overlay.style.width = '0px';
        overlay.style.height = '0px';
    }
}

function pushSourceCanvasHistory(sourceCanvas) {
    const ctx = sourceCanvas.getContext('2d');
    AppState.history.push(ctx.getImageData(0, 0, sourceCanvas.width, sourceCanvas.height));
    if (AppState.history.length > 10) AppState.history.shift();
    updateUndoButton();
}

function removeSelectedBackgroundRect(start, end) {
    const sourceCanvas = document.getElementById('source-canvas');
    if (!sourceCanvas) return false;

    const x1 = Math.min(start.canvasX, end.canvasX);
    const y1 = Math.min(start.canvasY, end.canvasY);
    const x2 = Math.max(start.canvasX, end.canvasX);
    const y2 = Math.max(start.canvasY, end.canvasY);
    const width = x2 - x1 + 1;
    const height = y2 - y1 + 1;
    if (width < 2 || height < 2) return false;

    const ctx = sourceCanvas.getContext('2d');
    const imageData = ctx.getImageData(0, 0, sourceCanvas.width, sourceCanvas.height);
    const data = imageData.data;

    for (let y = y1; y <= y2; y++) {
        for (let x = x1; x <= x2; x++) {
            data[(y * sourceCanvas.width + x) * 4 + 3] = 0;
        }
    }

    ctx.putImageData(imageData, 0, 0);
    pushSourceCanvasHistory(sourceCanvas);
    return true;
}

/**
 * 撤销背景移除
 */
export function undoBgRemoval() {
    if (AppState.history.length > 1) {
        AppState.history.pop();
        const lastData = AppState.history[AppState.history.length - 1];
        const sourceCanvas = document.getElementById('source-canvas');
        sourceCanvas.getContext('2d').putImageData(lastData, 0, 0);
        updateUndoButton();
    }
}

/**
 * 切换背景移除模式
 */
export function toggleBgRemovalMode() {
    AppState.isBgRemoving = !AppState.isBgRemoving;
    AppState.bgRemovalSelection = null;
    clearBgSelectionOverlay();
    const tip = document.getElementById('bg-remove-tip');
    const btn = document.getElementById('remove-bg-btn');
    const tolerancePanel = document.getElementById('tolerance-panel');
    const cleanBtn = document.getElementById('clean-fragments-btn');
    
    if (AppState.isBgRemoving) {
        tip.classList.replace('hidden', 'flex');
        tolerancePanel.classList.replace('hidden', 'flex');
        cleanBtn.classList.remove('hidden');
        btn.classList.add('bg-primary', 'text-white');
        btn.classList.remove('bg-white');
        btn.querySelector('span').innerText = '退出移除';
    } else {
        tip.classList.replace('flex', 'hidden');
        tolerancePanel.classList.replace('flex', 'hidden');
        cleanBtn.classList.add('hidden');
        btn.classList.replace('bg-primary', 'bg-white');
        btn.classList.remove('text-white');
        btn.querySelector('span').innerText = '点击图片移除背景';
    }
    updateWorkbenchCursors(AppState.comparePreviewVisible);
}

export function startBgRemovalSelection(event) {
    if (!AppState.isBgRemoving) return false;

    const point = getSourceCanvasPoint(event);
    if (!point) return false;

    AppState.bgRemovalSelection = {
        start: point,
        current: point,
        isDragging: true,
        didDrag: false,
        suppressNextClick: false
    };
    clearBgSelectionOverlay();
    return true;
}

export function moveBgRemovalSelection(event) {
    const selection = AppState.bgRemovalSelection;
    if (!AppState.isBgRemoving || !selection || !selection.isDragging) return false;

    const point = getSourceCanvasPoint(event);
    if (!point) return false;

    selection.current = point;
    const dx = Math.abs(point.displayX - selection.start.displayX);
    const dy = Math.abs(point.displayY - selection.start.displayY);
    if (dx >= 6 || dy >= 6) {
        selection.didDrag = true;
        updateBgSelectionOverlay(selection.start, point);
    }
    return true;
}

export function endBgRemovalSelection(event) {
    const selection = AppState.bgRemovalSelection;
    if (!AppState.isBgRemoving || !selection || !selection.isDragging) return false;

    const point = getSourceCanvasPoint(event) || selection.current;
    selection.isDragging = false;
    clearBgSelectionOverlay();

    if (!selection.didDrag) return false;

    const removed = removeSelectedBackgroundRect(selection.start, point);
    AppState.bgRemovalSelection = { suppressNextClick: true };
    if (removed) {
        toggleBgRemovalMode();
    }
    return true;
}

/**
 * 处理原图 Canvas 点击移除背景
 */
export function handleCanvasClick(e) {
    if (!AppState.isBgRemoving) return;
    if (AppState.bgRemovalSelection?.suppressNextClick) {
        AppState.bgRemovalSelection = null;
        return;
    }

    const sourceCanvas = document.getElementById('source-canvas');
    const point = getSourceCanvasPoint(e);
    if (!sourceCanvas || !point) return;

    const ctx = sourceCanvas.getContext('2d');
    const tolerance = parseInt(document.getElementById('tolerance-slider').value);
    const imageData = ctx.getImageData(0, 0, sourceCanvas.width, sourceCanvas.height);

    const resultData = removeBackground(imageData, point.canvasX, point.canvasY, tolerance);
    ctx.putImageData(resultData, 0, 0);

    pushSourceCanvasHistory(sourceCanvas);
    toggleBgRemovalMode();
}

/**
 * 清理细碎残片
 */
export function handleCleanFragments() {
    const sourceCanvas = document.getElementById('source-canvas');
    const ctx = sourceCanvas.getContext('2d');
    const imageData = ctx.getImageData(0, 0, sourceCanvas.width, sourceCanvas.height);
    const resultData = cleanTinyFragments(imageData);
    ctx.putImageData(resultData, 0, 0);
    
    AppState.history.push(ctx.getImageData(0, 0, sourceCanvas.width, sourceCanvas.height));
    if (AppState.history.length > 10) AppState.history.shift();
    updateUndoButton();
}

/**
 * 根据当前设置生成图纸数据
 */
export function updatePixelArtControlDisplays() {
    const settings = getPixelArtSettingsFromUI();
    setText('pixel-contrast-display', String(settings.contrast));
    setText('pixel-sharpen-display', String(settings.sharpen));
    setText('pixel-dominant-display', String(settings.dominant));
}

export function handleGeneratePixelArt() {
    if (!AppState.image) return;
    const sourceImageData = getSourceImageDataForGeneration();
    const precisionMode = document.getElementById('precision-mode-select')?.value || 'standard';
    const settings = getPixelArtSettingsFromUI();

    AppState.pixelArtData = generatePixelArtData({
        sourceImageData,
        gridWidth: AppState.gridWidth,
        gridHeight: AppState.gridHeight,
        precisionMode,
        contrast: settings.contrast,
        sharpen: settings.sharpen,
        dominant: settings.dominant
    });
    AppState.pixelData = [];
    AppState.isMirrored = false;
    AppState.generatedPixelData = null;
    AppState.patternPreviewVisible = false;
    AppState.patternPreviewPixelData = null;
    AppState.patternPreviewPixelArtData = null;
    AppState.highlightedColorId = null;
    AppState.workbenchSettingsCollapsed = false;
    AppState.workbenchToolbarCollapsed = false;
    AppState.palettePanelOpen = false;
    AppState.palettePanelQuery = '';
    resetPalettePanelPosition();
    AppState.qualityIssues = [];
    AppState.qualityOverlayVisible = false;
    AppState.comparePreviewVisible = false;
    renderPixelArtPreview();
    updateWorkbenchUI();
}

export function handleGeneratePatternLegacy() {
    if (!AppState.image) return;
    const sourceImageData = getSourceImageDataForGeneration();

    AppState.highlightedColorId = null;
    AppState.pixelArtData = null;
    AppState.patternPreviewVisible = false;
    AppState.patternPreviewPixelData = null;
    AppState.patternPreviewPixelArtData = null;
    AppState.pixelData = generatePatternDataOriginal({
        sourceImageData,
        gridWidth: AppState.gridWidth,
        gridHeight: AppState.gridHeight,
        brand: AppState.brand,
        mardSet: AppState.mardSet,
        isColorLimitEnabled: document.getElementById('color-limit-toggle').checked,
        maxColors: parseInt(document.getElementById('max-colors-slider').value),
        palettes: PALETTES
    });
    AppState.generatedPixelData = deepClonePixels(AppState.pixelData);
    AppState.generatedImageAdjustments = normalizeImageAdjustments(AppState.imageAdjustments);
    AppState.isMirrored = false;
    AppState.workbenchSettingsCollapsed = isWorkbenchLayout();
    AppState.workbenchTabletPanel = null;
    AppState.workbenchToolbarCollapsed = false;
    AppState.palettePanelOpen = false;
    AppState.palettePanelQuery = '';
    resetPalettePanelPosition();
    AppState.comparePreviewVisible = false;
    resetPatternColorSelection();
    goToStep(3);
}

export function handleGeneratePattern() {
    if (!AppState.image || isMobileLoadingActive()) return;
    if (isWorkbenchLayout()) {
        clearMobilePatternPreviewCache();
        if (isMobileUploadSetup()) {
            AppState.cropInteraction = null;
            updateGridDimensions({ refreshUI: false });
            previewMobileColorLimit = mobileUploadColorLimit;
            return buildMobilePatternPreview(AppState.patternPreviewStyle ?? undefined);
        }
        previewMobileColorLimit = null;
        if (mobileUploadGridApplied && !hasWorkbenchPattern()) updateGridDimensions();
        buildPatternPreview(AppState.patternPreviewStyle ?? undefined);
        updateWorkbenchUI();
        return;
    }
    if (!AppState.pixelArtData) {
        handleGeneratePatternLegacy();
        return;
    }

    AppState.highlightedColorId = null;

    const precisionMode = document.getElementById('precision-mode-select')?.value || 'standard';
    const colorMatchMode = document.getElementById('color-match-mode-select')?.value || 'redmean';
    const sourceImageData = precisionMode === 'high' ? getSourceImageDataForGeneration() : null;
    AppState.pixelData = mapPixelArtToBeads({
        sourceImageData,
        pixelArtData: AppState.pixelArtData,
        gridWidth: AppState.gridWidth,
        gridHeight: AppState.gridHeight,
        brand: AppState.brand,
        mardSet: AppState.mardSet,
        isColorLimitEnabled: document.getElementById('color-limit-toggle').checked,
        maxColors: parseInt(document.getElementById('max-colors-slider').value),
        isDitheringEnabled: document.getElementById('dithering-toggle').checked,
        precisionMode,
        colorMatchMode,
        palettes: PALETTES
    });
    AppState.generatedPixelData = deepClonePixels(AppState.pixelData);
    AppState.generatedImageAdjustments = normalizeImageAdjustments(AppState.imageAdjustments);
    AppState.isMirrored = false;
    AppState.workbenchSettingsCollapsed = isWorkbenchLayout();
    AppState.workbenchTabletPanel = null;
    AppState.workbenchToolbarCollapsed = false;
    AppState.palettePanelOpen = false;
    AppState.palettePanelQuery = '';
    resetPalettePanelPosition();
    AppState.comparePreviewScale = 1;
    AppState.comparePreviewOffsetX = 0;
    AppState.comparePreviewOffsetY = 0;
    AppState.comparePreviewDragging = false;
    AppState.comparePreviewDidDrag = false;
    AppState.comparePreviewLastX = 0;
    AppState.comparePreviewLastY = 0;
    AppState.comparePreviewVisible = false;

    resetPatternColorSelection();
    goToStep(3);
}

export function applyWorkbenchSettings() {
    if (!isWorkbenchLayout() || !AppState.image || !hasWorkbenchPattern()) return;
    const confirmed = window.confirm('重新生成图纸？\n\n应用新的生成设置后，当前图纸结果会被重新计算，已有的颜色调整、删除色块和生成效果选择可能会被覆盖。');
    if (!confirmed) return;
    if (AppState.pendingGridWidth && AppState.pendingGridHeight) {
        AppState.gridWidth = AppState.pendingGridWidth;
        AppState.gridHeight = AppState.pendingGridHeight;
        AppState.pendingGridWidth = null;
        AppState.pendingGridHeight = null;
    }
    buildPatternPreview(AppState.patternPreviewStyle ?? undefined);
    updateWorkbenchUI();
}

export function handlePatternPreviewStyle(style) {
    if (!AppState.image || !AppState.patternPreviewVisible || !PATTERN_PREVIEW_STYLES[style]
        || style === AppState.patternPreviewStyle || isMobileLoadingActive()) return;
    if (style === 'pixel' && (getWorkbenchViewportMode() === 'tablet' || (!AppState.patternPreviewPixelGridDetection && !AppState.patternPreviewLooksLikePixelArt))) return;
    if (style === 'pixel' && isWorkbenchMobileLayout() && !mobilePatternPreviewCache?.results.has(style)) {
        return buildMobilePatternPreview(style);
    }
    buildPatternPreview(style);
    updateWorkbenchUI();
}

export function cancelPatternPreview() {
    previewMobileColorLimit = null;
    clearMobilePatternPreviewCache();
    AppState.patternPreviewVisible = false;
    AppState.patternPreviewPixelData = null;
    AppState.patternPreviewPixelArtData = null;
    updateWorkbenchUI();
}

export function confirmPatternPreview() {
    if (!Array.isArray(AppState.patternPreviewPixelData)) return;
    clearMobilePatternPreviewCache();

    if (previewMobileColorLimit !== null) {
        document.getElementById('color-limit-toggle').checked = true;
        const slider = document.getElementById('max-colors-slider');
        slider.value = String(previewMobileColorLimit);
        setText('max-colors-display', slider.value);
        previewMobileColorLimit = null;
    }
    AppState.highlightedColorId = null;
    AppState.generatedImageAdjustments = normalizeImageAdjustments(AppState.patternPreviewImageAdjustments);
    AppState.pixelArtData = AppState.patternPreviewPixelArtData;
    AppState.pixelData = deepClonePixels(AppState.patternPreviewPixelData);
    AppState.generatedPixelData = deepClonePixels(AppState.pixelData);
    AppState.isMirrored = false;
    AppState.stagedPixelData = null;
    AppState.stagedActions = [];
    AppState.editMode = 'none';
    AppState.deleteMode = false;
    AppState.edgeSelectionMode = false;
    AppState.clearBaseMode = false;
    AppState.fillMode = false;
    AppState.fillColor = null;
    AppState.fillColorId = null;
    AppState.fillSourceIndex = null;
    AppState.fillSelection = null;
    AppState.selectedEdgeBeadsIndices = [];
    AppState.receiverIndex = null;
    AppState.adjustPhase = 'waiting_receiver';
    resetBatchReplaceState();
    AppState.qualityIssues = [];
    AppState.qualityOverlayVisible = false;
    AppState.patternPreviewVisible = false;
    AppState.patternPreviewPixelData = null;
    AppState.patternPreviewPixelArtData = null;
    AppState.workbenchSettingsCollapsed = isWorkbenchLayout();
    AppState.workbenchTabletPanel = null;
    AppState.workbenchToolbarCollapsed = false;
    AppState.palettePanelOpen = false;
    AppState.palettePanelQuery = '';
    resetPalettePanelPosition();
    AppState.comparePreviewScale = 1;
    AppState.comparePreviewOffsetX = 0;
    AppState.comparePreviewOffsetY = 0;
    AppState.comparePreviewDragging = false;
    AppState.comparePreviewDidDrag = false;
    AppState.comparePreviewLastX = 0;
    AppState.comparePreviewLastY = 0;
    AppState.comparePreviewVisible = false;

    resetPatternColorSelection();
    goToStep(3);
}

function initEditorView() {
    const resultCanvas = document.getElementById('result-canvas');
    renderResult(resultCanvas, AppState.pixelData, AppState.gridWidth, AppState.gridHeight, AppState.highlightedColorId);
    calculateStats();
    updateWorkbenchComparePreview(true);
    if (isWorkbenchMobileLayout() && AppState.editMode === 'none') _toggleFillMode('brush');
    
    // 使用 requestAnimationFrame 等待布局完成，再计算适配缩放
    requestAnimationFrame(() => {
        const resultContainer = document.getElementById('result-container');
        const zoomState = getResetZoomState(resultContainer, resultCanvas);
        AppState.zoomState = zoomState; // 保存初始缩放状态
        updateResultTransform(resultCanvas, zoomState, document.getElementById('zoom-reset-btn'));
        updateWorkbenchComparePreview(false);
        updateWorkbenchUI();
    });
}

export function resetPatternToGenerated() {
    if (!AppState.generatedPixelData) return;
    if (!window.confirm('确定要重置当前图纸，放弃所有编辑操作吗？')) return;
    if (AppState.editor.originalGeneratedPixelData
        && (AppState.gridWidth !== AppState.editor.originalGridWidth || AppState.gridHeight !== AppState.editor.originalGridHeight)) {
        AppState.gridWidth = AppState.editor.originalGridWidth;
        AppState.gridHeight = AppState.editor.originalGridHeight;
        AppState.generatedPixelData = deepClonePixels(AppState.editor.originalGeneratedPixelData);
        resetGlobalEditorSession();
    }
    AppState.pixelData = deepClonePixels(AppState.generatedPixelData);
    AppState.pixelArtData = null;
    AppState.stagedPixelData = null;
    AppState.stagedActions = [];
    AppState.editMode = 'none';
    AppState.deleteMode = false;
    AppState.edgeSelectionMode = false;
    AppState.clearBaseMode = false;
    AppState.fillMode = false;
    AppState.fillColor = null;
    AppState.fillColorId = null;
    AppState.fillSourceIndex = null;
    AppState.workbenchToolbarCollapsed = false;
    AppState.palettePanelOpen = false;
    AppState.palettePanelQuery = '';
    resetPalettePanelPosition();
    AppState.comparePreviewVisible = false;
    AppState.selectedEdgeBeadsIndices = [];
    AppState.receiverIndex = null;
    AppState.adjustPhase = 'waiting_receiver';
    resetBatchReplaceState();
    if (AppState.qualityOverlayVisible) refreshQualityIssues();
    const resultCanvas = document.getElementById('result-canvas');
    renderResult(resultCanvas, AppState.pixelData, AppState.gridWidth, AppState.gridHeight, AppState.highlightedColorId);
    calculateStats();
    updateAdjustUndoButton();
    updateWorkbenchUI();
}

export function collapseWorkbenchEditToolbar() {
    if (!isWorkbenchLayout() || AppState.editMode !== 'none') return;
    AppState.workbenchToolbarCollapsed = true;
    updateWorkbenchUI();
}

export function expandWorkbenchEditToolbar() {
    if (!isWorkbenchLayout() || AppState.editMode !== 'none') return;
    AppState.workbenchToolbarCollapsed = false;
    updateWorkbenchUI();
}

/**
 * 初始化导出页（Step 4）
 */
function initExportView() {
    const status = document.getElementById('export-save-status');
    if (status) status.textContent = '导出图纸或镜像图时，将同时保存当前草稿。';
    const resultCanvas = document.getElementById('result-canvas');
    const exportImg = document.getElementById('export-preview');
    exportImg.src = resultCanvas.toDataURL();
    document.getElementById('export-meta').innerText = `${AppState.gridWidth}x${AppState.gridHeight} · ${AppState.brand.toUpperCase()}`;
}

/**
 * 更新容差显示
 */
export function updateTolerance(val) {
    document.getElementById('tolerance-value').innerText = val;
}

/**
 * 切换颜色限制开关
 */
export function toggleColorLimit() {
    const isEnabled = document.getElementById('color-limit-toggle').checked;
    const controls = document.getElementById('color-limit-controls');
    if (isEnabled) {
        controls.classList.remove('opacity-40', 'pointer-events-none');
    } else {
        controls.classList.add('opacity-40', 'pointer-events-none');
    }
    updateWorkbenchUI();
}

/**
 * 更新最大颜色数显示
 */
export function updateMaxColorsDisplay() {
    const val = document.getElementById('max-colors-slider').value;
    document.getElementById('max-colors-display').innerText = val;
    updateWorkbenchUI();
}

export async function getWorkbenchDrafts() {
    await workbenchDraftsReady;
    return AppState.drafts;
}

const workbenchDraftsReady = loadWorkbenchDrafts().then(() => {
    if (document.readyState !== 'loading') {
        renderDraftBox();
    }
});


// Opt-in adapter helpers: the normal website keeps its existing five-minute policy.
export function getWorkbenchProgressState() {
    const phase = hasWorkbenchPattern() ? 'editor' : AppState.image ? 'setup' : null;
    if (!phase) return null;
    const controls = DRAFT_SETTING_IDS.map(id => {
        const el = document.getElementById(id);
        return el?.type === 'checkbox' ? el.checked : el?.value;
    });
    const crop = AppState.cropRect;
    return {
        phase,
        safe: !(autoSaving || savingDraft || returningFromWorkbench || draftNamingPending || AppState.draftRestorePending
            || AppState.paintStroke || AppState.eraserStroke || AppState.fillSelection || AppState.cropInteraction
            || AppState.batchReplace.active || AppState.isBgRemoving || isMobileLoadingActive()
            || document.querySelector('#mobile-upload-exit-dialog[open]')
            || [...document.querySelectorAll('[role="dialog"]')].some(el => el.getClientRects().length && el.getAttribute('aria-modal') === 'true')),
        token: [phase, AppState.colorSelectionPatternId, AppState.currentDraftId, AppState.currentDraftVersionId,
            AppState.image, AppState.history[AppState.history.length - 1], AppState.pixelData, AppState.stagedPixelData,
            AppState.editor.undoStack.length, AppState.editor.undoStack[AppState.editor.undoStack.length - 1],
            AppState.editor.redoStack.length, AppState.patternName, AppState.isMirrored,
            AppState.gridWidth, AppState.gridHeight, AppState.brand, AppState.mardSet,
            crop?.x, crop?.y, crop?.width, crop?.height, mobileUploadLongEdge, mobileUploadColorLimit,
            mobileUploadCropHistory.length, AppState.imageAdjustments.brightness,
            AppState.imageAdjustments.contrast, AppState.imageAdjustments.saturation, ...controls]
    };
}

export function captureWorkbenchSetupProgress(sourceImageDataUrl) {
    return {
        id: 'minitool:setup-recovery', kind: 'setup-recovery', updatedAt: new Date().toISOString(),
        sourcePatternId: AppState.colorSelectionPatternId, sourceImageDataUrl,
        patternName: AppState.patternName, brand: AppState.brand, mardSet: AppState.mardSet,
        cropRect: AppState.cropRect ? { ...AppState.cropRect } : null,
        cropHistory: mobileUploadCropHistory.map(rect => ({ ...rect })),
        longEdge: mobileUploadLongEdge, colorLimit: mobileUploadColorLimit,
        imageAdjustments: { ...AppState.imageAdjustments }
    };
}

export async function restoreWorkbenchSetupProgress(record) {
    if (getWorkbenchProgressState() || AppState.draftRestorePending || record?.kind !== 'setup-recovery'
        || !/^data:image\//.test(record.sourceImageDataUrl || '')
        || ![40, 70, 100].includes(record.longEdge) || ![4, 8, 12, 16].includes(record.colorLimit)) return false;
    AppState.draftRestorePending = true;
    try {
        const img = await new Promise((resolve, reject) => {
            const image = new Image();
            image.onload = () => resolve(image);
            image.onerror = () => reject(new Error('恢复图片失败，请保留记录后重试。'));
            image.src = record.sourceImageDataUrl;
        });
        // A fresh upload or example opened while the image decoded wins.
        if (AppState.image || hasWorkbenchPattern()) return false;
        applyRecoveryImageSize(img, record.sourceImageSize);
        AppState.image = img;
        resetMobileUploadSettings();
        resetPatternColorSelection(null, record.sourcePatternId);
        AppState.currentDraftId = null;
        AppState.currentDraftVersionId = null;
        AppState.patternName = String(record.patternName || '');
        AppState.brand = record.brand || 'mard';
        AppState.mardSet = record.mardSet || 221;
        AppState.imageAdjustments = normalizeImageAdjustments(record.imageAdjustments);
        goToStep(2);
        mobileUploadLongEdge = record.longEdge;
        mobileUploadColorLimit = record.colorLimit;
        mobileUploadGridApplied = false;
        const validRect = rect => rect && ['x', 'y', 'width', 'height'].every(key => Number.isFinite(rect[key]))
            && rect.width > 0 && rect.height > 0;
        mobileUploadCropHistory.push(...(record.cropHistory || []).filter(validRect).map(normalizeWorkbenchCropRect));
        if (validRect(record.cropRect)) AppState.cropRect = normalizeWorkbenchCropRect(record.cropRect);
        const input = document.getElementById('pattern-name-input');
        if (input) input.value = AppState.patternName;
        updateGridDimensions();
        syncImageAdjustmentControls();
        updateWorkbenchUI();
        return true;
    } finally { AppState.draftRestorePending = false; }
}
