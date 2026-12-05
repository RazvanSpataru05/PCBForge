import { useState } from 'react';
import { Trash2, TriangleAlert } from 'lucide-react';
import {
    LAYER_COUNTS,
    TEXT_MAX_LENGTH,
    TEXT_MAX_SIZE,
    TEXT_MIN_SIZE,
    TEXT_SIZES,
    TRACE_WIDTHS,
    VIA_SIZES,
    VIA_TYPE_NAMES,
    copperLayers,
    layerById,
    spanKey,
    spanLabel,
    viaSizeOf,
    viaSpans,
    viaType,
} from '../editor/layers';
import { pathLength } from '../editor/routingGeometry';

const formatMm = (value) => `${Number(value).toFixed(2)} mm`;

export function ChipGroup({ label, options, value, onChange }) {
    return (
        <div className="chip-field">
            {label && <span className="chip-field__label">{label}</span>}
            <div className="chip-group" role="group" aria-label={label}>
                {options.map((o) => {
                    const active = o.value === value;
                    return (
                        <button
                            key={String(o.value)}
                            type="button"
                            className={`chip${o.mono === false ? '' : ' mono'}${active ? ' chip--active' : ''}`}
                            onClick={() => onChange(o.value)}
                            aria-pressed={active}
                            title={o.title}
                        >
                            {o.label}
                        </button>
                    );
                })}
            </div>
        </div>
    );
}

function Swatch({ color }) {
    return <span className="swatch" style={{ background: color }} aria-hidden="true" />;
}

function Hints({ items }) {
    return (
        <ul className="hints">
            {items.map(([keys, text]) => (
                <li key={text}>
                    <span className="hints__keys">
                        {keys.map((k) => <kbd key={k}>{k}</kbd>)}
                    </span>
                    <span>{text}</span>
                </li>
            ))}
        </ul>
    );
}

function ProblemNote({ children }) {
    return (
        <p className="inspector__problem">
            <TriangleAlert size={13} strokeWidth={1.75} />
            {children}
        </p>
    );
}

function DeleteButton({ label, onDelete }) {
    return (
        <button type="button" className="btn btn--outline" onClick={onDelete}>
            <Trash2 size={14} strokeWidth={1.75} />
            {label}
        </button>
    );
}

export function LayerCountField({ value, onChange }) {
    return (
        <ChipGroup
            label="Copper layers"
            value={value}
            onChange={onChange}
            options={LAYER_COUNTS.map((n) => ({ value: n, label: `${n} layers`, mono: false }))}
        />
    );
}

const widthOptions = TRACE_WIDTHS.map((w) => ({ value: w, label: w.toFixed(2) }));
const viaSizeOptions = VIA_SIZES.map((s) => ({
    value: s.id,
    label: s.name,
    mono: false,
    title: `${s.diameter} mm pad, ${s.drill} mm drill`,
}));
const sideOptions = [
    { value: 'top', label: 'Top', mono: false },
    { value: 'bottom', label: 'Bottom', mono: false },
];
const sizeOptions = TEXT_SIZES.map((s) => ({ value: s, label: s.toFixed(1) }));

function TextContentInput({ value, onCommit }) {
    const [draft, setDraft] = useState(value);

    const commit = () => {
        const next = draft.trim().slice(0, TEXT_MAX_LENGTH);
        if (!next) {
            setDraft(value);
            return;
        }
        setDraft(next);
        if (next !== value) onCommit(next);
    };

    return (
        <label className="text-field">
            <span className="chip-field__label">Text</span>
            <input
                className="text-field__input mono"
                type="text"
                maxLength={TEXT_MAX_LENGTH}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onBlur={commit}
                onKeyDown={(e) => {
                    if (e.key === 'Enter') e.currentTarget.blur();
                    if (e.key === 'Escape') {
                        setDraft(value);
                        e.currentTarget.blur();
                    }
                }}
            />
        </label>
    );
}

