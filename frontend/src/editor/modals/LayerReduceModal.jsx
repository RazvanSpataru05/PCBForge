import { useEffect } from 'react';
import '../../shared/Modal.css';

const plural = (count, one, many) => `${count} ${count === 1 ? one : many}`;

export default function LayerReduceModal({ removal, onCancel, onConfirm }) {
    const { innerTraceIds, viaIds, linkedTraceIds } = removal;

    useEffect(() => {
        const onKey = (e) => {
            if (e.key === 'Escape') onCancel();
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [onCancel]);

    const lines = [
        innerTraceIds.size > 0 && plural(innerTraceIds.size, 'trace on Inner 1 / Inner 2', 'traces on Inner 1 / Inner 2'),
        viaIds.size > 0 && plural(viaIds.size, 'blind / buried via', 'blind / buried vias'),
        linkedTraceIds.size > 0 && plural(linkedTraceIds.size, 'Top / Bottom trace that ends in one of those vias', 'Top / Bottom traces that end in those vias'),
    ].filter(Boolean);

    return (
        <div className="modal-backdrop">
            <div className="modal" role="alertdialog" aria-labelledby="layer-reduce-title">
                <h3 id="layer-reduce-title">Switch to 2 layers?</h3>
                <p>The inner layers will be removed, together with everything that depends on them:</p>
                <ul className="modal__list">
                    {lines.map((line) => <li key={line}>{line}</li>)}
                </ul>
                <p className="modal__hint">
                    Components, through vias and silkscreen text are kept. Nothing is saved until you click Save.
                </p>
                <div className="modal__actions">
                    <button type="button" onClick={onCancel} autoFocus>
                        Cancel
                    </button>
                    <button type="button" className="modal__primary" onClick={onConfirm}>
                        Remove and switch
                    </button>
                </div>
            </div>
        </div>
    );
}
