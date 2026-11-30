import test from 'node:test';
import assert from 'node:assert/strict';
import { AppState } from '../src/state.js';
import { expandBrushGrid, captureBrushGrid, restoreBrushGrid } from '../src/features/brush-grid.js';
import { recordPixelAction, undoGlobalEditorOperation, redoGlobalEditorOperation, mirrorEditorHistory, mirrorPixelRows } from '../src/editor.js';
const pixel = id => ({ id, r: 10, g: 20, b: 30 });
function setup() {
    Object.assign(AppState, { gridWidth: 2, gridHeight: 2, pixelData: ['A','B','C','D'].map(pixel),
        stagedPixelData: ['A','B','C','D'].map(pixel), generatedPixelData: ['A','B','C','D'].map(pixel),
        stagedActions: [], paintStroke: null, selectedEdgeBeadsIndices: [], renderedMinX: 0, renderedMinY: 0,
        receiverIndex: null, fillSourceIndex: null, operationHoverIndex: null, qualityIssues: [], qualityOverlayVisible: false });
    Object.assign(AppState.editor, { originalPixelData: ['A','B','C','D'].map(pixel), undoStack: [], redoStack: [] });
}
function grow(x,y) {
    AppState.paintStroke={indices:[],prevColors:[],seen:new Set()};
    const hit=expandBrushGrid(x,y);
    AppState.stagedPixelData[hit.idx]=pixel('X');
    recordPixelAction({beforeGrid:AppState.paintStroke.gridBefore,afterGrid:captureBrushGrid()});
    AppState.paintStroke=null;
    return hit;
}
for (const [x,y,w,h,origin] of [[2,0,3,2,0],[0,2,2,3,0],[-1,0,3,2,1],[0,-1,2,3,2],[-2,-3,4,5,14]]) {
    test(`expand toward (${x},${y}) preserves original cells and fills new space with NONE`,()=>{
        setup(); const hit=expandBrushGrid(x,y);
        assert.deepEqual([AppState.gridWidth,AppState.gridHeight],[w,h]);
        for (const pixels of [AppState.pixelData,AppState.stagedPixelData,AppState.generatedPixelData]) {
            assert.equal(pixels.length,w*h); assert.equal(pixels[origin].id,'A'); assert.equal(pixels[origin+1].id,'B');
            assert.equal(pixels[origin+w].id,'C'); assert.equal(pixels[origin+w+1].id,'D');
            assert.equal(pixels[hit.idx].id,'NONE');
        }
        assert.equal(AppState.editor.originalPixelData.length,4);
        assert.equal(AppState.editor.undoStack.length,0);
    });
}
test('undo and redo restore dimensions, transparent cells and all earlier edits across multiple expansions',()=>{
    setup();
    AppState.stagedPixelData[0]=pixel('Z');recordPixelAction({index:0,prevColor:pixel('A'),nextColor:pixel('Z')});
    grow(-1,-1);grow(4,4);
    assert.deepEqual([AppState.gridWidth,AppState.gridHeight],[5,5]);
    undoGlobalEditorOperation();assert.deepEqual([AppState.gridWidth,AppState.gridHeight],[3,3]);
    assert.equal(AppState.stagedPixelData[4].id,'Z');
    undoGlobalEditorOperation();assert.deepEqual([AppState.gridWidth,AppState.gridHeight],[2,2]);
    undoGlobalEditorOperation();assert.equal(AppState.stagedPixelData[0].id,'A');
    redoGlobalEditorOperation();redoGlobalEditorOperation();redoGlobalEditorOperation();
    assert.deepEqual([AppState.gridWidth,AppState.gridHeight],[5,5]);
    assert.equal(AppState.stagedPixelData[6].id,'Z');assert.equal(AppState.pixelData[24].id,'X');
});
test('mirroring rebases each history snapshot at its own width, including future redo operations',()=>{
    setup();AppState.stagedPixelData[0]=pixel('Z');recordPixelAction({index:0,prevColor:pixel('A'),nextColor:pixel('Z')});
    grow(-1,-1);grow(4,4);undoGlobalEditorOperation();
    for(const key of ['pixelData','stagedPixelData','generatedPixelData']) AppState[key]=mirrorPixelRows(AppState[key],3);
    mirrorEditorHistory(3);redoGlobalEditorOperation();
    assert.equal(AppState.stagedPixelData[20].id,'X');
    undoGlobalEditorOperation();undoGlobalEditorOperation();undoGlobalEditorOperation();
    assert.deepEqual(AppState.stagedPixelData.map(p=>p.id),['B','A','D','C']);
    redoGlobalEditorOperation();assert.equal(AppState.stagedPixelData[1].id,'Z');
});
test('an expanding stroke includes cells painted before the first resize and can cancel without a history entry',()=>{
    setup();const initial=captureBrushGrid();
    AppState.paintStroke={indices:[0],prevColors:[pixel('A')],seen:new Set([0])};
    AppState.stagedPixelData[0]=pixel('X');const hit=expandBrushGrid(-1,-1);
    assert.deepEqual(AppState.paintStroke.indices,[4]);assert.ok(AppState.paintStroke.seen.has(4));
    AppState.stagedPixelData[hit.idx]=pixel('X');
    const before=AppState.paintStroke.gridBefore;AppState.paintStroke=null;restoreBrushGrid(before);
    assert.deepEqual(captureBrushGrid(),initial);assert.equal(AppState.editor.undoStack.length,0);
});
test('invalid or oversized pointer coordinates cannot allocate a grid or change history',()=>{
    setup();const before=captureBrushGrid();
    for(const [x,y] of [[NaN,0],[Infinity,0],[1.5,0],[512,0],[-512,0]]) assert.equal(expandBrushGrid(x,y),null);
    assert.deepEqual(captureBrushGrid(),before);
});

