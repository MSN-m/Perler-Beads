const MAX_RECOVERY_EDGE = 1200;
const MAX_RECOVERY_BYTES = 512 * 1024;

// Only the recovery copy is encoded here. The working canvas stays at full resolution.
export function captureRecoveryImage(source, createCanvas = () => document.createElement('canvas')) {
    const { width, height } = source;
    if (!width || !height) throw new Error('原图还未就绪，请稍后重试。');
    const longEdge = Math.max(width, height);
    let targetEdge = Math.min(longEdge, MAX_RECOVERY_EDGE);
    const copy = createCanvas();
    // Data URLs are ASCII, so their character count is their stored byte count.
    while (targetEdge >= 1) {
        const scale = targetEdge / longEdge;
        copy.width = Math.max(1, Math.round(width * scale));
        copy.height = Math.max(1, Math.round(height * scale));
        const ctx = copy.getContext('2d');
        if (!ctx) break;
        ctx.drawImage(source, 0, 0, copy.width, copy.height);

        const png = copy.toDataURL('image/png');
        if (png.startsWith('data:image/png;') && png.length <= MAX_RECOVERY_BYTES) return png;
        if (targetEdge < longEdge) {
            const webp = copy.toDataURL('image/webp', 0.85);
            if (webp.startsWith('data:image/webp;') && webp.length <= MAX_RECOVERY_BYTES) return webp;
        }
        targetEdge = Math.floor(targetEdge * 0.75);
    }
    throw new Error('无法缩小恢复用图片，当前图片仍保留。');
}
