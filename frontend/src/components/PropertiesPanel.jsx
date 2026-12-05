import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { BOARD_PRESETS, clampBoardSize } from '../editor/boardModel';
import { LayerCountField, TextInspector, ToolSettings, TraceInspector, ViaInspector } from './RoutingInspector';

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
        </div>
    );
}

const TOOL_TITLES = { traces: 'Trace tool', vias: 'Via tool', text: 'Text tool' };
const ITEM_TITLES = { trace: 'Trace', via: 'Via', text: 'Text' };

export default function PropertiesPanel({
    placed,
    component,
    board,
    partCount,
    onResizeBoard,
    onChangeLayerCount,
    onDelete,
    tool,
    toolSettings,
    onChangeToolSettings,
    activeLayer,
    selectedItem,
    item,
    itemProblem,
    onUpdateItem,
    onDeleteItem,
    counts,
}) {
    const showPart = placed && component;
    const showItem = !showPart && item;
    const showTool = !showPart && !showItem && TOOL_TITLES[tool];
    const title = showPart ? 'Part' : showItem ? ITEM_TITLES[selectedItem.kind] : showTool ? TOOL_TITLES[tool] : 'Board';

    return (
        <aside className="panel inspector">
            <header className="panel__header">
                <h2 className="panel__title">{title}</h2>
            </header>

            {showPart ? (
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
            ) : showItem ? (
                <div className="inspector__body">
                    {selectedItem.kind === 'trace' && (
                        <TraceInspector trace={item} problem={itemProblem} layerCount={board.layers} onUpdate={onUpdateItem} onDelete={onDeleteItem} />
                    )}
                    {selectedItem.kind === 'via' && (
                        <ViaInspector via={item} problem={itemProblem} onUpdate={onUpdateItem} onDelete={onDeleteItem} />
                    )}
                    {selectedItem.kind === 'text' && (
                        <TextInspector text={item} problem={itemProblem} onUpdate={onUpdateItem} onDelete={onDeleteItem} />
                    )}
                </div>
            ) : showTool ? (
                <div className="inspector__body">
                    <ToolSettings
                        tool={tool}
                        settings={toolSettings}
                        onChange={onChangeToolSettings}
                        activeLayer={activeLayer}
                        layerCount={board.layers}
                    />
                </div>
            ) : (
                <div className="inspector__body">
                    <BoardSizeFields
                        key={`${board.width}x${board.height}`}
                        width={board.width}
                        height={board.height}
                        onResize={onResizeBoard}
                    />

                    <LayerCountField value={board.layers} onChange={onChangeLayerCount} />

                    <dl className="inspector__grid">
                        <dt>Parts</dt>
                        <dd className="mono">{partCount}</dd>
                        <dt>Traces</dt>
                        <dd className="mono">{counts.traces}</dd>
                        <dt>Vias</dt>
                        <dd className="mono">{counts.vias}</dd>
                        <dt>Texts</dt>
                        <dd className="mono">{counts.texts}</dd>
                        <dt>Grid</dt>
                        <dd className="mono">0.50 mm</dd>
                        <dt>Part spacing</dt>
                        <dd className="mono">0.25 mm</dd>
                        <dt>Clearance</dt>
                        <dd className="mono">0.20 mm</dd>
                    </dl>
                </div>
            )}
        </aside>
    );
}
