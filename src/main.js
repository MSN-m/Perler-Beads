/**
 * 拼豆图纸生成器 - 主入口与事件绑定
 */
import { createDesktopImagePasteHandler } from './features/image-paste.js';
import { installDesktopImageDrop } from './features/image-drop.js';
import { cancelFillSelection } from './features/adjust.js';
import { AppState } from './state.js';
import { installMobileCompareGestures, installMobileCompareDivider } from './features/mobile-compare.js?v=20261118-divider';
import { beginMobileLoading, isMobileLoadingActive } from './features/mobile-loading.js?v=20261116-mobile-loading';
import { installWorkbenchRename } from './features/pattern-rename.js';
import { installWorkbenchTooltips, installPickerColorPreview } from './features/tooltips.js';
import { activateEraserTool, updateEraserHover } from './features/delete.js';
import {
    goToStep,
    updateGridDimensions,
    updateImageAdjustments,
    resetImageAdjustments,
    toggleBgRemovalMode,
    undoBgRemoval,
    handleCleanFragments,
    handleGeneratePixelArt,
    handleGeneratePattern,
    handleGeneratePatternLegacy,
    installMobileUploadControls,
    resetMobileUploadSettings,
    applyWorkbenchSettings,
    handlePatternPreviewStyle,
    cancelPatternPreview,
    confirmPatternPreview,
    handleCanvasClick,
    startBgRemovalSelection,
    moveBgRemovalSelection,
    endBgRemovalSelection,
    updateTolerance,
    toggleColorLimit,
    updateMaxColorsDisplay,
    resetWorkbenchComparePreview,
    toggleWorkbenchComparePreview,
    zoomWorkbenchComparePreview,
    startWorkbenchCompareDrag,
    moveWorkbenchCompareDrag,
    endWorkbenchCompareDrag,
    startWorkbenchCropInteraction,
    moveWorkbenchCropInteraction,
    endWorkbenchCropInteraction,
    toggleFillMode,
    handleOriginalFillPick,
    activateEyedropper,
    toggleClearBaseMode,
    handleResultCanvasClickForAdjust,
    startFillSelection,
    moveFillSelection,
    endFillSelection,
    adjustUndo,
    adjustRedo,
    adjustCancel,
    saveWorkbenchDraft,
    saveWorkbenchDraftFromButton,
    downloadAndSaveWorkbenchDraft,
    warnBeforeWorkbenchUnload,
    installWorkbenchAutoSave,
    toggleWorkbenchDraftHistory,
    exportWorkbenchDrafts,
    exportWorkbenchDraft,
    importWorkbenchDraftFile,
    restoreWorkbenchDraft,
    getWorkbenchDrafts,
    openMobileHomeExample,
    deleteWorkbenchDraft,
    renameWorkbenchDraft,
    toggleDraftDrawer,
    resetPatternToGenerated,
    toggleWorkbenchMirror,
    collapseWorkbenchEditToolbar,
    expandWorkbenchEditToolbar,
    toggleWorkbenchSettingsPanel,
    selectWorkbenchTabletPanel,
    recropMobileWorkbenchImage,
    removeWorkbenchImage,
    returnFromWorkbench,
    togglePalettePanel,
    closePalettePanel,
    updatePalettePanelQuery,
    toggleAllColorsPanel,
    closeAllColorsPanel,
    updateAllColorsPanelQuery,
    handlePaletteColorSelect,
    handlePaletteAction,
    dismissMobilePaletteHint,
    handleRecentColorSelect,
    startPalettePanelDrag,
    movePalettePanelDrag,
    endPalettePanelDrag,
    openQualityCheckModal,
    refreshQualityOverlay,
    updatePixelArtControlDisplays,
    updateWorkbenchUI,
    openMobileSettingsModal,
    closeMobileSettingsModal,
    applyMobilePatternName,
    selectMobileBrand,
    selectMobileMardSet,
    toggleEdgeAdjustMode,
    toggleDeleteMode,
    toggleColorEraseMode
} from './ui.js';
import { downloadImage, downloadRawImage, downloadMirroredImage } from './exporter.js';
import { initZoomEvents, resetZoom } from './features/zoom.js';
import { getGridHitFromEvent } from './features/adjust.js';
import { initCanvasContextMenu } from './features/canvas-context-menu.js';
import { installQualityReview } from './features/quality.js';
import { rememberPaintColor, setActiveEditorTool, resetPatternColorSelection, resetBatchReplaceState, restorePaletteToolSession } from './editor.js';
import { renderResult } from './renderer.js';
import { createEditorShortcuts } from './features/editor-shortcuts.js';
import { createWorkbenchExportModal } from './features/export-modal.js';
import { installWorkbenchHistory } from './features/history-modal.js';
import { installMobileHome } from './features/mobile-home.js?v=20261115-mobile-drafts';
import { installMobileDraftDialog } from './features/mobile-drafts.js?v=20261116-draft-swipe';

/**
 * 处理图片上传
 */
const resetProjectForNewImage = () => {
    if (document.body.dataset.layout === 'workbench') AppState.brand = 'mard';
    resetMobileUploadSettings();
    AppState.currentDraftId = null;
    AppState.draftSourceImageDataUrl = null;
    AppState.currentDraftVersionId = null;
    AppState.draftRestorePending = false;
    resetPatternColorSelection();
    AppState.patternName = '';
    AppState.pendingGridWidth = null;
    AppState.pendingGridHeight = null;
    AppState.pixelData = [];
    AppState.isMirrored = false;
    AppState.pixelArtData = null;
    AppState.pixelArtSettings = { contrast: 0, sharpen: 0, dominant: 50 };
    AppState.patternPreviewVisible = false;
    AppState.patternPreviewStyle = null;
    AppState.patternPreviewPixelData = null;
    AppState.patternPreviewPixelArtData = null;
    AppState.patternPreviewPixelGridDetection = null;
    AppState.patternPreviewLooksLikePixelArt = false;
    AppState.generatedPixelData = null;
    AppState.originalImageData = null;
    AppState.imageAdjustments = { brightness: 0, contrast: 0, saturation: 0 };
    AppState.generatedImageAdjustments = { ...AppState.imageAdjustments };
    AppState.patternPreviewImageAdjustments = null;
    AppState.history = [];
    AppState.stagedPixelData = null;
    AppState.stagedActions = [];
    AppState.highlightedColorId = null;
    AppState.editMode = 'none';
    AppState.adjustPhase = 'waiting_receiver';
    AppState.receiverIndex = null;
    AppState.eraserStroke = null;
    AppState.eraserHoverColorId = null;
    AppState.eraserClickSuppressedUntil = 0;
    AppState.lastEraserTool = 'eraser';
    AppState.colorEraseMode = false;
    AppState.deleteMode = false;
    AppState.edgeSelectionMode = false;
    AppState.clearBaseMode = false;
    AppState.fillMode = false;
    AppState.fillColor = null;
    AppState.fillColorId = null;
    AppState.fillSourceIndex = null;
    AppState.palettePanelOpen = false;
    AppState.palettePanelQuery = '';
    AppState.palettePanelPosition = null;
    AppState.palettePanelDrag = null;
    AppState.allColorsPanelOpen = false;
    AppState.allColorsPanelQuery = '';
    AppState.qualityIssues = [];
    AppState.qualityOverlayVisible = false;
    AppState.workbenchSettingsCollapsed = false;
    AppState.workbenchTabletPanel = null;
    AppState.workbenchToolbarCollapsed = false;
    AppState.mobileSetupStep = 'crop';
    AppState.cropRect = null;
    AppState.cropInteraction = null;
    AppState.comparePreviewScale = 1;
    AppState.comparePreviewOffsetX = 0;
    AppState.comparePreviewOffsetY = 0;
    AppState.comparePreviewDragging = false;
    AppState.comparePreviewDidDrag = false;
    AppState.comparePreviewLastX = 0;
    AppState.comparePreviewLastY = 0;
    AppState.comparePreviewVisible = false;
    AppState.selectedEdgeBeadsIndices = [];
};