export function ToolSettings({ tool, settings, onChange, activeLayer, layerCount }) {
    const layer = layerById(activeLayer);
    const layerKeys = `1–${copperLayers(layerCount).length}`;

    if (tool === 'traces') {
        return (
            <>
                <dl className="inspector__grid">
                    <dt>Layer</dt>
                    <dd><Swatch color={layer.color} />{layer.name}</dd>
                    <dt>Clearance</dt>
                    <dd className="mono">0.20 mm</dd>
                </dl>
                <ChipGroup
                    label="Width (mm)"
                    options={widthOptions}
                    value={settings.traceWidth}
                    onChange={(traceWidth) => onChange({ traceWidth })}
                />
                <Hints items={[
                    [['Click'], 'Start on a pad, via or trace'],
                    [['Click'], 'Add a corner'],
                    [['Double-click'], 'End here'],
                    [['/'], 'Flip the 45° bend'],
                    [[layerKeys], 'Switch layer (adds a via)'],
                    [['Backspace'], 'Undo last corner'],
                    [['Esc'], 'Cancel'],
                ]} />
            </>
        );
    }

    if (tool === 'vias') {
        const spans = viaSpans(layerCount);
        return (
            <>
                <div className="chip-field">
                    <span className="chip-field__label">Type</span>
                    <div className="span-list" role="group" aria-label="Via type">
                        {spans.map((span) => {
                            const active = spanKey(span) === spanKey(settings.viaSpan);
                            return (
                                <button
                                    key={spanKey(span)}
                                    type="button"
                                    className={`span-list__item${active ? ' span-list__item--active' : ''}`}
                                    onClick={() => onChange({ viaSpan: span })}
                                    aria-pressed={active}
                                >
                                    <span className="span-list__type">{VIA_TYPE_NAMES[viaType(span.from, span.to)]}</span>
                                    <span className="span-list__layers">{spanLabel(span)}</span>
                                </button>
                            );
                        })}
                    </div>
                </div>
                <ChipGroup
                    label="Size"
                    options={viaSizeOptions}
                    value={settings.viaSizeId}
                    onChange={(viaSizeId) => onChange({ viaSizeId })}
                />
                <Hints items={[
                    [['Click'], 'Place a via'],
                    [['Click'], 'On a loose trace end, connects it'],
                    [['Esc'], 'Leave the tool'],
                ]} />
            </>
        );
    }

    return (
        <>
            <TextContentInput
                key={settings.textContent}
                value={settings.textContent}
                onCommit={(textContent) => onChange({ textContent })}
            />
            <ChipGroup
                label="Height (mm)"
                options={sizeOptions}
                value={settings.textSize}
                onChange={(textSize) => onChange({ textSize })}
            />
            <ChipGroup
                label="Side"
                options={sideOptions}
                value={settings.textSide}
                onChange={(textSide) => onChange({ textSide })}
            />
            <Hints items={[
                [['Click'], 'Place the text'],
                [['Wheel'], 'Rotate by 15°'],
                [['Esc'], 'Leave the tool'],
            ]} />
        </>
    );
}

export function TraceInspector({ trace, problem, layerCount, onUpdate, onDelete }) {
    const layer = layerById(trace.layer);
    const layerOptions = copperLayers(layerCount).map((l) => ({ value: l.id, label: l.name, mono: false }));

    return (
        <>
            {problem && <ProblemNote>Too close to another net, off the board, or on a layer this board doesn’t have.</ProblemNote>}
            <dl className="inspector__grid">
                <dt>Layer</dt>
                <dd><Swatch color={layer.color} />{layer.name}</dd>
                <dt>Length</dt>
                <dd className="mono">{formatMm(pathLength(trace.points))}</dd>
                <dt>Segments</dt>
                <dd className="mono">{trace.points.length - 1}</dd>
            </dl>
            <ChipGroup
                label="Width (mm)"
                options={widthOptions}
                value={trace.width}
                onChange={(width) => onUpdate({ width })}
            />
            <ChipGroup
                label="Move to layer"
                options={layerOptions}
                value={trace.layer}
                onChange={(l) => onUpdate({ layer: l })}
            />
            <DeleteButton label="Remove trace" onDelete={onDelete} />
        </>
    );
}

export function ViaInspector({ via, problem, onUpdate, onDelete }) {
    const size = viaSizeOf(via);

    return (
        <>
            {problem && <ProblemNote>Too close to another net, off the board, or on a layer this board doesn’t have.</ProblemNote>}
            <dl className="inspector__grid">
                <dt>Type</dt>
                <dd>{VIA_TYPE_NAMES[viaType(via.from, via.to)]}</dd>
                <dt>Layers</dt>
                <dd>{spanLabel(via)}</dd>
                <dt>Pad / drill</dt>
                <dd className="mono">{via.diameter} / {via.drill}</dd>
                <dt>X</dt>
                <dd className="mono">{formatMm(via.x)}</dd>
                <dt>Y</dt>
                <dd className="mono">{formatMm(via.y)}</dd>
            </dl>
            <ChipGroup
                label="Size"
                options={viaSizeOptions}
                value={size?.id}
                onChange={(id) => {
                    const next = VIA_SIZES.find((s) => s.id === id);
                    onUpdate({ diameter: next.diameter, drill: next.drill });
                }}
            />
            <DeleteButton label="Remove via" onDelete={onDelete} />
        </>
    );
}

export function TextInspector({ text, problem, onUpdate, onDelete }) {
    return (
        <>
            {problem && <ProblemNote>Overlaps a pad or via, or leaves the board.</ProblemNote>}
            <TextContentInput key={text.id + text.content} value={text.content} onCommit={(content) => onUpdate({ content })} />
            <ChipGroup
                label="Height (mm)"
                options={sizeOptions}
                value={text.size}
                onChange={(size) => onUpdate({ size: Math.min(TEXT_MAX_SIZE, Math.max(TEXT_MIN_SIZE, size)) })}
            />
            <ChipGroup
                label="Side"
                options={sideOptions}
                value={text.side}
                onChange={(side) => onUpdate({ side })}
            />
            <dl className="inspector__grid">
                <dt>X</dt>
                <dd className="mono">{formatMm(text.x)}</dd>
                <dt>Y</dt>
                <dd className="mono">{formatMm(text.y)}</dd>
                <dt>Rotation</dt>
                <dd className="mono">{text.rotation}°</dd>
            </dl>
            <DeleteButton label="Remove text" onDelete={onDelete} />
        </>
    );
}
