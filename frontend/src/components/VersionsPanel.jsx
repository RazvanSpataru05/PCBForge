export default function VersionsPanel({
    versions,
    currentVersionId,
    canEdit,
    busy,
    onSelect,
    onDelete,
}) {
    const canDelete = canEdit && versions.length > 1 && !busy;

    return (
        <section className="versions-panel">
            <h3 className="versions-panel__title">Versions</h3>

            {!canEdit && (
                <p className="versions-panel__locked">
                    Sold template: versions are read-only. You can still add new ones.
                </p>
            )}

            <ul className="versions-panel__list">
                {[...versions].reverse().map((v) => {
                    const isCurrent = v.id === currentVersionId;

                    return (
                        <li
                            key={v.id}
                            className={`versions-panel__item${isCurrent ? ' versions-panel__item--current' : ''}`}
                        >
                            <button
                                type="button"
                                className="versions-panel__select"
                                onClick={() => onSelect(v.id)}
                                disabled={isCurrent || busy}
                            >
                                <span className="versions-panel__name">{v.name}</span>
                                <span className="versions-panel__meta">
                                    #{v.versionNumber} · {v.createdAt.slice(0, 10)}
                                </span>
                            </button>

                            {canDelete && (
                                <button
                                    type="button"
                                    className="versions-panel__delete"
                                    onClick={() => onDelete(v)}
                                    title={`Delete ${v.name}`}
                                    aria-label={`Delete ${v.name}`}
                                >
                                    ×
                                </button>
                            )}
                        </li>
                    );
                })}
            </ul>
        </section>
    );
}
