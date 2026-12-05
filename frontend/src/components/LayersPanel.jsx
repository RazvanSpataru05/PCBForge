import { Eye, EyeOff } from 'lucide-react';
import { SILK_LAYERS, copperLayers } from '../editor/layers';

function LayerRow({ layer, shortcut, active, visible, selectable, onSelect, onToggle }) {
    return (
        <li className={`layers__row${active ? ' layers__row--active' : ''}${visible ? '' : ' layers__row--hidden'}`}>
            <button
                type="button"
                className="layers__select"
                onClick={selectable ? onSelect : undefined}
                disabled={!selectable}
                aria-pressed={selectable ? active : undefined}
            >
                <span className="swatch" style={{ background: layer.color }} aria-hidden="true" />
                <span className="layers__name">{layer.name}</span>
                {shortcut && <kbd>{shortcut}</kbd>}
            </button>
            <button
                type="button"
                className="layers__eye"
                onClick={onToggle}
                aria-label={`${visible ? 'Hide' : 'Show'} ${layer.name}`}
                title={`${visible ? 'Hide' : 'Show'} ${layer.name}`}
            >
                {visible ? <Eye size={14} strokeWidth={1.75} /> : <EyeOff size={14} strokeWidth={1.75} />}
            </button>
        </li>
    );
}

export default function LayersPanel({ layerCount, activeLayer, visibleLayers, onSelectLayer, onToggleLayer }) {
    return (
        <section className="layers">
            <header className="layers__head">
                <h2 className="panel__title">Layers</h2>
            </header>
            <ul className="layers__list">
                {copperLayers(layerCount).map((layer, i) => (
                    <LayerRow
                        key={layer.id}
                        layer={layer}
                        shortcut={String(i + 1)}
                        active={layer.id === activeLayer}
                        visible={visibleLayers.has(layer.id)}
                        selectable
                        onSelect={() => onSelectLayer(layer.id)}
                        onToggle={() => onToggleLayer(layer.id)}
                    />
                ))}
                {SILK_LAYERS.map((layer) => (
                    <LayerRow
                        key={layer.id}
                        layer={layer}
                        active={false}
                        visible={visibleLayers.has(layer.id)}
                        selectable={false}
                        onToggle={() => onToggleLayer(layer.id)}
                    />
                ))}
            </ul>
        </section>
    );
}