let imageUploadPending = false;
const loadImageFile = (file) => {
    if (!file || imageUploadPending || isMobileLoadingActive()) return;
    imageUploadPending = true;

    const loading = beginMobileLoading('upload');
    const onImageError = () => {
        imageUploadPending = false;
        loading?.close();
        window.alert('图片加载失败，请重新选择图片。');
    };
    const reader = new FileReader();
    reader.onerror = onImageError;
    reader.onabort = () => {
        imageUploadPending = false;
        loading?.close();
    };
    reader.onload = () => {
        const img = new Image();
        img.onerror = onImageError;
        img.onload = () => {
            try {
                AppState.image = img;
                resetProjectForNewImage();
                goToStep(2);
            } catch (error) {
                if (!loading) throw error;
                removeWorkbenchImage();
                goToStep(1);
                onImageError();
            } finally {
                imageUploadPending = false;
                loading?.close();
            }
        };
        img.src = reader.result;
    };
    reader.readAsDataURL(file);
};

/**
 * 加载示例图片
 */
const loadExample = (type) => {
    const urls = {
        dog: './image/ScreenShot_2026-01-28_172218_549.png',
        flower: './image/ScreenShot_2026-01-28_172329_266.png',
        pixel: './image/ScreenShot_2026-01-28_172400_944.png'
    };

    const img = new Image();
    img.crossOrigin = 'Anonymous';
    img.onload = () => {
        AppState.image = img;
        resetProjectForNewImage();
        goToStep(2);
    };
    img.src = urls[type];
};

