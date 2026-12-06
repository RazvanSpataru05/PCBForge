import { useEffect, useRef, useState } from 'react';
import { ZoomIn, ZoomOut } from 'lucide-react';
import './Modal.css';
import './AvatarCropModal.css';

const STAGE = 280;
const MAX_ZOOM = 4;

export default function AvatarCropModal({ file, saving, error, onCancel, onSave }) {
    const [src, setSrc] = useState(null);
    const [natural, setNatural] = useState(null);
    const [zoom, setZoom] = useState(1);
    const [offset, setOffset] = useState({ x: 0, y: 0 });
    const dragRef = useRef(null);

    useEffect(() => {
        const url = URL.createObjectURL(file);
        setSrc(url);
        return () => URL.revokeObjectURL(url);
    }, [file]);

    const baseScale = natural ? STAGE / Math.min(natural.w, natural.h) : 1;
    const scale = baseScale * zoom;
    const shownW = natural ? natural.w * scale : 0;
    const shownH = natural ? natural.h * scale : 0;

    const clamp = (o, w = shownW, h = shownH) => ({
        x: Math.min(0, Math.max(STAGE - w, o.x)),
        y: Math.min(0, Math.max(STAGE - h, o.y)),
    });

    const handleLoad = (e) => {
        const w = e.currentTarget.naturalWidth;
        const h = e.currentTarget.naturalHeight;
        const s = STAGE / Math.min(w, h);
        setNatural({ w, h });
        setZoom(1);
        setOffset({ x: (STAGE - w * s) / 2, y: (STAGE - h * s) / 2 });
    };

    const applyZoom = (next) => {
        if (!natural) return;
        const z = Math.min(MAX_ZOOM, Math.max(1, next));
        const nextScale = baseScale * z;
        const center = STAGE / 2;
        const ratio = nextScale / scale;
        const moved = { x: center - (center - offset.x) * ratio, y: center - (center - offset.y) * ratio };
        setZoom(z);
        setOffset(clamp(moved, natural.w * nextScale, natural.h * nextScale));
    };

    const handlePointerDown = (e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        dragRef.current = { x: e.clientX, y: e.clientY, start: offset };
    };

    const handlePointerMove = (e) => {
        const d = dragRef.current;
        if (!d) return;
        setOffset(clamp({ x: d.start.x + e.clientX - d.x, y: d.start.y + e.clientY - d.y }));
    };

    const handlePointerUp = () => {
        dragRef.current = null;
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        if (!natural || saving) return;
        const size = Math.min(natural.w, natural.h, Math.round(STAGE / scale));
        onSave({
            x: Math.min(natural.w - size, Math.max(0, Math.round(-offset.x / scale))),
            y: Math.min(natural.h - size, Math.max(0, Math.round(-offset.y / scale))),
            size,
        });
    };

    return (
        <div className="modal-backdrop">
            <form className="modal crop-modal" onSubmit={handleSubmit}>
                <h3>Profile photo</h3>
                <p>Drag to position, zoom to fit. The circle is what others will see.</p>

                <div
                    className="crop-stage"
                    style={{ width: STAGE, height: STAGE }}
                    onPointerDown={handlePointerDown}
                    onPointerMove={handlePointerMove}
                    onPointerUp={handlePointerUp}
                    onPointerCancel={handlePointerUp}
                    onWheel={(e) => applyZoom(zoom * (e.deltaY < 0 ? 1.1 : 1 / 1.1))}
                >
                    {src && (
                        <img
                            src={src}
                            alt=""
                            draggable={false}
                            onLoad={handleLoad}
                            style={{
                                width: shownW || undefined,
                                height: shownH || undefined,
                                transform: `translate(${offset.x}px, ${offset.y}px)`,
                                visibility: natural ? 'visible' : 'hidden',
                            }}
                        />
                    )}
                    <div className="crop-stage__mask" aria-hidden="true" />
                </div>

                <div className="crop-zoom">
                    <ZoomOut size={14} strokeWidth={1.75} aria-hidden="true" />
                    <input
                        type="range"
                        min={1}
                        max={MAX_ZOOM}
                        step={0.01}
                        value={zoom}
                        onChange={(e) => applyZoom(Number(e.target.value))}
                        aria-label="Zoom"
                    />
                    <ZoomIn size={14} strokeWidth={1.75} aria-hidden="true" />
                </div>

                {natural && (
                    <span className="modal__hint mono">
                        {natural.w} × {natural.h} px · saved as 256 × 256
                    </span>
                )}

                {error && <div className="modal__error">{error}</div>}

                <div className="modal__actions">
                    <button type="button" onClick={onCancel} disabled={saving}>Cancel</button>
                    <button type="submit" className="modal__primary" disabled={!natural || saving}>
                        {saving ? 'Uploading…' : 'Save photo'}
                    </button>
                </div>
            </form>
        </div>
    );
}
