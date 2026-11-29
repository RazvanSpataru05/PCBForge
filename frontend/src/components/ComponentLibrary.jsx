import { useMemo, useState } from 'react';

export default function ComponentLibrary({ components, selectedId, onSelect }) {
    const [search, setSearch] = useState('');
    const [type, setType] = useState('all');

    const types = useMemo(
        () => [...new Set(components.map(c => c.type))].sort(),
        [components]
    );

    const filtered = useMemo(() => {
        const q = search.trim().toLowerCase();
        return components.filter(c =>
            (type === 'all' || c.type === type) &&
            (q === '' || c.name.toLowerCase().includes(q))
        );
    }, [components, search, type]);

    return (
        <aside style={{ display: 'flex', flexDirection: 'column', minHeight: 0 }}>
            <div>
                <input
                    type="text"
                    placeholder="Search components..."
                    value={search}
                    onChange={e => setSearch(e.target.value)}
                />
                <select value={type} onChange={e => setType(e.target.value)}>
                    <option value="all">All types</option>
                    {types.map(t => (
                        <option key={t} value={t}>{t}</option>
                    ))}
                </select>
            </div>

            <ul style={{ flex: 1, minHeight: 0, overflowY: 'auto', margin: 0, padding: 0, lifestyle: 'none' }}>
                {filtered.map(c => (
                    <li
                        key={c.id}
                        onClick={() => onSelect(c.id === selectedId ? null : c)}
                        style={{
                            cursor: 'pointer',
                            padding: '6px 8px',
                            background: c.id === selectedId ? '#2ee6a8' : 'transparent',
                            color: c.id === selectedId ? '#000' : 'inherit',
                        }}
                    >
                        <div>{c.name}</div>
                        <small>{c.type} · {c.footprint}</small>
                    </li>
                ))}
                {filtered.length === 0 && <li>No componenets found</li>}
            </ul>
        </aside>
    );
}