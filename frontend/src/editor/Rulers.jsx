import { useEffect, useImperativeHandle, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { DIMENSION_OFFSET } from './BoardScene';

export const RULER_SIZE = 22;

const STEPS = [0.5, 1, 2, 5, 10, 20, 50, 100, 200, 500];
const MIN_LABEL_GAP_PX = 56;
const BG = '#262626';
const BAND = '#3a3a3a';
const TICK = 'rgba(242, 242, 242, 0.38)';
const LABEL = 'rgba(242, 242, 242, 0.72)';
const CURSOR = '#2ee6a8';
const FONT = '10px "JetBrains Mono Variable", ui-monospace, monospace';

function pickStep(zoom) {
    return STEPS.find((s) => s * zoom >= MIN_LABEL_GAP_PX) ?? STEPS[STEPS.length - 1];
}

function minorStep(step, zoom) {
    const fifth = step / 5;
    return fifth * zoom >= 6 ? fifth : step / 2;
}

function formatLabel(value, step) {
    return step < 1 ? value.toFixed(1) : String(Math.round(value));
}

function prepare(canvas) {
    const dpr = window.devicePixelRatio || 1;
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
    }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = BG;
    ctx.fillRect(0, 0, w, h);
    return { ctx, w, h };
}

function drawHorizontal(canvas, view, board, cursor) {
    const { ctx, w, h } = prepare(canvas);
    const toScreen = (x) => (x - view.x) * view.zoom + view.width / 2;
    const left = view.x - view.width / 2 / view.zoom;
    const right = view.x + view.width / 2 / view.zoom;

    const b0 = toScreen(0);
    const b1 = toScreen(board.width);
    ctx.fillStyle = BAND;
    ctx.fillRect(b0, 0, b1 - b0, h);

    const step = pickStep(view.zoom);
    const minor = minorStep(step, view.zoom);

    ctx.strokeStyle = TICK;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = Math.ceil(left / minor) * minor; x <= right; x += minor) {
        const sx = Math.round(toScreen(x)) + 0.5;
        const isMajor = Math.abs(x / step - Math.round(x / step)) < 1e-6;
        ctx.moveTo(sx, h);
        ctx.lineTo(sx, isMajor ? h - 10 : h - 4);
    }
    ctx.stroke();

    ctx.fillStyle = LABEL;
    ctx.font = FONT;
    ctx.textBaseline = 'top';
    for (let x = Math.ceil(left / step) * step; x <= right; x += step) {
        ctx.fillText(formatLabel(x, step), Math.round(toScreen(x)) + 3, 3);
    }

    if (cursor) {
        const sx = Math.round(toScreen(cursor.x)) + 0.5;
        ctx.strokeStyle = CURSOR;
        ctx.beginPath();
        ctx.moveTo(sx, 0);
        ctx.lineTo(sx, h);
        ctx.stroke();
    }
    ctx.strokeStyle = BAND;
    ctx.beginPath();
    ctx.moveTo(0, h - 0.5);
    ctx.lineTo(w, h - 0.5);
    ctx.stroke();
}

function drawVertical(canvas, view, board, cursor) {
    const { ctx, w, h } = prepare(canvas);
    const toScreen = (y) => view.height / 2 - (y - view.y) * view.zoom;
    const bottom = view.y - view.height / 2 / view.zoom;
    const top = view.y + view.height / 2 / view.zoom;

    const b0 = toScreen(0);
    const b1 = toScreen(board.height);
    ctx.fillStyle = BAND;
    ctx.fillRect(0, b1, w, b0 - b1);

    const step = pickStep(view.zoom);
    const minor = minorStep(step, view.zoom);

    ctx.strokeStyle = TICK;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let y = Math.ceil(bottom / minor) * minor; y <= top; y += minor) {
        const sy = Math.round(toScreen(y)) + 0.5;
        const isMajor = Math.abs(y / step - Math.round(y / step)) < 1e-6;
        ctx.moveTo(w, sy);
        ctx.lineTo(isMajor ? w - 10 : w - 4, sy);
    }
    ctx.stroke();

    ctx.fillStyle = LABEL;
    ctx.font = FONT;
    ctx.textBaseline = 'top';
    for (let y = Math.ceil(bottom / step) * step; y <= top; y += step) {
        ctx.save();
        ctx.translate(3, Math.round(toScreen(y)) - 3);
        ctx.rotate(-Math.PI / 2);
        ctx.fillText(formatLabel(y, step), 0, 0);
        ctx.restore();
    }

    if (cursor) {
        const sy = Math.round(toScreen(cursor.y)) + 0.5;
        ctx.strokeStyle = CURSOR;
        ctx.beginPath();
        ctx.moveTo(0, sy);
        ctx.lineTo(w, sy);
        ctx.stroke();
    }
    ctx.strokeStyle = BAND;
    ctx.beginPath();
    ctx.moveTo(w - 0.5, 0);
    ctx.lineTo(w - 0.5, h);
    ctx.stroke();
}

