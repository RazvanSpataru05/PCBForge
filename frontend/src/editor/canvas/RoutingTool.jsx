import { useEffect, useMemo, useRef, useState } from 'react';
import { useThree } from '@react-three/fiber';
import { SILK_LAYERS, VIA_SIZES, copperLayers, layerSpan } from '../logic/layers';
import { ROTATION_STEP, snapToGrid } from '../logic/placementGeometry';
import {
    anchorNode,
    candidatesInside,
    danglingEndAt,
    findClearanceConflicts,
    hitAnchor,
    makeCandidates,
    route45,
    simplifyPath,
    textFits,
    viaItem,
} from '../logic/routingGeometry';
import { TextShape, ViaShape } from './RoutingLayer';
import { layerColor, traceGeometry } from '../logic/routingStyle';

const INVALID_COLOR = '#ff4d4d';
const HOVER_COLOR = '#2ee6a8';
const noRaycast = () => null;

const sameAnchor = (a, b) => !!a && !!b && anchorNode(a) === anchorNode(b);

function PathPreview({ points, width, color }) {
    const geometry = useMemo(
        () => (points.length > 0 ? traceGeometry(points, width) : null),
        [points, width]
    );
    useEffect(() => () => geometry?.dispose(), [geometry]);
    if (!geometry) return null;

    return (
        <mesh geometry={geometry} position={[0, 0, 0.9]} raycast={noRaycast}>
            <meshBasicMaterial color={color} transparent opacity={0.85} depthWrite={false} />
        </mesh>
    );
}

function HoverRing({ point, radius }) {
    return (
        <mesh position={[point.x, point.y, 0.92]} raycast={noRaycast}>
            <ringGeometry args={[radius, radius + 0.12, 32]} />
            <meshBasicMaterial color={HOVER_COLOR} />
        </mesh>
    );
}

const wrapRotation = (r) => (r > 180 ? r - 360 : r <= -180 ? r + 360 : r);

