import { useMemo, useState } from 'react';
import { ChevronRight, Search, X } from 'lucide-react';
import FootprintGlyph from './FootprintGlyph';

export default function ComponentLibrary({ ref, components, selectedId, onSelect }) {
    const [search, setSearch] = useState('');
    const [openTypes, setOpenTypes] = useState(() => new Set());

    const query = search.trim().toLowerCase();
    const searching = query !== '';

    const groups = useMemo(() => {
        const byType = new Map();
        for (const c of components) {
            if (searching && !`${c.name} ${c.footprint} ${c.type}`.toLowerCase().includes(query)) continue;
            if (!byType.has(c.type)) byType.set(c.type, []);
            byType.get(c.type).push(c);
        }
        return [...byType.entries()].sort(([a], [b]) => a.localeCompare(b));
    }, [components, query, searching]);

    const total = groups.reduce((sum, [, items]) => sum + items.length, 0);

    const toggleType = (type) => {
        setOpenTypes((prev) => {
            const next = new Set(prev);
            if (next.has(type)) next.delete(type);
            else next.add(type);
            return next;
        });
    };

    return (
        <aside ref={ref} className="panel library">
            <header className="panel__header">
                <h2 className="panel__title">Parts</h2>
                <span className="panel__count">{total}</span>
            </header>

            <div className="library__filters">
                <label className="field field--search">
                    <Search size={14} strokeWidth={1.75} />
                    <input
                        type="text"
                        placeholder="Name, package or type"
                        value={search}
                        onChange={e => setSearch(e.target.value)}
                        aria-label="Search parts"
                    />
                    {searching && (
                        <button type="button" className="field__clear" onClick={() => setSearch('')} aria-label="Clear search">
                            <X size={13} strokeWidth={1.75} />
                        </button>
                    )}
                </label>
            </div>

            <div className="library__groups">
                {groups.map(([type, items]) => {
                    const open = searching || openTypes.has(type);
                    const holdsSelection = items.some((c) => c.id === selectedId);

                    return (
                        <section key={type} className={`library__group${open ? ' library__group--open' : ''}`}>
                            <button
                                type="button"
                                className="library__group-head"
                                onClick={() => toggleType(type)}
                                aria-expanded={open}
                                disabled={searching}
                            >
                                <ChevronRight size={14} strokeWidth={1.75} className="library__chevron" />
                                <span className="library__group-name">{type}</span>
                                {holdsSelection && !open && <span className="library__marker" aria-label="Contains the selected part" />}
                                <span className="library__group-count">{items.length}</span>
                            </button>

                            {open && (
                                <ul className="library__list">
                                    {items.map(c => {
                                        const active = c.id === selectedId;
                                        return (
                                            <li key={c.id}>
                                                <button
                                                    type="button"
                                                    className={`library__item${active ? ' library__item--active' : ''}`}
                                                    onClick={() => onSelect(active ? null : c)}
                                                    aria-pressed={active}
                                                >
                                                    <FootprintGlyph name={c.footprint} />
                                                    <span className="library__text">
                                                        <span className="library__name">{c.name}</span>
                                                        <span className="library__package">{c.footprint}</span>
                                                    </span>
                                                </button>
                                            </li>
                                        );
                                    })}
                                </ul>
                            )}
                        </section>
                    );
                })}

                {groups.length === 0 && (
                    <p className="panel__empty">No parts match “{search.trim()}”. Try a package like 0603 or SOIC-8.</p>
                )}
            </div>

            {selectedId && (
                <footer className="panel__footer">
                    <span>Click the board to place it.</span>
                    <span><kbd>Wheel</kbd> rotates, <kbd>Esc</kbd> stops placing.</span>
                </footer>
            )}
        </aside>
    );
}
