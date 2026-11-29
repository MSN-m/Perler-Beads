import test from 'node:test';
import assert from 'node:assert/strict';
import { captureRecoveryImage } from '../src/platform/minitool/recovery-image.js';

function mockCanvas(encode) {
    const draws = [];
    const formats = [];
    const canvas = {
        getContext: () => ({ drawImage: (...args) => draws.push(args) }),
        toDataURL(type) {
            formats.push(type);
            return encode(type, canvas.width);
        }
    };
    return { canvas, draws, formats };
}

const png = 'data:image/png;base64,AAAA';
const webp = 'data:image/webp;base64,AAAA';
const oversizedPng = png + 'A'.repeat(512 * 1024);

test('large recovery image fits the budget while the 4:3 source remains untouched', () => {
    const source = Object.freeze({ width: 1920, height: 1440 });
    const c = mockCanvas(type => type === 'image/png' ? oversizedPng : webp);
    assert.equal(captureRecoveryImage(source, () => c.canvas), webp);
    assert.deepEqual(c.draws, [[source, 0, 0, 1200, 900]]);
    assert.deepEqual(c.formats, ['image/png', 'image/webp']);
});

test('unsupported WebP keeps resizing a copy until the PNG fits', () => {
    const source = Object.freeze({ width: 1920, height: 1440 });
    const c = mockCanvas((type, width) => width >= 1200 ? oversizedPng : png);
    assert.equal(captureRecoveryImage(source, () => c.canvas), png);
    assert.deepEqual(c.draws, [[source, 0, 0, 1200, 900], [source, 0, 0, 900, 675]]);
});

test('small images retain their dimensions and PNG encoding', () => {
    const source = Object.freeze({ width: 40, height: 60 });
    const c = mockCanvas(() => png);
    assert.equal(captureRecoveryImage(source, () => c.canvas), png);
    assert.deepEqual(c.draws, [[source, 0, 0, 40, 60]]);
    assert.deepEqual(c.formats, ['image/png']);
});
