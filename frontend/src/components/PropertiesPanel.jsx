import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { BOARD_PRESETS, clampBoardSize } from '../editor/boardModel';

const formatMm = (value) => `${Number(value).toFixed(2)} mm`;

function SizeInput({ label, value, onCommit }) {
    const [draft, setDraft] = useState(String(value));

    const commit = () => {
        const parsed = Number(draft.replace(',', '.'));
        if (!Number.isFinite(parsed)) {
            setDraft(String(value));
            return;
        }
        const next = clampBoardSize(parsed);
        setDraft(String(next));
        if (next !== value) onCommit(next);
    };

    return (
        <label className="size-field">
            <span className="size-field__label">{label}</span>
            <input
                className="size-field__input mono"
                type="text"
                inputMode="decimal"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onBlur={commit}
                onKeyDown={(e) => {
                    if (e.key === 'Enter') e.currentTarget.blur();
                    if (e.key === 'Escape') {
                        setDraft(String(value));
                        e.currentTarget.blur();
                    }
                }}
            />
            <span className="size-field__unit">mm</span>
        </label>
    );
}

function BoardSizeFields({ width, height, onResize }) {
    return (
        <div className="board-size">
            <div className="board-size__inputs">
                <SizeInput label="W" value={width} onCommit={(w) => onResize({ width: w, height })} />
                <span className="board-size__times" aria-hidden="true">×</span>
                <SizeInput label="H" value={height} onCommit={(h) => onResize({ width, height: h })} />
            </div>
            <div className="board-size__presets" role="group" aria-label="Common board sizes">
                {BOARD_PRESETS.map((p) => {
                    const active = p.width === width && p.height === height;
                    return (
                        <button
                            key={p.label}
                            type="button"
                            className={`board-size__preset mono${active ? ' board-size__preset--active' : ''}`}
                            onClick={() => onResize({ width: p.width, height: p.height })}
                            aria-pressed={active}
                        >
                            {p.label}
                        </button>
                    );
                })}
            </div>
            <p className="board-size__note">10 to 500 mm, in 0.5 mm steps.</p>
        </div>
    );
}

export default function PropertiesPanel({ placed, component, board, partCount, onResizeBoard, onDelete }) {
    return (
        <aside className="panel inspector">
            <header className="panel__header">
                <h2 className="panel__title">{placed && component ? 'Part' : 'Board'}</h2>
            </header>

            {!placed || !component ? (
                <div className="inspector__body">
                    <BoardSizeFields
                        key={`${board.width}x${board.height}`}
                        width={board.width}
                        height={board.height}
                        onResize={onResizeBoard}
                    />

                    <dl className="inspector__grid">
                        <dt>Parts placed</dt>
                        <dd className="mono">{partCount}</dd>
                        <dt>Grid</dt>
                        <dd className="mono">0.50 mm</dd>
                        <dt>Part spacing</dt>
                        <dd className="mono">0.25 mm</dd>
                    </dl>
                    <p className="inspector__hint">
                        Pick a part from the list to place it, or click a part on the board to edit it.
                    </p>
                </div>
            ) : (
                <div className="inspector__body">
                    <div className="inspector__name">{component.name}</div>

                    <dl className="inspector__grid">
                        <dt>Type</dt>
                        <dd>{component.type}</dd>
                        <dt>Package</dt>
                        <dd className="mono">{component.footprint}</dd>
                        <dt>X</dt>
                        <dd className="mono">{formatMm(placed.x)}</dd>
                        <dt>Y</dt>
                        <dd className="mono">{formatMm(placed.y)}</dd>
                        <dt>Rotation</dt>
                        <dd className="mono">{placed.rotation}°</dd>
                    </dl>

                    <button type="button" className="btn btn--outline" onClick={onDelete}>
                        <Trash2 size={14} strokeWidth={1.75} />
                        Remove part
                    </button>
                </div>
            )}
        </aside>
    );
}
