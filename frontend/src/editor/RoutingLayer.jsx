import { useEffect, useMemo, useState } from 'react';
import * as THREE from 'three';
import {
    LAYERS,
    SILK_LAYERS,
    VIA_TYPE_COLORS,
    layerSpan,
    textBoxSize,
    viaType,
} from './layers';
import { textOutline } from './routingGeometry';
import { layerColor, layerZ, traceGeometry } from './routingStyle';

const CONFLICT_COLOR = '#ff4d4d';
const SELECT_COLOR = '#2ee6a8';
const DRILL_COLOR = '#0b0b0b';
const TEXT_FONT_PX = 128;
const TEXT_FONT = `${TEXT_FONT_PX}px "JetBrains Mono Variable", ui-monospace, monospace`;

const noRaycast = () => null;

function TraceMesh({ trace, color, z, interactive, onSelect }) {
    const geometry = useMemo(() => traceGeometry(trace.points, trace.width), [trace.points, trace.width]);
    useEffect(() => () => geometry.dispose(), [geometry]);

    return (
        <mesh
            geometry={geometry}
            position={[0, 0, z]}
            onClick={(e) => {
                if (!interactive) return;
                e.stopPropagation();
                onSelect('trace', trace.id);
            }}
            onPointerOver={(e) => {
                if (interactive) e.nativeEvent.target.style.cursor = 'pointer';
            }}
            onPointerOut={(e) => {
                if (interactive) e.nativeEvent.target.style.cursor = '';
            }}
        >
            <meshBasicMaterial color={color} />
        </mesh>
    );
}

export function ViaShape({ via, ringColor, opacity = 1, z }) {
    return (
        <group position={[via.x, via.y, z]}>
            <mesh raycast={noRaycast}>
                <circleGeometry args={[via.diameter / 2, 32]} />
                <meshBasicMaterial color={ringColor} transparent={opacity < 1} opacity={opacity} />
            </mesh>
            <mesh position={[0, 0, 0.001]} raycast={noRaycast}>
                <circleGeometry args={[via.drill / 2, 24]} />
                <meshBasicMaterial color={DRILL_COLOR} transparent={opacity < 1} opacity={opacity} />
            </mesh>
        </group>
    );
}

function useFontReady() {
    const [ready, setReady] = useState(() => document.fonts?.check?.(TEXT_FONT) ?? true);
    useEffect(() => {
        if (ready || !document.fonts) return;
        let cancelled = false;
        document.fonts.load(TEXT_FONT).then(() => {
            if (!cancelled) setReady(true);
        });
        return () => {
            cancelled = true;
        };
    }, [ready]);
    return ready;
}

function textTexture(content, fontReady) {
    const chars = Math.max(1, content.length);
    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil(chars * TEXT_FONT_PX * 0.6);
    canvas.height = TEXT_FONT_PX;
    const ctx = canvas.getContext('2d');
    ctx.font = fontReady ? TEXT_FONT : `${TEXT_FONT_PX}px monospace`;
    ctx.fillStyle = '#ffffff';
    ctx.textBaseline = 'middle';
    ctx.fillText(content, 0, TEXT_FONT_PX * 0.54, canvas.width);

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    return texture;
}

export function TextShape({ text, color, opacity = 1, z, onPointerDown, onClick, interactive }) {
    const fontReady = useFontReady();
    const texture = useMemo(() => textTexture(text.content, fontReady), [text.content, fontReady]);
    useEffect(() => () => texture.dispose(), [texture]);
    const { w, h } = textBoxSize(text);
    const mirrored = text.side === 'bottom';

    return (
        <group position={[text.x, text.y, z]} rotation={[0, 0, -THREE.MathUtils.degToRad(text.rotation)]}>
            <mesh scale={[mirrored ? -1 : 1, 1, 1]} raycast={noRaycast}>
                <planeGeometry args={[w, h]} />
                <meshBasicMaterial map={texture} color={color} transparent opacity={opacity} depthWrite={false} />
            </mesh>
            {interactive && (
                <mesh
                    position={[0, 0, 0.002]}
                    onPointerDown={onPointerDown}
                    onClick={onClick}
                    onPointerOver={(e) => { e.nativeEvent.target.style.cursor = 'grab'; }}
                    onPointerOut={(e) => { e.nativeEvent.target.style.cursor = ''; }}
                >
                    <planeGeometry args={[w, h]} />
                    <meshBasicMaterial transparent opacity={0} depthWrite={false} />
                </mesh>
            )}
        </group>
    );
}

