import { useMemo, useState } from 'react';
import { X } from 'lucide-react';
import '@fontsource/chakra-petch/latin-700.css';
import { buildBom, formatEuro } from '../editor/bom';
import './BomReceipt.css';

const dateFormat = new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
});

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

function BomReceipt({ title, board, layerCount, placedComponents, componentsById, dirty, onClose }) {
    const bom = useMemo(
        () => buildBom(placedComponents, componentsById),
        [placedComponents, componentsById]
    );
    const [printedAt] = useState(() => dateFormat.format(new Date()));

    const handleKeyDown = (e) => {
        if (e.key === 'Escape') {
            e.stopPropagation();
            onClose();
        }
    };

    return (
        <aside className="bom" aria-labelledby="bom-title" onKeyDown={handleKeyDown}>
            <div className="bom__head">
                <h2 id="bom-title" className="bom__title">Bill of materials</h2>
                <button type="button" className="bom__close" onClick={onClose} aria-label="Close bill of materials">
                    <X size={16} strokeWidth={1.75} />
                </button>
            </div>

            <div className="bom__scroll">
                <article className="receipt mono">
                    <header className="receipt__header">
                        <p className="receipt__brand">PCB FORGE</p>
                        <p>{title}</p>
                        <p>{board.width} × {board.height} mm, {layerCount} layers</p>
                        <p>{printedAt}</p>
                        {dirty && <p className="receipt__note">Includes unsaved changes</p>}
                    </header>

                    <div className="receipt__rule" aria-hidden="true" />

                    {bom.lines.length === 0 ? (
                        <p className="receipt__empty">
                            No parts on the board yet. Place a part and it shows up here with its price.
                        </p>
                    ) : (
                        <>
                            <div className="receipt__columns" aria-hidden="true">
                                <span>Item</span>
                                <span>EUR</span>
                            </div>
                            <ol className="receipt__lines">
                                {bom.lines.map((line) => (
                                    <li key={line.componentId} className="receipt__line">
                                        <span className="receipt__name">{line.name}</span>
                                        <span className="receipt__refs">{line.designators}</span>
                                        <span className="receipt__math">
                                            {line.quantity} ×{' '}
                                            {line.unitCents === null ? 'n/a' : formatEuro(line.unitCents)}
                                        </span>
                                        <span className="receipt__amount">
                                            {line.totalCents === null ? '—' : formatEuro(line.totalCents)}
                                        </span>
                                    </li>
                                ))}
                            </ol>

                            <div className="receipt__rule" aria-hidden="true" />

                            <dl className="receipt__summary">
                                <div>
                                    <dt>Parts</dt>
                                    <dd>{bom.partCount}</dd>
                                </div>
                                <div>
                                    <dt>Lines</dt>
                                    <dd>{bom.lines.length}</dd>
                                </div>
                                <div className="receipt__total">
                                    <dt>Total</dt>
                                    <dd>{formatEuro(bom.totalCents)} EUR</dd>
                                </div>
                            </dl>

                            {bom.unpricedCount > 0 && (
                                <p className="receipt__note">
                                    {plural(bom.unpricedCount, 'item')} without a price, left out of the total.
                                </p>
                            )}
                        </>
                    )}

                    <div className="receipt__rule" aria-hidden="true" />
                    <p className="receipt__footer">Unit prices per piece, VAT included.</p>
                </article>
            </div>
        </aside>
    );
}

export default BomReceipt;