test('real brush handlers start outside the canvas, keep the image anchored, commit once and undo the resize',async()=>{
    const {startFillSelection,moveFillSelection,endFillSelection,cancelFillSelection}=await import('../src/features/adjust.js');
    const {renderResult}=await import('../src/renderer.js');
    const context=new Proxy({}, {get:(object,key)=>object[key]??(()=>{})});
    const canvas={id:'result-canvas',style:{},getContext:()=>context,getBoundingClientRect:()=>({left:AppState.zoomState.x,top:AppState.zoomState.y})};
    const container={getBoundingClientRect:()=>({left:0,top:0,right:1000,bottom:1000})};
    const counters=Object.fromEntries(['total-beads-count','color-types-count','color-stats'].map(id=>[id,{}]));
    globalThis.document={addEventListener(){},getElementById:id=>({'result-canvas':canvas,'result-container':container}[id]||counters[id]||null)};
    globalThis.window={alert(){throw Error('unexpected size limit');}};
    globalThis.getComputedStyle=()=>({getPropertyValue:()=> '#DE5387'});
    const initialize=()=>{
        setup();Object.assign(AppState,{fillMode:true,fillColor:pixel('X'),fillColorId:'X',clearBaseMode:false,colorEraseMode:false,
            editMode:'adjust',paletteDismissClickUntil:0,zoomState:{scale:1,x:300,y:300,isDragging:false}});
        AppState.editor.activeTool='brush';renderResult(canvas,AppState.stagedPixelData,2,2);
    };
    initialize();
    assert.equal(startFillSelection({clientX:405,clientY:345,target:container,button:0}),true);
    assert.equal(AppState.gridWidth,3);assert.equal(AppState.zoomState.x,300);
    moveFillSelection({clientX:315,clientY:345,target:container});
    assert.equal(AppState.gridWidth,4);assert.equal(AppState.zoomState.x,270);
    endFillSelection();assert.equal(AppState.editor.undoStack.length,1);
    undoGlobalEditorOperation();assert.deepEqual([AppState.gridWidth,AppState.gridHeight],[2,2]);
    assert.deepEqual(AppState.stagedPixelData.map(p=>p.id),['A','B','C','D']);
    redoGlobalEditorOperation();assert.equal(AppState.stagedPixelData.filter(p=>p.id==='X').length,2);
    initialize();startFillSelection({clientX:315,clientY:315,target:canvas,button:0});
    cancelFillSelection();assert.deepEqual([AppState.gridWidth,AppState.gridHeight],[2,2]);
    assert.deepEqual([AppState.zoomState.x,AppState.zoomState.y],[300,300]);
    assert.equal(AppState.editor.undoStack.length,0);
});