function Outline({ points, color, z }) {
    const geometry = useMemo(
        () => new THREE.BufferGeometry().setFromPoints(points.map((p) => new THREE.Vector3(p.x, p.y, 0))),
        [points]
    );
    useEffect(() => () => geometry.dispose(), [geometry]);
    return (
        <lineLoop geometry={geometry} position={[0, 0, z]} raycast={noRaycast}>
            <lineBasicMaterial color={color} />
        </lineLoop>
    );
}

export default function RoutingLayer({
    traces,
    vias,
    texts,
    activeLayer,
    visibleLayers,
    problems,
    selected,
    interactive,
    onSelect,
    onDragStart,
}) {
    const isSelected = (kind, id) => selected?.kind === kind && selected.id === id;
    const startDrag = (kind, entity) => (e) => {
        if (!interactive || e.button !== 0) return;
        e.stopPropagation();
        onDragStart(kind, entity, e.point);
    };
    const select = (kind, id) => (e) => {
        e.stopPropagation();
        onSelect(kind, id);
    };

    return (
        <>
            {LAYERS.filter((l) => visibleLayers.has(l.id)).map((layer) => {
                const active = layer.id === activeLayer;
                const z = layerZ(layer.id, activeLayer);
                return traces
                    .filter((t) => t.layer === layer.id)
                    .map((trace) => {
                        const key = `trace:${trace.id}`;
                        let color = layerColor(layer.id, active);
                        if (problems.has(key)) color = new THREE.Color(CONFLICT_COLOR);
                        else if (isSelected('trace', trace.id)) color = layerColor(layer.id, true).lerp(new THREE.Color('#ffffff'), 0.35);
                        return (
                            <TraceMesh
                                key={trace.id}
                                trace={trace}
                                color={color}
                                z={z}
                                interactive={interactive}
                                onSelect={onSelect}
                            />
                        );
                    });
            })}

            {vias
                .filter((v) => layerSpan(v.from, v.to).some((l) => visibleLayers.has(l)))
                .map((via) => {
                    const key = `via:${via.id}`;
                    const problem = problems.has(key);
                    const chosen = isSelected('via', via.id);
                    return (
                        <group key={via.id}>
                            <ViaShape
                                via={via}
                                ringColor={problem ? CONFLICT_COLOR : VIA_TYPE_COLORS[viaType(via.from, via.to)]}
                                z={0.68}
                            />
                            {chosen && (
                                <mesh position={[via.x, via.y, 0.679]} raycast={noRaycast}>
                                    <ringGeometry args={[via.diameter / 2 + 0.05, via.diameter / 2 + 0.15, 32]} />
                                    <meshBasicMaterial color={SELECT_COLOR} />
                                </mesh>
                            )}
                            {interactive && (
                                <mesh
                                    position={[via.x, via.y, 0.685]}
                                    onPointerDown={startDrag('via', via)}
                                    onClick={select('via', via.id)}
                                    onPointerOver={(e) => { e.nativeEvent.target.style.cursor = 'grab'; }}
                                    onPointerOut={(e) => { e.nativeEvent.target.style.cursor = ''; }}
                                >
                                    <circleGeometry args={[Math.max(via.diameter / 2, 0.4), 24]} />
                                    <meshBasicMaterial transparent opacity={0} depthWrite={false} />
                                </mesh>
                            )}
                        </group>
                    );
                })}

            {SILK_LAYERS.filter((l) => visibleLayers.has(l.id)).map((silk) =>
                texts
                    .filter((t) => t.side === silk.side)
                    .map((text) => {
                        const key = `text:${text.id}`;
                        const problem = problems.has(key);
                        const chosen = isSelected('text', text.id);
                        const dim = silk.side === 'bottom' && activeLayer !== 'bottom';
                        return (
                            <group key={text.id}>
                                <TextShape
                                    text={text}
                                    color={problem ? CONFLICT_COLOR : silk.color}
                                    opacity={dim ? 0.55 : 1}
                                    z={silk.side === 'top' ? 0.7 : 0.69}
                                    interactive={interactive}
                                    onPointerDown={startDrag('text', text)}
                                    onClick={select('text', text.id)}
                                />
                                {(chosen || problem) && (
                                    <Outline
                                        points={textOutline(text)}
                                        color={problem ? CONFLICT_COLOR : SELECT_COLOR}
                                        z={0.705}
                                    />
                                )}
                            </group>
                        );
                    })
            )}
        </>
    );
}