export default function RoutingTool({
    tool,
    board,
    activeLayer,
    onChangeLayer,
    settings,
    padMap,
    traces,
    vias,
    texts,
    items,
    netOf,
    onCommit,
    onExit,
}) {
    const { gl } = useThree();
    const [cursor, setCursor] = useState(null);
    const [rawPoint, setRawPoint] = useState(null);
    const [drawing, setDrawing] = useState(null);
    const [diagonalFirst, setDiagonalFirst] = useState(false);
    const [textRotation, setTextRotation] = useState(0);
    const stateRef = useRef(null);

    const { width, height, layers: layerCount } = board;
    const traceLayer = drawing?.layer ?? activeLayer;

    const hit = useMemo(() => {
        if (tool !== 'traces' || !rawPoint) return null;
        return hitAnchor(rawPoint, traceLayer, padMap, traces, vias);
    }, [tool, rawPoint, traceLayer, padMap, traces, vias]);

    const viaSize = VIA_SIZES.find((s) => s.id === settings.viaSizeId) ?? VIA_SIZES[0];

    const dangling = useMemo(() => {
        if (tool !== 'vias' || !rawPoint) return null;
        return danglingEndAt(rawPoint, traces, layerSpan(settings.viaSpan.from, settings.viaSpan.to));
    }, [tool, rawPoint, traces, settings.viaSpan]);

    const point = tool === 'traces' && hit ? hit.point : tool === 'vias' && dangling ? dangling.point : cursor;

    const preview = useMemo(() => {
        if (tool !== 'traces' || !drawing || !point) return null;
        const last = drawing.points[drawing.points.length - 1];
        const points = simplifyPath([...drawing.points, ...route45(last, point, diagonalFirst)]);
        const candidates = makeCandidates(points, drawing.width, drawing.layer);
        const allowed = new Set([netOf(anchorNode(drawing.start))]);
        if (hit) allowed.add(netOf(anchorNode(hit.anchor)));
        const conflicts = findClearanceConflicts(candidates, items, netOf, allowed);
        const valid = conflicts.size === 0 && candidatesInside(candidates, width, height);
        return { points, valid };
    }, [tool, drawing, point, diagonalFirst, hit, items, netOf, width, height]);

    const ghostVia = useMemo(() => {
        if (tool !== 'vias' || !point) return null;
        const via = {
            id: 'ghost',
            x: point.x,
            y: point.y,
            from: settings.viaSpan.from,
            to: settings.viaSpan.to,
            diameter: viaSize.diameter,
            drill: viaSize.drill,
        };
        const allowed = new Set();
        if (dangling) allowed.add(netOf(`trace:${dangling.traceId}`));
        const candidate = viaItem(via);
        const valid = findClearanceConflicts([candidate], items, netOf, allowed).size === 0
            && candidatesInside([candidate], width, height);
        return { via, valid };
    }, [tool, point, settings.viaSpan, viaSize, dangling, items, netOf, width, height]);

    const ghostText = useMemo(() => {
        if (tool !== 'text' || !point) return null;
        const text = {
            id: 'ghost',
            content: settings.textContent.trim() || 'TEXT',
            x: point.x,
            y: point.y,
            rotation: textRotation,
            size: settings.textSize,
            side: settings.textSide,
        };
        return { text, valid: textFits(text, items, width, height, texts) };
    }, [tool, point, settings.textContent, settings.textSize, settings.textSide, textRotation, items, texts, width, height]);

    const anchorSpans = (anchor, layer) => {
        if (anchor.type === 'pad') return !!padMap.get(`${anchor.part}:${anchor.pad}`)?.layers.includes(layer);
        if (anchor.type === 'via') {
            const via = vias.find((v) => v.id === anchor.id);
            return !!via && layerSpan(via.from, via.to).includes(layer);
        }
        return false;
    };

    const switchLayerWhileDrawing = (target) => {
        if (!drawing || target === drawing.layer || !point || !preview) return;

        if (preview.points.length < 2) {
            if (anchorSpans(drawing.start, target)) {
                setDrawing({ ...drawing, layer: target });
                onChangeLayer(target);
            }
            return;
        }

        if (!preview.valid) return;

        const end = preview.points[preview.points.length - 1];
        const via = {
            id: crypto.randomUUID(),
            x: end.x,
            y: end.y,
            from: drawing.layer,
            to: target,
            diameter: viaSize.diameter,
            drill: viaSize.drill,
        };
        const allowed = new Set([netOf(anchorNode(drawing.start))]);
        const candidate = viaItem(via);
        if (findClearanceConflicts([candidate], items, netOf, allowed).size > 0) return;
        if (!candidatesInside([candidate], width, height)) return;

        onCommit({
            traces: [{
                id: crypto.randomUUID(),
                layer: drawing.layer,
                width: drawing.width,
                points: preview.points,
                start: drawing.start,
                end: { type: 'via', id: via.id },
            }],
            vias: [via],
        });
        setDrawing({
            layer: target,
            width: drawing.width,
            points: [{ x: via.x, y: via.y }],
            start: { type: 'via', id: via.id },
        });
        onChangeLayer(target);
    };

    stateRef.current = {
        tool,
        drawing,
        layerCount,
        switchLayerWhileDrawing,
        onChangeLayer,
        onExit,
    };

    useEffect(() => {
        const onKey = (e) => {
            const tag = e.target.tagName;
            if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
            const s = stateRef.current;
            let handled = true;

            if (e.key === 'Escape') {
                if (s.drawing) setDrawing(null);
                else s.onExit();
            } else if (e.key === 'Backspace' && s.drawing) {
                setDrawing((d) => (d && d.points.length > 1 ? { ...d, points: d.points.slice(0, -1) } : null));
            } else if (e.key === '/' && s.tool === 'traces') {
                setDiagonalFirst((v) => !v);
            } else if (/^[1-4]$/.test(e.key)) {
                const target = copperLayers(s.layerCount)[Number(e.key) - 1];
                if (!target) return;
                if (s.drawing) s.switchLayerWhileDrawing(target.id);
                else s.onChangeLayer(target.id);
            } else {
                handled = false;
            }

            if (handled) {
                e.preventDefault();
                e.stopPropagation();
            }
        };

        window.addEventListener('keydown', onKey, { capture: true });
        return () => window.removeEventListener('keydown', onKey, { capture: true });
    }, []);

    useEffect(() => {
        if (tool !== 'text') return;
        const el = gl.domElement;
        const onWheel = (e) => {
            e.preventDefault();
            e.stopImmediatePropagation();
            const dir = e.deltaY < 0 ? 1 : -1;
            setTextRotation((r) => wrapRotation(r + dir * ROTATION_STEP));
        };
        el.addEventListener('wheel', onWheel, { passive: false, capture: true });
        return () => el.removeEventListener('wheel', onWheel, { capture: true });
    }, [tool, gl]);

    const finishTrace = (points, end) => {
        if (points.length >= 2) {
            onCommit({
                traces: [{
                    id: crypto.randomUUID(),
                    layer: drawing.layer,
                    width: drawing.width,
                    points,
                    start: drawing.start,
                    end,
                }],
            });
        }
        setDrawing(null);
    };

    const handleClick = (e) => {
        e.stopPropagation();
        if (e.button !== 0 || !point) return;

        if (tool === 'traces') {
            if (!drawing) {
                if (!hit) return;
                setDrawing({ layer: activeLayer, width: settings.traceWidth, points: [hit.point], start: hit.anchor });
                return;
            }
            if (!preview?.valid) return;
            if (hit && !sameAnchor(hit.anchor, drawing.start)) {
                finishTrace(preview.points, hit.anchor);
                return;
            }
            setDrawing({ ...drawing, points: preview.points });
            return;
        }

        if (tool === 'vias' && ghostVia?.valid) {
            const via = { ...ghostVia.via, id: crypto.randomUUID() };
            onCommit({
                vias: [via],
                attach: dangling ? { traceId: dangling.traceId, end: dangling.end, viaId: via.id } : null,
            });
            return;
        }

        if (tool === 'text' && ghostText?.valid) {
            onCommit({ texts: [{ ...ghostText.text, id: crypto.randomUUID() }] });
        }
    };

    const handleDoubleClick = (e) => {
        e.stopPropagation();
        if (tool !== 'traces' || !drawing) return;
        finishTrace(simplifyPath(drawing.points), null);
    };

    const cx = width / 2;
    const cy = height / 2;
    const silk = SILK_LAYERS.find((l) => l.side === settings.textSide);

    return (
        <>
            <mesh
                position={[cx, cy, 2.5]}
                onPointerMove={(e) => {
                    setRawPoint({ x: e.point.x, y: e.point.y });
                    setCursor({ x: snapToGrid(e.point.x), y: snapToGrid(e.point.y) });
                }}
                onPointerLeave={() => {
                    setRawPoint(null);
                    setCursor(null);
                }}
                onClick={handleClick}
                onDoubleClick={handleDoubleClick}
            >
                <planeGeometry args={[width * 3, height * 3]} />
                <meshBasicMaterial transparent opacity={0} depthWrite={false} />
            </mesh>

            {tool === 'traces' && preview && (
                <PathPreview
                    points={preview.points}
                    width={drawing.width}
                    color={preview.valid ? layerColor(drawing.layer, true) : INVALID_COLOR}
                />
            )}

            {tool === 'traces' && hit && (
                <HoverRing point={hit.point} radius={drawing ? drawing.width / 2 + 0.1 : settings.traceWidth / 2 + 0.1} />
            )}

            {tool === 'traces' && !drawing && !hit && cursor && (
                <mesh position={[cursor.x, cursor.y, 0.92]} raycast={noRaycast}>
                    <circleGeometry args={[settings.traceWidth / 2, 20]} />
                    <meshBasicMaterial color={layerColor(activeLayer, true)} transparent opacity={0.5} />
                </mesh>
            )}

            {ghostVia && (
                <ViaShape
                    via={ghostVia.via}
                    ringColor={ghostVia.valid ? '#ffffff' : INVALID_COLOR}
                    opacity={0.75}
                    z={0.9}
                />
            )}

            {ghostText && (
                <TextShape
                    text={ghostText.text}
                    color={ghostText.valid ? silk.color : INVALID_COLOR}
                    opacity={0.75}
                    z={0.9}
                />
            )}
        </>
    );
}

