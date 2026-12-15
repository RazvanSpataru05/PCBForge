import { useState } from 'react';
import { ChevronRight, Lock, Trash2 } from 'lucide-react';

export default function VersionsPanel({
    versions,
    currentVersionId,
    canEdit,
    busy,
    onSelect,
    onDelete,
}) {
    const [open, setOpen] = useState(false);
    const canDelete = canEdit && versions.length > 1 && !busy;
    const current = versions.find((v) => v.id === currentVersionId);
    const empty = versions.length === 0;

    return (
        <section className={`versions${open ? ' versions--open' : ''}`}>
            <button
                type="button"
                className="versions__head"
                onClick={() => setOpen(!open)}
                aria-expanded={open}
                disabled={empty}
            >
                <ChevronRight size={14} strokeWidth={1.75} className="versions__chevron" />
                <h2 className="panel__title">Versions</h2>
                {current && <span className="versions__current mono">{current.name}</span>}
                {!empty && <span className="panel__count">{versions.length}</span>}
            </button>

            {empty && <p className="versions__hint">Your first save becomes VERSION_1.</p>}

            {open && !empty && (
                <div className="versions__body">
                    {!canEdit && (
                        <p className="versions__locked">
                            <Lock size={13} strokeWidth={1.75} />
                            This template has buyers, so saved versions can’t change. Save as a new version instead.
                        </p>
                    )}

                    <ul className="versions__list">
                        {[...versions].reverse().map((v) => {
                            const isCurrent = v.id === currentVersionId;

                            return (
                                <li
                                    key={v.id}
                                    className={`versions__item${isCurrent ? ' versions__item--current' : ''}`}
                                >
                                    <button
                                        type="button"
                                        className="versions__select"
                                        onClick={() => onSelect(v.id)}
                                        disabled={isCurrent || busy}
                                        aria-current={isCurrent}
                                    >
                                        <span className="versions__name mono">{v.name}</span>
                                        <time className="versions__date" dateTime={v.createdAt}>
                                            {new Date(v.createdAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}
                                        </time>
                                    </button>

                                    {canDelete && (
                                        <button
                                            type="button"
                                            className="versions__delete"
                                            onClick={() => onDelete(v)}
                                            title={`Delete ${v.name}`}
                                            aria-label={`Delete ${v.name}`}
                                        >
                                            <Trash2 size={13} strokeWidth={1.75} />
                                        </button>
                                    )}
                                </li>
                            );
                        })}
                    </ul>
                </div>
            )}
        </section>
    );
}
