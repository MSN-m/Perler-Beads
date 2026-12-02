// Desktop file drops share the existing image loader; links are never fetched.
export function installDesktopImageDrop({ zone, enabled, desktop, upload, invalid, doc = document, view = window }) {
    if (!zone) return;
    const hasFiles = event => Array.from(event.dataTransfer?.types || []).includes('Files')
        || Boolean(event.dataTransfer?.files?.length);
    const clear = () => zone.classList.remove('is-drag-over');
    const over = event => {
        if (!enabled() || !hasFiles(event)) { clear(); return; }
        event.preventDefault();
        event.dataTransfer.dropEffect = 'copy';
        zone.classList.add('is-drag-over');
    };
    zone.addEventListener('dragenter', over);
    zone.addEventListener('dragover', over);
    zone.addEventListener('dragleave', event => {
        if (!event.relatedTarget || !zone.contains(event.relatedTarget)) clear();
    });
    zone.addEventListener('drop', event => {
        clear();
        if (!enabled() || !hasFiles(event)) return;
        event.preventDefault();
        const image = Array.from(event.dataTransfer.files || []).find(file => file.type.startsWith('image/')
            || (!file.type && /\.(png|jpe?g|gif|webp|bmp|svg|avif|ico|heic|heif)$/i.test(file.name)));
        if (image) upload(image);
        else invalid();
    });
    // File drops outside the allowed area must not navigate away from the current project.
    doc.addEventListener('dragover', event => {
        if (!desktop() || !hasFiles(event)) return;
        event.preventDefault();
        if (!enabled() || !zone.contains(event.target)) event.dataTransfer.dropEffect = 'none';
    });
    doc.addEventListener('drop', event => {
        clear();
        if (desktop() && hasFiles(event)) event.preventDefault();
    });
    doc.addEventListener('dragend', clear);
    view.addEventListener('blur', clear);
    view.addEventListener('resize', clear);
}