const formatDimension = (value) => `${Number(value).toFixed(2)} mm`;

function placeLabels(view, board, widthLabel, heightLabel) {
    if (!widthLabel || !heightLabel) return;
    const toX = (x) => (x - view.x) * view.zoom + view.width / 2;
    const toY = (y) => view.height / 2 - (y - view.y) * view.zoom;
    widthLabel.style.transform =
        `translate(${toX(board.width / 2)}px, ${toY(-DIMENSION_OFFSET)}px) translate(-50%, -50%)`;
    heightLabel.style.transform =
        `translate(${toX(-DIMENSION_OFFSET)}px, ${toY(board.height / 2)}px) translate(-50%, -50%) rotate(-90deg)`;
}

export function Rulers({ ref, board }) {
    const topRef = useRef(null);
    const widthLabelRef = useRef(null);
    const heightLabelRef = useRef(null);
    const leftRef = useRef(null);
    const boardRef = useRef(board);
    const lastRef = useRef({ view: null, cursor: null });

    boardRef.current = board;

    const draw = (view, cursor) => {
        lastRef.current = { view, cursor };
        if (!view || !topRef.current || !leftRef.current) return;
        drawHorizontal(topRef.current, view, boardRef.current, cursor);
        drawVertical(leftRef.current, view, boardRef.current, cursor);
        placeLabels(view, boardRef.current, widthLabelRef.current, heightLabelRef.current);
    };

    useImperativeHandle(ref, () => ({ update: draw }));

    useEffect(() => {
        const { view, cursor } = lastRef.current;
        draw(view, cursor);
    });

    return (
        <>
            <div className="board-view__corner" aria-hidden="true">mm</div>
            <canvas ref={topRef} className="board-view__ruler board-view__ruler--top" aria-hidden="true" />
            <canvas ref={leftRef} className="board-view__ruler board-view__ruler--left" aria-hidden="true" />
            <div className="board-view__labels" aria-hidden="true">
                <span ref={widthLabelRef} className="dimension">{formatDimension(board.width)}</span>
                <span ref={heightLabelRef} className="dimension dimension--vertical">{formatDimension(board.height)}</span>
            </div>
        </>
    );
}

export function ViewReporter({ rulersRef }) {
    const { gl } = useThree();
    const last = useRef({ key: '', view: null, cursor: null, pointer: null });

    useEffect(() => {
        const el = gl.domElement;
        const onMove = (e) => {
            last.current.pointer = { x: e.offsetX, y: e.offsetY };
            last.current.key = '';
        };
        const onLeave = () => {
            last.current.pointer = null;
            last.current.key = '';
        };
        el.addEventListener('pointermove', onMove);
        el.addEventListener('pointerleave', onLeave);
        return () => {
            el.removeEventListener('pointermove', onMove);
            el.removeEventListener('pointerleave', onLeave);
        };
    }, [gl]);

    useFrame(({ camera, size }) => {
        const view = {
            x: camera.position.x,
            y: camera.position.y,
            zoom: camera.zoom,
            width: size.width,
            height: size.height,
        };
        const p = last.current.pointer;
        const key = `${view.x}|${view.y}|${view.zoom}|${view.width}|${view.height}|${p ? `${p.x},${p.y}` : '-'}`;
        if (key === last.current.key) return;
        last.current.key = key;

        const cursor = p
            ? {
                x: view.x + (p.x - view.width / 2) / view.zoom,
                y: view.y - (p.y - view.height / 2) / view.zoom,
            }
            : null;
        rulersRef.current?.update(view, cursor);
    });

    return null;
}
