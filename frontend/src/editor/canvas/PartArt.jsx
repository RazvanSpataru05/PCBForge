import { useMemo } from 'react';
import * as THREE from 'three';
import { paintPart } from '../logic/partArt';
import { useFontReady } from '../../shared/useFontReady';

const DIMMED_OPACITY = 0.35;
const LABEL_FONT_PX = 96;
const LABEL_FONT = `600 ${LABEL_FONT_PX}px "JetBrains Mono Variable", ui-monospace, monospace`;

const noRaycast = () => null;
const artCache = new Map();
const labelCache = new Map();

function toTexture(canvas) {
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
    return texture;
}

function partTextures(component, footprint, fontReady) {
    const key = `${component.id}:${component.footprint}:${fontReady ? 1 : 0}`;
    let entry = artCache.get(key);
    if (!entry) {
        const { art, pads, bounds } = paintPart(component, footprint);
        entry = { art: toTexture(art), pads: toTexture(pads), bounds };
        artCache.set(key, entry);
    }
    return entry;
}

function labelTexture(text, fontReady) {
    const key = `${text}:${fontReady ? 1 : 0}`;
    let texture = labelCache.get(key);
    if (!texture) {
        const canvas = document.createElement('canvas');
        canvas.width = Math.ceil(text.length * LABEL_FONT_PX * 0.62);
        canvas.height = LABEL_FONT_PX;
        const ctx = canvas.getContext('2d');
        ctx.font = fontReady ? LABEL_FONT : `600 ${LABEL_FONT_PX}px monospace`;
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(text, canvas.width / 2, LABEL_FONT_PX * 0.54);
        texture = toTexture(canvas);
        labelCache.set(key, texture);
    }
    return texture;
}

export default function PartArt({ component, footprint, dimmed = false, opacity = 1, tint = '#ffffff' }) {
    const fontReady = useFontReady();
    const { art, pads, bounds } = useMemo(
        () => partTextures(component, footprint, fontReady),
        [component, footprint, fontReady]
    );
    const cx = bounds.minX + bounds.w / 2;
    const cy = bounds.minY + bounds.h / 2;

    return (
        <group position={[cx, -cy, 0]}>
            <mesh raycast={noRaycast}>
                <planeGeometry args={[bounds.w, bounds.h]} />
                <meshBasicMaterial
                    map={art}
                    color={tint}
                    transparent
                    opacity={dimmed ? DIMMED_OPACITY : opacity}
                    depthWrite={false}
                />
            </mesh>
            {dimmed && (
                <mesh position={[0, 0, 0.002]} raycast={noRaycast}>
                    <planeGeometry args={[bounds.w, bounds.h]} />
                    <meshBasicMaterial map={pads} transparent depthWrite={false} />
                </mesh>
            )}
        </group>
    );
}

export function SilkLabel({ text, x, y, height, color = '#f2f2f2', opacity = 1 }) {
    const fontReady = useFontReady();
    const texture = useMemo(() => labelTexture(text, fontReady), [text, fontReady]);
    const width = height * text.length * 0.62;

    return (
        <mesh position={[x, y, 0]} raycast={noRaycast}>
            <planeGeometry args={[width, height]} />
            <meshBasicMaterial map={texture} color={color} transparent opacity={opacity} depthWrite={false} />
        </mesh>
    );
}
