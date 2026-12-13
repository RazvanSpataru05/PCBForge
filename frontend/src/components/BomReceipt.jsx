import { useMemo, useState } from 'react';
import { X } from 'lucide-react';
import '@fontsource/chakra-petch/latin-700.css';
import { buildBom, formatEuro } from '../editor/bom';
import '../styles/BomReceipt.css';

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
                            <table className="receipt__table">
                                <caption className="receipt__caption">Parts on this board, prices in EUR</caption>
                                <thead>
                                    <tr>
                                        <th scope="col">Item</th>
                                        <th scope="col" className="receipt__num">Qty</th>
                                        <th scope="col" className="receipt__num">Unit</th>
                                        <th scope="col" className="receipt__num">EUR</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {bom.lines.map((line) => (
                                        <tr key={line.componentId}>
                                            <th scope="row" className="receipt__item">
                                                <span className="receipt__name">{line.name}</span>
                                                <span className="receipt__refs">{line.designators}</span>
                                            </th>
                                            <td className="receipt__num">{line.quantity}</td>
                                            <td className="receipt__num">
                                                {line.unitCents === null ? 'n/a' : formatEuro(line.unitCents)}
                                            </td>
                                            <td className="receipt__num receipt__amount">
                                                {line.totalCents === null ? '—' : formatEuro(line.totalCents)}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                                <tfoot>
                                    <tr className="receipt__summary-first">
                                        <th scope="row" colSpan={3}>Parts</th>
                                        <td className="receipt__num">{bom.partCount}</td>
                                    </tr>
                                    <tr>
                                        <th scope="row" colSpan={3}>Lines</th>
                                        <td className="receipt__num">{bom.lines.length}</td>
                                    </tr>
                                    <tr className="receipt__total">
                                        <th scope="row" colSpan={3}>Total EUR</th>
                                        <td className="receipt__num">{formatEuro(bom.totalCents)}</td>
                                    </tr>
                                </tfoot>
                            </table>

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
