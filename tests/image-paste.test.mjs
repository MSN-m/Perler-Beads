import test from 'node:test';
import assert from 'node:assert/strict';
import { createDesktopImagePasteHandler } from '../src/features/image-paste.js';

const png = { type: 'image/png', name: 'clipboard.png' };
function fixture(extra = {}) {
    const uploads = [];
    const handler = createDesktopImagePasteHandler({ enabled: () => true, upload: file => uploads.push(file), ...extra });
    const event = (overrides = {}) => ({
        clipboardData: { items: [{ kind: 'file', type: png.type, getAsFile: () => png }] },
        preventDefault() { this.prevented = true; }, ...overrides
    });
    return { handler, uploads, event };
}
test('image paste imports one actual image and consumes the event', () => {
    const f = fixture(); const e = f.event();
    e.clipboardData.items.push({ kind: 'file', type: 'image/jpeg', getAsFile: () => ({ type: 'image/jpeg' }) });
    f.handler(e);
    assert.deepEqual(f.uploads, [png]); assert.equal(e.prevented, true);
});
test('text, links, null file entries and unavailable clipboard do not interrupt paste', () => {
    const f = fixture();
    for (const clipboardData of [null, { items: [{ kind: 'string', type: 'text/plain' }] }, { items: [{ kind: 'file', type: 'image/png', getAsFile: () => null }] }]) {
        const e = f.event({ clipboardData }); f.handler(e); assert.equal(e.prevented, undefined);
    }
    assert.deepEqual(f.uploads, []);
});
test('typing, disabled contexts and previously handled events cannot upload', () => {
    const f = fixture();
    for (const target of [{ isContentEditable: true }, { closest: () => ({}) }]) {
        const e = f.event({ target }); f.handler(e); assert.equal(e.prevented, undefined);
    }
    f.handler(f.event({ defaultPrevented: true }));
    assert.deepEqual(f.uploads, []);
    const disabled = fixture({ enabled: () => false }); const e = disabled.event(); disabled.handler(e);
    assert.deepEqual(disabled.uploads, []); assert.equal(e.prevented, undefined);
});
test('file fallback supports image-only clipboard files without interpreting text as URLs', () => {
    const f = fixture(); const e = f.event({ clipboardData: { files: [{type:'text/plain'}, png] } });
    f.handler(e); assert.deepEqual(f.uploads, [png]); assert.equal(e.prevented, true);
});