// 页面加载完成后绑定事件
document.addEventListener('DOMContentLoaded', () => {
    installWorkbenchRename({ updateUI: updateWorkbenchUI });
    installWorkbenchTooltips();
    installPickerColorPreview();
    document.querySelectorAll('#workbench-edit-toolbar [title], #save-draft-btn[title]').forEach((element) => {
        element.dataset.tooltip = element.getAttribute('title');
        element.classList.add('has-hover-tooltip');
        element.removeAttribute('title');
    });
    // --- Step 1: 首页 / 上传 ---
    installMobileUploadControls();
    installMobileHome({ openExample: openMobileHomeExample });
    installMobileDraftDialog({ getDrafts: getWorkbenchDrafts, openDraft: restoreWorkbenchDraft });
    const fileUpload = document.getElementById('file-upload');
    if (fileUpload) {
        fileUpload.addEventListener('click', () => {
            fileUpload.value = '';
        });
        fileUpload.addEventListener('change', event => loadImageFile(event.target.files[0]));
        document.querySelectorAll('label[for="file-upload"]').forEach(label => {
            label.addEventListener('click', () => {
                fileUpload.value = '';
            });
        });
    }

    // 示例图片按钮
    const exampleDog = document.getElementById('example-dog');
    if (exampleDog) {
        exampleDog.addEventListener('click', () => loadExample('dog'));
    }

    const exampleFlower = document.getElementById('example-flower');
    if (exampleFlower) {
        exampleFlower.addEventListener('click', () => loadExample('flower'));
    }

    const examplePixel = document.getElementById('example-pixel');
    if (examplePixel) {
        examplePixel.addEventListener('click', () => loadExample('pixel'));
    }

    // --- Step 2: 设置 ---
    const backToStep1 = document.getElementById('back-to-step-1');
    if (backToStep1) {
        backToStep1.addEventListener('click', () => goToStep(1));
    }

    const removeBgBtn = document.getElementById('remove-bg-btn');
    if (removeBgBtn) {
        removeBgBtn.addEventListener('click', toggleBgRemovalMode);
    }

    const undoBgBtn = document.getElementById('undo-bg-btn');
    if (undoBgBtn) {
        undoBgBtn.addEventListener('click', undoBgRemoval);
    }

    const cleanFragmentsBtn = document.getElementById('clean-fragments-btn');
    if (cleanFragmentsBtn) {
        cleanFragmentsBtn.addEventListener('click', handleCleanFragments);
    }

    const toleranceSlider = document.getElementById('tolerance-slider');
    if (toleranceSlider) {
        toleranceSlider.addEventListener('input', (e) => {
            updateTolerance(e.target.value);
        });
    }

    ['brightness', 'contrast', 'saturation'].forEach(key => {
        document.getElementById('image-' + key + '-slider')?.addEventListener('input', updateImageAdjustments);
    });
    document.getElementById('image-adjustments-reset')?.addEventListener('click', resetImageAdjustments);

    const gridSizeSlider = document.getElementById('grid-size-slider');
    if (gridSizeSlider) {
        gridSizeSlider.addEventListener('input', updateGridDimensions);
    }

    const patternNameInput = document.getElementById('pattern-name-input');
    if (patternNameInput) {
        patternNameInput.closest('div')?.addEventListener('pointerdown', (event) => {
            if (!openMobileSettingsModal('name')) return;
            event.preventDefault();
        });
        patternNameInput.addEventListener('input', (event) => {
            AppState.patternName = event.target.value;
            updateWorkbenchUI();
        });
    }

    const brandSelect = document.getElementById('brand-select');
    if (brandSelect) {
        brandSelect.closest('div.grid')?.addEventListener('pointerdown', (event) => {
            if (!openMobileSettingsModal('scheme')) return;
            event.preventDefault();
        }, true);
        brandSelect.addEventListener('change', () => {
            const option = brandSelect.selectedOptions[0];
            if (!option || option.disabled) {
                brandSelect.value = AppState.brand;
                return;
            }
            AppState.brand = option.value;
            const mardSetContainer = document.getElementById('mard-set-container');
            if (AppState.brand === 'mard') {
                mardSetContainer.classList.remove('hidden');
            } else {
                mardSetContainer.classList.add('hidden');
            }
            updateWorkbenchUI();
        });
    }

    const mardSetSelect = document.getElementById('mard-set-select');
    if (mardSetSelect) {
        mardSetSelect.addEventListener('change', (e) => {
            AppState.mardSet = e.target.value;
            updateWorkbenchUI();
        });
    }

    const mobileSettingsBackdrop = document.getElementById('mobile-settings-backdrop');
    if (mobileSettingsBackdrop) {
        mobileSettingsBackdrop.addEventListener('click', closeMobileSettingsModal);
    }

    const mobileNameCancelBtn = document.getElementById('mobile-name-cancel-btn');
    if (mobileNameCancelBtn) {
        mobileNameCancelBtn.addEventListener('click', closeMobileSettingsModal);
    }

    const mobileNameApplyBtn = document.getElementById('mobile-name-apply-btn');
    if (mobileNameApplyBtn) {
        mobileNameApplyBtn.addEventListener('click', applyMobilePatternName);
    }

    const mobilePatternNameInput = document.getElementById('mobile-pattern-name-input');
    if (mobilePatternNameInput) {
        mobilePatternNameInput.addEventListener('keydown', (event) => {
            if (event.key !== 'Enter' || event.isComposing) return;
            event.preventDefault();
            applyMobilePatternName();
        });
    }

    const mobileSchemeCloseBtn = document.getElementById('mobile-scheme-close-btn');
    if (mobileSchemeCloseBtn) {
        mobileSchemeCloseBtn.addEventListener('click', closeMobileSettingsModal);
    }

    const mobileSettingsModal = document.getElementById('mobile-settings-modal');
    if (mobileSettingsModal) {
        mobileSettingsModal.addEventListener('click', (event) => {
            const brandBtn = event.target.closest('button[data-mobile-brand]');
            if (brandBtn) {
                selectMobileBrand(brandBtn.getAttribute('data-mobile-brand'));
                return;
            }
            const setBtn = event.target.closest('button[data-mobile-mard-set]');
            if (setBtn) {
                selectMobileMardSet(setBtn.getAttribute('data-mobile-mard-set'));
            }
        });
    }

    const colorLimitToggle = document.getElementById('color-limit-toggle');
    if (colorLimitToggle) {
        colorLimitToggle.addEventListener('change', toggleColorLimit);
    }

    const maxColorsSlider = document.getElementById('max-colors-slider');
    if (maxColorsSlider) {
        maxColorsSlider.addEventListener('input', updateMaxColorsDisplay);
    }

    ['pixel-contrast-slider', 'pixel-sharpen-slider', 'pixel-dominant-slider'].forEach((id) => {
        const slider = document.getElementById(id);
        if (slider) {
            slider.addEventListener('input', updatePixelArtControlDisplays);
        }
    });
    updatePixelArtControlDisplays();

    const generatePixelArtBtn = document.getElementById('generate-pixel-art-btn');
    if (generatePixelArtBtn) {
        generatePixelArtBtn.addEventListener('click', () => {
            handleGeneratePixelArt();
            updateWorkbenchUI();
        });
    }

    const generateBtn = document.getElementById('generate-pattern-btn');
    if (generateBtn) {
        generateBtn.addEventListener('click', () => {
            handleGeneratePattern();
            updateWorkbenchUI();
        });
    }

    const mobileConfirmRangeBtn = document.getElementById('mobile-confirm-range-btn');
    if (mobileConfirmRangeBtn) {
        mobileConfirmRangeBtn.addEventListener('click', () => {
            handleGeneratePattern();
            updateWorkbenchUI();
        });
    }

    const legacyGenerateBtn = document.getElementById('legacy-generate-pattern-btn');
    if (legacyGenerateBtn) {
        legacyGenerateBtn.addEventListener('click', () => {
            handleGeneratePatternLegacy();
            updateWorkbenchUI();
        });
    }

    const applyWorkbenchSettingsBtn = document.getElementById('apply-workbench-settings-btn');
    if (applyWorkbenchSettingsBtn) {
        applyWorkbenchSettingsBtn.addEventListener('click', applyWorkbenchSettings);
    }

    document.querySelectorAll('.pattern-preview-style-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
            handlePatternPreviewStyle(btn.dataset.previewStyle);
        });
    });

    const patternPreviewCancelBtn = document.getElementById('pattern-preview-cancel-btn');
    if (patternPreviewCancelBtn) {
        patternPreviewCancelBtn.addEventListener('click', cancelPatternPreview);
    }

    const patternPreviewConfirmBtn = document.getElementById('pattern-preview-confirm-btn');
    if (patternPreviewConfirmBtn) {
        patternPreviewConfirmBtn.addEventListener('click', confirmPatternPreview);
    }

    const mobileRecropBtn = document.getElementById('mobile-recrop-btn');
    if (mobileRecropBtn) {
        mobileRecropBtn.addEventListener('click', recropMobileWorkbenchImage);
    }

    const mobileSettingsRecropBtn = document.getElementById('mobile-settings-recrop-btn');
    if (mobileSettingsRecropBtn) {
        mobileSettingsRecropBtn.addEventListener('click', recropMobileWorkbenchImage);
    }

    const mobileRemoveImageBtn = document.getElementById('mobile-remove-image-btn');
    if (mobileRemoveImageBtn) {
        mobileRemoveImageBtn.addEventListener('click', removeWorkbenchImage);
    }

    const mobileSettingsRemoveImageBtn = document.getElementById('mobile-settings-remove-image-btn');
    if (mobileSettingsRemoveImageBtn) {
        mobileSettingsRemoveImageBtn.addEventListener('click', removeWorkbenchImage);
    }

    const toggleWorkbenchSettingsBtn = document.getElementById('toggle-workbench-settings-btn');
    if (toggleWorkbenchSettingsBtn) {
        toggleWorkbenchSettingsBtn.addEventListener('click', toggleWorkbenchSettingsPanel);
    }

    const showWorkbenchSettingsPanelBtn = document.getElementById('show-workbench-settings-panel-btn');
    if (showWorkbenchSettingsPanelBtn) {
        showWorkbenchSettingsPanelBtn.addEventListener('click', () => {
            if (window.innerWidth < 768) openMobileSettingsModal('name');
            else selectWorkbenchTabletPanel('settings');
        });
    }

    const workbenchBackBtn = document.getElementById('workbench-back-btn');
    if (workbenchBackBtn) {
        workbenchBackBtn.addEventListener('click', returnFromWorkbench);
    }

    const showWorkbenchColorsPanelBtn = document.getElementById('show-workbench-colors-panel-btn');
    if (showWorkbenchColorsPanelBtn) {
        showWorkbenchColorsPanelBtn.addEventListener('click', () => selectWorkbenchTabletPanel('colors'));
    }

    const togglePalettePanelBtn = document.getElementById('toggle-palette-panel-btn');
    if (togglePalettePanelBtn) {
        togglePalettePanelBtn.addEventListener('click', () => {
            if (AppState.workbenchViewportMode === 'mobile' && AppState.allColorsPanelOpen) {
                closeAllColorsPanel();
            } else {
                togglePalettePanel();
            }
            if (AppState.workbenchViewportMode === 'mobile') updateWorkbenchUI();
        });
    }

    const toggleAllColorsPanelBtn = document.getElementById('toggle-all-colors-panel-btn');
    if (toggleAllColorsPanelBtn) {
        toggleAllColorsPanelBtn.addEventListener('click', toggleAllColorsPanel);
    }

    installQualityReview({ onUpdate: updateWorkbenchUI });
    const qualityCheckBtn = document.getElementById('quality-check-btn');
    if (qualityCheckBtn) {
        qualityCheckBtn.addEventListener('click', () => {
            if (AppState.paintStroke || AppState.eraserStroke || AppState.fillSelection || AppState.zoomState?.isDragging) return;
            closePalettePanel();
            closeAllColorsPanel();
            openQualityCheckModal();
            updateWorkbenchUI();
        });
    }

    const mobilePaletteDialog = document.getElementById('mobile-palette-dialog');
    const closeMobilePaletteSheet = () => {
        closePalettePanel();
        closeAllColorsPanel();
        updateWorkbenchUI();
    };
    mobilePaletteDialog?.addEventListener('cancel', (event) => {
        event.preventDefault();
        closeMobilePaletteSheet();
    });
    mobilePaletteDialog?.addEventListener('click', (event) => {
        if (event.target === mobilePaletteDialog) closeMobilePaletteSheet();
    });
    document.getElementById('mobile-palette-hint-dismiss')?.addEventListener('click', () => {
        dismissMobilePaletteHint();
        updateWorkbenchUI();
    });

    const closePalettePanelBtn = document.getElementById('close-palette-panel-btn');
    if (closePalettePanelBtn) {
        closePalettePanelBtn.addEventListener('click', () => {
            closePalettePanel();
            if (AppState.workbenchViewportMode === 'mobile') updateWorkbenchUI();
        });
    }

    const closeAllColorsPanelBtn = document.getElementById('close-all-colors-panel-btn');
    if (closeAllColorsPanelBtn) {
        closeAllColorsPanelBtn.addEventListener('click', () => {
            closeAllColorsPanel();
            if (AppState.workbenchViewportMode === 'mobile') updateWorkbenchUI();
        });
    }

    const palettePanelDragHandle = document.getElementById('palette-panel-drag-handle');
    if (palettePanelDragHandle) {
        for (const panel of [document.getElementById('palette-panel'), document.getElementById('all-colors-panel')]) {
            panel?.addEventListener('pointerdown', (event) => {
                if (AppState.workbenchViewportMode !== 'desktop' && !palettePanelDragHandle.contains(event.target)) return;
                if (startPalettePanelDrag(event)) {
                    event.preventDefault();
                    event.stopPropagation();
                    panel.setPointerCapture?.(event.pointerId);
                }
            });
        }
        window.addEventListener('pointermove', (event) => {
            if (movePalettePanelDrag(event)) {
                event.preventDefault();
            }
        });
        window.addEventListener('pointerup', endPalettePanelDrag);
        window.addEventListener('pointercancel', endPalettePanelDrag);
        window.addEventListener('blur', endPalettePanelDrag);
    }

    const paletteSearchInput = document.getElementById('palette-search-input');
    if (paletteSearchInput) {
        paletteSearchInput.addEventListener('input', (e) => updatePalettePanelQuery(e.target.value));
    }

    const allColorsSearchInput = document.getElementById('all-colors-search-input');
    if (allColorsSearchInput) {
        allColorsSearchInput.addEventListener('input', (e) => updateAllColorsPanelQuery(e.target.value));
    }

    const paletteColorGrid = document.getElementById('palette-color-grid');
    if (paletteColorGrid) {
        let suppressPaletteClickUntil = 0;
        const handlePaletteButton = (button) => {
            if (!button) return false;
            return handlePaletteColorSelect(button.getAttribute('data-palette-color-id'));
        };
        paletteColorGrid.addEventListener('keydown', (e) => {
            if (AppState.workbenchViewportMode === 'mobile') return;
            const action = e.target.closest('[data-palette-action]');
            if (!action || !['Enter', ' '].includes(e.key)) return;
            const card = action.closest('button[data-palette-color-id]');
            if (!card) return;
            e.preventDefault();
            e.stopPropagation();
            suppressPaletteClickUntil = Date.now() + 600;
            handlePaletteAction(card.dataset.paletteColorId, action.dataset.paletteAction);
        });
        paletteColorGrid.addEventListener('pointerdown', (e) => {
            if (AppState.workbenchViewportMode === 'mobile' || e.button !== 0) return;
            const button = e.target.closest('button[data-palette-color-id]');
            if (!button) return;
            const action = e.target.closest('[data-palette-action]');
            e.preventDefault();
            e.stopPropagation();
            suppressPaletteClickUntil = Date.now() + 600;
            if (action) handlePaletteAction(button.getAttribute('data-palette-color-id'), action.dataset.paletteAction);
            else handlePaletteButton(button);
        });
        paletteColorGrid.addEventListener('click', (e) => {
            if (AppState.workbenchViewportMode === 'mobile') {
                const action = e.target.closest('button[data-palette-action]');
                const row = action?.closest('[data-palette-color-id]');
                if (row) handlePaletteAction(row.dataset.paletteColorId, action.dataset.paletteAction);
                return;
            }
            const button = e.target.closest('button[data-palette-color-id]');
            if (!button) return;
            const action = e.target.closest('[data-palette-action]');
            if (Date.now() < suppressPaletteClickUntil) {
                e.preventDefault();
                e.stopPropagation();
                return;
            }
            if (action) handlePaletteAction(button.getAttribute('data-palette-color-id'), action.dataset.paletteAction);
            else handlePaletteButton(button);
        });
    }

    const sourceCanvas = document.getElementById('source-canvas');
    if (sourceCanvas) {
        sourceCanvas.onclick = handleCanvasClick;
        sourceCanvas.addEventListener('mousedown', (e) => {
            if (startBgRemovalSelection(e)) {
                e.preventDefault();
            }
        });
        sourceCanvas.addEventListener('mousemove', (e) => {
            if (moveBgRemovalSelection(e)) {
                e.preventDefault();
            }
        });
        sourceCanvas.addEventListener('mouseup', (e) => {
            if (endBgRemovalSelection(e)) {
                e.preventDefault();
            }
        });
        sourceCanvas.addEventListener('mouseleave', (e) => {
            if (endBgRemovalSelection(e)) {
                e.preventDefault();
            }
        });
        sourceCanvas.addEventListener('touchstart', (e) => {
            if (startBgRemovalSelection(e)) {
                e.preventDefault();
            }
        }, { passive: false });
        sourceCanvas.addEventListener('touchmove', (e) => {
            if (moveBgRemovalSelection(e)) {
                e.preventDefault();
            }
        }, { passive: false });
        sourceCanvas.addEventListener('touchend', (e) => {
            if (endBgRemovalSelection(e)) {
                e.preventDefault();
            }
        }, { passive: false });
    }

    const cropOverlay = document.getElementById('workbench-crop-overlay');
    if (cropOverlay) {
        cropOverlay.addEventListener('mousedown', startWorkbenchCropInteraction);
        cropOverlay.addEventListener('touchstart', startWorkbenchCropInteraction, { passive: false });
    }

    installMobileCompareDivider(document.getElementById('mobile-compare-divider'));
    const compareSourceFrame = document.getElementById('compare-source-frame');
    if (compareSourceFrame) {
        installMobileCompareGestures(compareSourceFrame);
        compareSourceFrame.addEventListener('wheel', (e) => {
            if (AppState.currentStep !== 3) return;
            e.preventDefault();
            zoomWorkbenchComparePreview(e.deltaY);
        }, { passive: false });
        compareSourceFrame.addEventListener('mousedown', (e) => {
            if (startWorkbenchCompareDrag(e)) {
                e.preventDefault();
            }
        });
        compareSourceFrame.addEventListener('click', (e) => {
            if (handleOriginalFillPick(e)) {
                e.preventDefault();
                updateWorkbenchUI();
            }
        });
        compareSourceFrame.addEventListener('touchstart', (e) => {
            if (startWorkbenchCompareDrag(e)) {
                e.preventDefault();
            }
        }, { passive: false });
    }

    const compareSourceResetBtn = document.getElementById('compare-source-reset-btn');
    if (compareSourceResetBtn) {
        compareSourceResetBtn.addEventListener('click', resetWorkbenchComparePreview);
    }

    const toggleComparePreviewBtn = document.getElementById('toggle-compare-preview-btn');
    if (toggleComparePreviewBtn) {
        toggleComparePreviewBtn.addEventListener('click', toggleWorkbenchComparePreview);
    }

    window.addEventListener('mousemove', moveWorkbenchCropInteraction);
    window.addEventListener('touchmove', moveWorkbenchCropInteraction, { passive: false });
    window.addEventListener('mouseup', endWorkbenchCropInteraction);
    window.addEventListener('touchend', endWorkbenchCropInteraction);
    window.addEventListener('touchcancel', endWorkbenchCropInteraction);
    window.addEventListener('mousemove', (e) => {
        if (moveWorkbenchCompareDrag(e)) {
            e.preventDefault();
        }
    });
    window.addEventListener('touchmove', (e) => {
        if (moveWorkbenchCompareDrag(e)) {
            e.preventDefault();
        }
    }, { passive: false });
    window.addEventListener('mouseup', endWorkbenchCompareDrag);
    window.addEventListener('touchend', (e) => {
        if (endWorkbenchCompareDrag() && handleOriginalFillPick(e)) {
            e.preventDefault();
            updateWorkbenchUI();
        }
    });
    window.addEventListener('touchcancel', endWorkbenchCompareDrag);

    // --- Step 3: 编辑 / 导出前 ---
    const backToStep2 = document.getElementById('back-to-step-2');
    if (backToStep2) {
        backToStep2.addEventListener('click', () => goToStep(2));
    }

    const nextToStep4 = document.getElementById('next-to-step-4');
    const exportModal = createWorkbenchExportModal({ saveDraft: saveWorkbenchDraft, returnHome: returnFromWorkbench });
    if (nextToStep4) {
        nextToStep4.addEventListener('click', () => {
            if (AppState.workbenchViewportMode === 'desktop') exportModal.open();
            else goToStep(4);
        });
    }

    document.getElementById('workbench-top-mirror-visual')?.addEventListener('click', toggleWorkbenchMirror);

    const backToStep3 = document.getElementById('back-to-step-3');
    if (backToStep3) {
        backToStep3.addEventListener('click', () => goToStep(3));
    }

    const toggleFillBtn = document.getElementById('toggle-fill-btn');
    const closeToolOverlays = () => {
        dismissMobilePaletteHint();
        closePalettePanel({ restoreTool: false });
        closeAllColorsPanel({ restoreTool: false });
        if (AppState.batchReplace.origin === 'palette') resetBatchReplaceState();
    };
    if (toggleFillBtn) {
        toggleFillBtn.addEventListener('click', () => {
            closeToolOverlays();
            if (AppState.workbenchViewportMode === 'mobile') {
                toolMenuActions[AppState.lastBrushTool || 'brush']();
                return;
            }
            toggleFillMode();
            setActiveEditorTool('brush');
            updateWorkbenchUI();
        });
    }

    const toggleClearBaseBtn = document.getElementById('toggle-clear-base-btn');
    if (toggleClearBaseBtn) {
        toggleClearBaseBtn.addEventListener('click', () => {
            closeToolOverlays();
            toggleClearBaseMode();
            updateWorkbenchUI();
        });
    }

    const toggleEdgeAdjustBtn = document.getElementById('toggle-edge-adjust-btn');
    if (toggleEdgeAdjustBtn) {
        toggleEdgeAdjustBtn.addEventListener('click', () => {
            closeToolOverlays();
            toggleEdgeAdjustMode();
            updateWorkbenchUI();
        });
    }

    const toggleDeleteBtn = document.getElementById('toggle-delete-btn');
    if (toggleDeleteBtn) {
        toggleDeleteBtn.addEventListener('click', () => {
            closeToolOverlays();
            if (AppState.workbenchViewportMode === 'mobile') {
                const tool = AppState.lastEraserTool || 'eraser';
                toolMenuActions[tool === 'color-eraser' ? 'color-erase' : tool]();
                return;
            }
            toggleDeleteMode();
            setActiveEditorTool('eraser');
            updateWorkbenchUI();
        });
    }

    const toolMenuActions = {
        'brush': () => {
            closeToolOverlays();
            toggleFillMode('brush');
            setActiveEditorTool('brush');
            updateWorkbenchUI();
        },
        'bucket': () => {
            closeToolOverlays();
            toggleFillMode('bucket');
            setActiveEditorTool('bucket');
            updateWorkbenchUI();
        },
        'edge': () => {
            closeToolOverlays();
            if (!AppState.edgeSelectionMode) toggleEdgeAdjustMode();
            setActiveEditorTool('edge');
            updateWorkbenchUI();
        },
        'eraser': () => {
            closeToolOverlays();
            activateEraserTool('eraser');
            updateWorkbenchUI();
        },
        'area-erase': () => {
            closeToolOverlays();
            activateEraserTool('area-erase');
            updateWorkbenchUI();
        },
        'color-erase': () => {
            closeToolOverlays();
            activateEraserTool('color-eraser');
            updateWorkbenchUI();
        }
    };

    const eyedropperToolBtn = document.getElementById('eyedropper-tool-btn');
    if (eyedropperToolBtn) {
        eyedropperToolBtn.addEventListener('click', () => {
            closeToolOverlays();
            activateEyedropper();
            updateWorkbenchUI();
        });
    }

    document.querySelectorAll('[data-recent-color]').forEach((button) => {
        button.addEventListener('click', () => {
            const index = Number(button.dataset.recentColor);
            if (Number.isInteger(index)) handleRecentColorSelect(index);
        });
    });
    document.querySelectorAll('[data-tool-action]').forEach((button) => {
        button.addEventListener('click', (event) => {
            event.stopPropagation();
            const action = toolMenuActions[button.dataset.toolAction];
            if (action) action();
            button.closest('.workbench-tool-menu')?.classList.remove('is-open');
        });
    });

    const topUndoBtn = document.getElementById('workbench-top-undo-btn');
    if (topUndoBtn) {
        topUndoBtn.addEventListener('click', () => {
            adjustUndo();
            refreshQualityOverlay();
            updateWorkbenchUI();
        });
    }

    const topRedoBtn = document.getElementById('workbench-top-redo-btn');
    if (topRedoBtn) {
        topRedoBtn.addEventListener('click', () => {
            adjustRedo();
            refreshQualityOverlay();
            updateWorkbenchUI();
        });
    }

    document.getElementById('figma-main-brush-btn')?.addEventListener('click', () => {
        toolMenuActions[AppState.lastBrushTool || 'brush']();
    });
    document.getElementById('mobile-pan-tool-btn')?.addEventListener('click', () => {
        if (AppState.workbenchViewportMode === 'mobile') document.getElementById('figma-main-pan-btn')?.click();
    });
    document.getElementById('figma-main-pan-btn')?.addEventListener('click', () => {
        closeToolOverlays();
        setActiveEditorTool('pan');
        updateWorkbenchUI();
    });
    document.getElementById('figma-main-eyedropper-btn')?.addEventListener('click', () => {
        document.getElementById('eyedropper-tool-btn')?.click();
        setActiveEditorTool('eyedropper');
        updateWorkbenchUI();
    });
    document.getElementById('figma-main-palette-btn')?.addEventListener('click', () => {
        document.getElementById('toggle-all-colors-panel-btn')?.click();
        if (AppState.palettePanelOpen || AppState.allColorsPanelOpen) setActiveEditorTool('palette');
        updateWorkbenchUI();
    });
    document.getElementById('figma-main-eraser-btn')?.addEventListener('click', () => {
        const tool = AppState.lastEraserTool || 'eraser';
        toolMenuActions[tool === 'color-eraser' ? 'color-erase' : tool]();
    });
    document.getElementById('figma-main-undo-btn')?.addEventListener('click', () => topUndoBtn?.click());
    document.getElementById('figma-main-redo-btn')?.addEventListener('click', () => topRedoBtn?.click());

    const toolStateKeys = ['editMode', 'fillMode', 'eyedropperMode', 'deleteMode', 'colorEraseMode', 'edgeSelectionMode', 'clearBaseMode', 'fillSourceMode', 'fillColor', 'fillColorId', 'fillSourceIndex', 'fillSourceSample', 'adjustPhase', 'receiverIndex'];
    const captureTool = () => ({ tool: AppState.editor.activeTool, patternId: AppState.colorSelectionPatternId, state: Object.fromEntries(toolStateKeys.map(key => [key, AppState[key]])) });
    const restoreTool = (snapshot) => {
        if (!snapshot || snapshot.patternId !== AppState.colorSelectionPatternId) return;
        Object.assign(AppState, snapshot.state);
        AppState.editor.activeTool = snapshot.tool;
        AppState.eraserHoverColorId = null;
        const canvas = document.getElementById('result-canvas');
        if (canvas && AppState.pixelData.length) renderResult(canvas, AppState.stagedPixelData || AppState.pixelData, AppState.gridWidth, AppState.gridHeight, AppState.highlightedColorId);
        updateWorkbenchUI();
    };
    let palettePreviousTool = null;
    let pickerPreviousTool = null;
    let temporaryPanTool = null;
    let temporaryPickerTool = null;
    document.getElementById('figma-main-palette-btn')?.addEventListener('click', () => {
        if (!AppState.palettePanelOpen && !AppState.allColorsPanelOpen) palettePreviousTool = captureTool();
    }, true);
    document.getElementById('eyedropper-tool-btn')?.addEventListener('click', () => {
        if (!AppState.eyedropperMode) pickerPreviousTool = captureTool();
    }, true);
    const visible = (element) => Boolean(element && !element.classList.contains('hidden') && element.getClientRects().length);
    const modalOpen = () => visible(document.getElementById('delete-confirm-modal')) || visible(document.getElementById('mobile-settings-modal')) || [...document.querySelectorAll('[role="dialog"], dialog[open]')].some(visible);
    const desktopPasteDevice = () => !window.matchMedia('(pointer: coarse)').matches
        && !(/iPad|iPhone|Android/.test(navigator.userAgent)
            || (navigator.maxTouchPoints > 1 && navigator.platform === 'MacIntel'))
        && !window.xhs?.miniTool;
    const pasteHint = document.getElementById('desktop-upload-paste-hint');
    const syncPasteHint = () => {
        if (pasteHint) pasteHint.hidden = !desktopPasteDevice();
    };
    syncPasteHint();
    window.addEventListener('resize', syncPasteHint);
    const desktopImageImportEnabled = () => document.body.dataset.layout === 'workbench'
        && document.getElementById('workbench-layout')?.dataset.viewport === 'desktop'
        && desktopPasteDevice() && !AppState.image && !AppState.pixelData.length
        && !AppState.patternPreviewVisible && !AppState.draftRestorePending
        && !imageUploadPending && !isMobileLoadingActive() && !modalOpen();
    document.addEventListener('paste', createDesktopImagePasteHandler({
        enabled: desktopImageImportEnabled,
        upload: loadImageFile
    }));
    installDesktopImageDrop({
        zone: document.getElementById('workbench-upload-empty'),
        enabled: desktopImageImportEnabled,
        desktop: () => document.body.dataset.layout === 'workbench' && desktopPasteDevice()
            && document.getElementById('workbench-layout')?.dataset.viewport === 'desktop',
        upload: loadImageFile,
        invalid: () => window.alert('请拖入图片文件。')
    });
    const shortcutButtons = { brush: 'figma-main-brush-btn', pan: 'figma-main-pan-btn', eyedropper: 'figma-main-eyedropper-btn', palette: 'figma-main-palette-btn', eraser: 'figma-main-eraser-btn' };
    const keyboard = createEditorShortcuts({
        context(event) {
            const target = event?.target;
            return {
                enabled: AppState.pixelData.length > 0 && visible(document.getElementById('workbench-figma-main-toolbar')),
                typing: target instanceof HTMLElement && (target.isContentEditable || Boolean(target.closest('input, textarea, select, [contenteditable="true"]'))),
                busy: Boolean(AppState.eraserStroke || AppState.paintStroke || AppState.fillSelection || AppState.zoomState?.isDragging || AppState.comparePreviewDragging || AppState.palettePanelDrag || AppState.cropInteraction),
                dragging: Boolean(AppState.zoomState?.isDragging || AppState.comparePreviewDragging),
                modal: modalOpen(),
                panel: AppState.draftDrawerOpen || Boolean(AppState.workbenchTabletPanel),
                palette: AppState.palettePanelOpen || AppState.allColorsPanelOpen,
                tool: AppState.editor.activeTool,
                pickerBlocked: AppState.workbenchViewportMode !== 'desktop' || AppState.batchReplace.active || AppState.adjustPhase === 'waiting_donor'
            };
        },
        selectTool(tool) {
            const previous = captureTool();
            resetBatchReplaceState();
            if (tool !== 'palette') closeToolOverlays();
            document.getElementById(shortcutButtons[tool])?.click();
            if (tool === 'eyedropper') pickerPreviousTool = previous.tool === 'palette' ? palettePreviousTool : previous;
        },
        undo: () => topUndoBtn?.click(),
        redo: () => topRedoBtn?.click(),
        beginTemporaryPicker() {
            temporaryPickerTool = captureTool();
            temporaryPickerTool.state.selectedEdgeBeadsIndices = AppState.selectedEdgeBeadsIndices;
            setActiveEditorTool('eyedropper');
            updateWorkbenchUI();
        },
        endTemporaryPicker() {
            if (AppState.workbenchViewportMode === 'desktop' && AppState.editor.activeTool === 'eyedropper') restoreTool(temporaryPickerTool);
            temporaryPickerTool = null;
        },
        beginTemporaryPan() {
            temporaryPanTool = captureTool();
            setActiveEditorTool('pan');
            updateWorkbenchUI();
        },
        endTemporaryPan() {
            // An explicit close or color selection during Space owns the new tool.
            if (temporaryPanTool?.tool !== 'palette' || AppState.palettePanelOpen || AppState.allColorsPanelOpen) restoreTool(temporaryPanTool);
            temporaryPanTool = null;
        },
        stopPan() {
            if (!temporaryPanTool) return;
            AppState.zoomState.isDragging = false;
            AppState.comparePreviewDragging = false;
            document.getElementById('result-canvas')?.classList.remove('cursor-grabbing');
        },
        defer: callback => window.setTimeout(callback, 0),
        escape() {
            if (visible(document.getElementById('delete-confirm-modal'))) {
                document.getElementById('delete-confirm-no')?.click();
                return;
            }
            if (modalOpen()) return;
            if (AppState.draftDrawerOpen) {
                AppState.draftDrawerOpen = false;
            } else if (AppState.workbenchTabletPanel) {
                AppState.workbenchTabletPanel = null;
            } else if (AppState.palettePanelOpen || AppState.allColorsPanelOpen) {
                closePalettePanel();
                closeAllColorsPanel();
            } else if (AppState.eyedropperMode || AppState.batchReplace.active || AppState.adjustPhase === 'waiting_donor') {
                const wasPicker = AppState.eyedropperMode;
                const wasBatchReplace = AppState.batchReplace.active;
                const wasPaletteReplace = AppState.batchReplace.origin === 'palette';
                resetBatchReplaceState();
                AppState.highlightedColorId = null;
                AppState.receiverIndex = null;
                AppState.adjustPhase = 'waiting_receiver';
                const previous = wasPicker ? pickerPreviousTool : wasBatchReplace ? palettePreviousTool : null;
                const restoredPaletteTool = wasPaletteReplace && restorePaletteToolSession();
                if (!restoredPaletteTool) {
                    if (previous && previous.patternId === AppState.colorSelectionPatternId) restoreTool(previous);
                    else toolMenuActions[AppState.lastBrushTool || 'brush']();
                }
                renderResult(document.getElementById('result-canvas'), AppState.stagedPixelData || AppState.pixelData, AppState.gridWidth, AppState.gridHeight, AppState.highlightedColorId);
            } else if (AppState.highlightedColorId !== null) {
                AppState.highlightedColorId = null;
                renderResult(document.getElementById('result-canvas'), AppState.stagedPixelData || AppState.pixelData, AppState.gridWidth, AppState.gridHeight, null);
            } else if (AppState.editor.activeTool !== 'pan') {
                document.getElementById('figma-main-pan-btn')?.click();
                renderResult(document.getElementById('result-canvas'), AppState.stagedPixelData || AppState.pixelData, AppState.gridWidth, AppState.gridHeight, AppState.highlightedColorId);
            }
            updateWorkbenchUI();
        }
    });
    window.addEventListener('keydown', event => {
        if (!isMobileLoadingActive()) keyboard.keydown(event);
    });
    window.addEventListener('keyup', keyboard.keyup);
    window.addEventListener('mouseup', keyboard.pointerup);
    window.addEventListener('blur', keyboard.blur);
    document.addEventListener('visibilitychange', () => { if (document.hidden) keyboard.blur(); });

    const topCancelBtn = document.getElementById('workbench-top-cancel-btn');
    if (topCancelBtn) {
        topCancelBtn.addEventListener('click', () => {
            adjustCancel();
            refreshQualityOverlay();
            updateWorkbenchUI();
        });
    }

    const resetPatternBtn = document.getElementById('reset-pattern-btn');
    if (resetPatternBtn) {
        resetPatternBtn.addEventListener('click', resetPatternToGenerated);
    }

    installWorkbenchHistory({ updateUI: updateWorkbenchUI, restore: restoreWorkbenchDraft });
    const saveDraftBtn = document.getElementById('save-draft-btn');
    if (saveDraftBtn) {
        saveDraftBtn.addEventListener('click', async (event) => {
            event.preventDefault();
            event.stopPropagation();
            await saveWorkbenchDraftFromButton();
        });
    }

    const toggleDraftDrawerBtn = document.getElementById('toggle-draft-drawer-btn');
    if (toggleDraftDrawerBtn) {
        toggleDraftDrawerBtn.addEventListener('click', toggleDraftDrawer);
    }

    const exportDraftsBtn = document.getElementById('export-drafts-btn');
    if (exportDraftsBtn) {
        exportDraftsBtn.addEventListener('click', exportWorkbenchDrafts);
    }

    document.addEventListener('pointerdown', (event) => {
        if (!AppState.draftDrawerOpen) return;
        const draftDrawer = document.getElementById('draft-drawer');
        const saveDraftBtn = document.getElementById('save-draft-btn');
        const toggleDraftDrawerBtn = document.getElementById('toggle-draft-drawer-btn');
        const target = event.target;
        if (document.getElementById('workbench-history-modal')?.contains(target) || draftDrawer?.contains(target) || saveDraftBtn?.contains(target) || toggleDraftDrawerBtn?.contains(target) || document.getElementById('mobile-home-drafts')?.contains(target)) return;
        AppState.draftDrawerOpen = false;
        updateWorkbenchUI();
    });

    document.addEventListener('pointerdown', (event) => {
        if (!AppState.allColorsPanelOpen || mobilePaletteDialog?.open) return;
        if (AppState.workbenchViewportMode === 'desktop' && document.getElementById('result-container')?.contains(event.target)) return;
        const panel = document.getElementById('all-colors-panel');
        const toggleBtn = document.getElementById('toggle-all-colors-panel-btn');
        const target = event.target;
        if (panel?.contains(target) || toggleBtn?.contains(target) || document.getElementById('figma-main-palette-btn')?.contains(target)
            || (AppState.workbenchViewportMode === 'mobile' && togglePalettePanelBtn?.contains(target))) return;
        if (document.getElementById('result-container')?.contains(target)) AppState.paletteDismissClickUntil = Date.now() + 600;
        closeAllColorsPanel();
        updateWorkbenchUI();
    });

    document.addEventListener('pointerdown', (event) => {
        if (!AppState.palettePanelOpen || mobilePaletteDialog?.open) return;
        if (AppState.workbenchViewportMode === 'desktop' && document.getElementById('result-container')?.contains(event.target)) return;
        const panel = document.getElementById('palette-panel');
        const toggleBtn = document.getElementById('toggle-palette-panel-btn');
        const target = event.target;
        if (panel?.contains(target) || toggleBtn?.contains(target) || document.getElementById('figma-main-palette-btn')?.contains(target)) return;
        if (document.getElementById('result-container')?.contains(target)) AppState.paletteDismissClickUntil = Date.now() + 600;
        closePalettePanel();
        updateWorkbenchUI();
    });

    const importDraftsFile = document.getElementById('import-drafts-file');
    if (importDraftsFile) {
        importDraftsFile.addEventListener('change', async (event) => {
            await importWorkbenchDraftFile(event.target.files[0]);
            event.target.value = '';
        });
    }

    const draftBoxList = document.getElementById('draft-box-list');
    if (draftBoxList) {
        let suppressDraftClickUntil = 0;
        const handleDraftButtonAction = async (button) => {
            const action = button.getAttribute('data-draft-action');
            const draftId = button.getAttribute('data-draft-id');
            if (!draftId) return;
            if (action === 'restore') {
                restoreWorkbenchDraft(draftId);
                return;
            }
            if (action === 'history') { toggleWorkbenchDraftHistory(draftId); return; }
            if (action === 'restore-version') { restoreWorkbenchDraft(draftId, button.getAttribute('data-version-id')); return; }
            if (action === 'export') {
                exportWorkbenchDraft(draftId);
                return;
            }
            if (action === 'delete') {
                await deleteWorkbenchDraft(draftId);
                updateWorkbenchUI();
            }
        };
        draftBoxList.addEventListener('pointerdown', async (event) => {
            const button = event.target.closest('button[data-draft-action]');
            if (!button) return;
            event.preventDefault();
            event.stopPropagation();
            suppressDraftClickUntil = Date.now() + 600;
            await handleDraftButtonAction(button);
        });
        draftBoxList.addEventListener('click', async (event) => {
            const button = event.target.closest('button[data-draft-action]');
            if (!button) return;
            if (Date.now() < suppressDraftClickUntil) {
                event.preventDefault();
                event.stopPropagation();
                return;
            }
            await handleDraftButtonAction(button);
        });
        draftBoxList.addEventListener('focusin', (event) => {
            const input = event.target.closest('input[data-draft-action="rename"]');
            if (!input) return;
            input.dataset.originalName = input.value;
        });
        draftBoxList.addEventListener('keydown', async (event) => {
            const input = event.target.closest('input[data-draft-action="rename"]');
            if (!input) return;
            if (event.key === 'Enter') {
                event.preventDefault();
                await renameWorkbenchDraft(input.getAttribute('data-draft-id'), input.value);
                updateWorkbenchUI();
            }
            if (event.key === 'Escape') {
                event.preventDefault();
                input.value = input.dataset.originalName || input.value;
                input.blur();
            }
        });
        draftBoxList.addEventListener('focusout', async (event) => {
            const input = event.target.closest('input[data-draft-action="rename"]');
            if (!input) return;
            const nextDraftAction = event.relatedTarget?.closest?.('button[data-draft-action]');
            if (nextDraftAction) return;
            await renameWorkbenchDraft(input.getAttribute('data-draft-id'), input.value);
            updateWorkbenchUI();
        });
    }

    const collapseEditToolbarBtn = document.getElementById('collapse-edit-toolbar-btn');
    if (collapseEditToolbarBtn) {
        collapseEditToolbarBtn.addEventListener('click', collapseWorkbenchEditToolbar);
    }

    const expandEditToolbarBtn = document.getElementById('expand-edit-toolbar-btn');
    if (expandEditToolbarBtn) {
        expandEditToolbarBtn.addEventListener('click', expandWorkbenchEditToolbar);
    }

    const downloadImgBtn = document.getElementById('download-image-btn');
    if (downloadImgBtn) {
        downloadImgBtn.addEventListener('click', () => downloadAndSaveWorkbenchDraft(downloadImage));
    }

    const downloadMirroredImgBtn = document.getElementById('download-mirrored-image-btn');
    if (downloadMirroredImgBtn) {
        downloadMirroredImgBtn.addEventListener('click', () => downloadAndSaveWorkbenchDraft(downloadMirroredImage));
    }

    const downloadRawImgBtn = document.getElementById('download-raw-image-btn');
    if (downloadRawImgBtn) {
        downloadRawImgBtn.addEventListener('click', downloadRawImage);
    }

    // --- 缩放与平移（features/zoom.js） ---
    const resultContainer = document.getElementById('result-container');
    const resultCanvas = document.getElementById('result-canvas');
    document.getElementById('mobile-editor-reset-view')?.addEventListener('click', resetZoom);
    const zoomResetBtn = document.getElementById('zoom-reset-btn');

    if (zoomResetBtn) {
        zoomResetBtn.addEventListener('click', resetZoom);
    }

    initZoomEvents(resultContainer, resultCanvas, zoomResetBtn, (e) => {
        if (AppState.editMode === 'adjust' || AppState.editMode === 'delete') {
            const undoCount = AppState.editor.undoStack.length;
            handleResultCanvasClickForAdjust(e);
            if (AppState.editor.undoStack.length !== undoCount) dismissMobilePaletteHint();
            refreshQualityOverlay();
            updateWorkbenchUI();
        }
    }, cancelFillSelection);

    initCanvasContextMenu(resultContainer, resultCanvas, () => {
        refreshQualityOverlay();
        updateWorkbenchUI();
    });

    if (resultCanvas) {
        // Consume the entire picker click, including when Alt is released before mouseup.
        let pickerMouseDown = false;
        resultCanvas.addEventListener('mousedown', event => {
            pickerMouseDown = false;
            if (!keyboard.temporaryPicker || event.button !== 0) return;
            pickerMouseDown = true;
            event.preventDefault();
            event.stopImmediatePropagation();
            if (AppState.workbenchViewportMode !== 'desktop' || modalOpen()
                || temporaryPickerTool?.patternId !== AppState.colorSelectionPatternId) return;
            const hit = getGridHitFromEvent(event);
            const color = hit && (AppState.stagedPixelData || AppState.pixelData)[hit.idx];
            if (!color || color.id === 'NONE') return;
            rememberPaintColor(color);
            Object.assign(temporaryPickerTool.state, {
                fillColor: AppState.fillColor, fillColorId: AppState.fillColorId,
                fillSourceMode: 'palette', fillSourceIndex: null, fillSourceSample: null
            });
            updateWorkbenchUI();
        }, true);
        resultCanvas.addEventListener('click', event => {
            if (!pickerMouseDown && !keyboard.temporaryPicker) return;
            pickerMouseDown = false;
            event.preventDefault();
            event.stopImmediatePropagation();
        }, true);
        resultCanvas.addEventListener('mouseleave', () => updateEraserHover(null, resultCanvas));
        window.addEventListener('blur', () => { if (endFillSelection()) updateWorkbenchUI(); });
        resultContainer.addEventListener('mousedown', (e) => {
            if (startFillSelection(e)) {
                e.preventDefault();
            }
        });
        window.addEventListener('mousemove', (e) => {
            if (moveFillSelection(e)) {
                e.preventDefault();
            }
        });
        window.addEventListener('mouseup', () => {
            if (!endFillSelection()) return;
            dismissMobilePaletteHint();
            refreshQualityOverlay();
            updateWorkbenchUI();
        });
        resultContainer.addEventListener('touchstart', (e) => {
            if (e.touches.length >= 2 && AppState.eraserStroke) {
                endFillSelection();
                updateWorkbenchUI();
            }
            if (startFillSelection(e)) {
                e.preventDefault();
            }
        }, { passive: false });
        window.addEventListener('touchmove', (e) => {
            if (moveFillSelection(e)) {
                e.preventDefault();
            }
        }, { passive: false });
        window.addEventListener('touchcancel', () => {
            const finish = AppState.workbenchViewportMode === 'mobile' ? cancelFillSelection : endFillSelection;
            if (finish()) updateWorkbenchUI();
        });
        window.addEventListener('touchend', (e) => {
            if (e.touches && e.touches.length > 0) return;
            if (!endFillSelection()) return;
            dismissMobilePaletteHint();
            refreshQualityOverlay();
            updateWorkbenchUI();
        });
    }

    window.addEventListener('resize', () => {
        updateWorkbenchUI();
    });

    window.addEventListener('orientationchange', () => {
        window.setTimeout(() => {
            updateWorkbenchUI();
        }, 50);
    });

    window.visualViewport?.addEventListener('resize', () => {
        updateWorkbenchUI();
    });

    window.addEventListener('beforeunload', warnBeforeWorkbenchUnload);
    installWorkbenchAutoSave();
    updateWorkbenchUI();
});
