import { memo } from 'react';
import { getFootprint } from '../services/footprints';

function boundsOf(footprint) {
    let minX = -footprint.body.w / 2;
    let maxX = footprint.body.w / 2;
    let minY = -footprint.body.h / 2;
    let maxY = footprint.body.h / 2;

    for (const pad of footprint.pads) {
        minX = Math.min(minX, pad.x - pad.w / 2);
        maxX = Math.max(maxX, pad.x + pad.w / 2);
        minY = Math.min(minY, pad.y - pad.h / 2);
        maxY = Math.max(maxY, pad.y + pad.h / 2);
    }

    return { minX, minY, w: maxX - minX, h: maxY - minY };
}

function FootprintGlyph({ name }) {
    const footprint = getFootprint(name);
    if (!footprint) return <span className="glyph" aria-hidden="true" />;

    const b = boundsOf(footprint);
    const pad = Math.max(b.w, b.h) * 0.08;
    const stroke = Math.max(b.w, b.h) / 40;
    const viewBox = `${b.minX - pad} ${b.minY - pad} ${b.w + pad * 2} ${b.h + pad * 2}`;
    const { body } = footprint;

    return (
        <svg className="glyph" viewBox={viewBox} preserveAspectRatio="xMidYMid meet" aria-hidden="true">
            {body.round ? (
                <ellipse
                    className="glyph__body"
                    cx={0}
                    cy={0}
                    rx={body.w / 2}
                    ry={body.h / 2}
                    strokeWidth={stroke}
                />
            ) : (
                <rect
                    className="glyph__body"
                    x={-body.w / 2}
                    y={-body.h / 2}
                    width={body.w}
                    height={body.h}
                    strokeWidth={stroke}
                />
            )}
            {footprint.pads.map((p, i) =>
                p.shape === 'circle' ? (
                    <circle key={i} className="glyph__pad" cx={p.x} cy={p.y} r={p.w / 2} />
                ) : (
                    <rect
                        key={i}
                        className="glyph__pad"
                        x={p.x - p.w / 2}
                        y={p.y - p.h / 2}
                        width={p.w}
                        height={p.h}
                    />
                )
            )}
        </svg>
    );
}

export default memo(FootprintGlyph);
