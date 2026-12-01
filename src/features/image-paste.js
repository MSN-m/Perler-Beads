// Handle explicit paste events only; no clipboard permission or background reads.
export function createDesktopImagePasteHandler({ enabled, upload }) {
    return event => {
        if (event.defaultPrevented || !enabled()) return;
        const target = event.target;
        if (target?.isContentEditable || target?.closest?.('input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="textbox"]')) return;
        const clipboard = event.clipboardData;
        if (!clipboard) return;
        let image = null;
        for (const item of Array.from(clipboard.items || [])) {
            if (item.kind === 'file' && item.type.startsWith('image/')) {
                image = item.getAsFile();
                if (image) break;
            }
        }
        if (!image) image = Array.from(clipboard.files || []).find(file => file.type.startsWith('image/'));
        if (!image) return;
        event.preventDefault();
        upload(image);
    };
}
