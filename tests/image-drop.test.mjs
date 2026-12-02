import test from 'node:test';
import assert from 'node:assert/strict';
import { installDesktopImageDrop } from '../src/features/image-drop.js';
function fixture() {
    const target = () => {
        const events = new Map(), classes = new Set();
        return {
            classList: { add: key => classes.add(key), remove: key => classes.delete(key), contains: key => classes.has(key) },
            addEventListener(type, handler) { events.set(type, handler); },
            fire(type, overrides = {}) {
                const event = { target: this, dataTransfer: { types: ['Files'], files: [{ type: 'image/png', name: 'a.png' }] }, preventDefault() { this.prevented = true; }, ...overrides };
                events.get(type)?.(event); return event;
            }
        };
    };
    const zone = target(), doc = target(), view = target(), child = {};
    zone.contains = node => node === zone || node === child;
    const state = { enabled: true, desktop: true }, uploads = [], errors = [];
    installDesktopImageDrop({ zone, doc, view, enabled: () => state.enabled, desktop: () => state.desktop, upload: file => uploads.push(file), invalid: () => errors.push('invalid') });
    return { zone, doc, view, child, state, uploads, errors };
}
test('file hover highlights the area; nested movement retains it; leaving clears it', () => {
    const f = fixture(); const event = f.zone.fire('dragover');
    assert.equal(event.prevented, true); assert.equal(event.dataTransfer.dropEffect, 'copy');
    assert.equal(f.zone.classList.contains('is-drag-over'), true);
    f.zone.fire('dragleave', { relatedTarget: f.child }); assert.equal(f.zone.classList.contains('is-drag-over'), true);
    f.zone.fire('dragleave', { relatedTarget: {} }); assert.equal(f.zone.classList.contains('is-drag-over'), false);
});
test('drop uploads only the first image, supports missing MIME, and rejects non-images', () => {
    const f = fixture(); const image = {type:'image/jpeg',name:'a.jpg'};
    f.zone.fire('drop', { dataTransfer: { types:['Files'], files:[{type:'text/plain',name:'a.txt'},image,{type:'image/png'}] } });
    assert.deepEqual(f.uploads,[image]);
    f.zone.fire('drop', { dataTransfer: { types:['Files'], files:[{type:'',name:'photo.PNG'}] } });
    assert.equal(f.uploads.length,2);
    f.zone.fire('drop', { dataTransfer: { types:['Files'], files:[{type:'text/plain',name:'a.txt'}] } });
    assert.deepEqual(f.errors,['invalid']);
});
test('state changes before release prevent upload; PC file drops cannot navigate away', () => {
    const f=fixture(); f.zone.fire('dragenter'); f.state.enabled=false;
    f.zone.fire('drop'); assert.deepEqual(f.uploads,[]); assert.equal(f.zone.classList.contains('is-drag-over'),false);
    const over=f.doc.fire('dragover'); assert.equal(over.prevented,true); assert.equal(over.dataTransfer.dropEffect,'none');
    assert.equal(f.doc.fire('drop').prevented,true);
});
test('outside-area drops never upload; URLs and mobile contexts keep existing behavior', () => {
    const f=fixture(); assert.equal(f.doc.fire('drop').prevented,true); assert.deepEqual(f.uploads,[]);
    const link={types:['text/uri-list'],files:[]};
    assert.equal(f.zone.fire('drop',{dataTransfer:link}).prevented,undefined);
    assert.equal(f.doc.fire('dragover',{dataTransfer:link}).prevented,undefined);
    f.state.desktop=false; f.state.enabled=false;
    assert.equal(f.doc.fire('drop').prevented,undefined); assert.equal(f.zone.fire('dragover').prevented,undefined);
});
test('drop, blur, resize and canceled drags remove hover feedback', () => {
    const f=fixture();
    for (const [target,type] of [[f.doc,'dragend'],[f.view,'blur'],[f.view,'resize'],[f.doc,'drop']]) {
        f.zone.fire('dragenter'); target.fire(type); assert.equal(f.zone.classList.contains('is-drag-over'),false);
    }
});
