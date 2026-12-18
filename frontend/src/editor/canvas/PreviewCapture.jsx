import { useEffect } from 'react';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';

const PREVIEW_PX_PER_MM = 10;
const PREVIEW_MAX_PX = 1200;
const PREVIEW_MARGIN_MM = 2;

function flipRows(pixels, width, height) {
    const out = new Uint8ClampedArray(pixels.length);
    const row = width * 4;
    for (let y = 0; y < height; y++) {
        out.set(pixels.subarray((height - 1 - y) * row, (height - y) * row), y * row);
    }
    return out;
}

function renderBoardPreview(gl, scene, width, height) {
    const spanX = width + PREVIEW_MARGIN_MM * 2;
    const spanY = height + PREVIEW_MARGIN_MM * 2;
    const scale = Math.min(PREVIEW_PX_PER_MM, PREVIEW_MAX_PX / Math.max(spanX, spanY));
    const pxW = Math.round(spanX * scale);
    const pxH = Math.round(spanY * scale);

    const camera = new THREE.OrthographicCamera(-spanX / 2, spanX / 2, spanY / 2, -spanY / 2, 0.1, 1000);
    camera.position.set(width / 2, height / 2, 100);
    camera.updateProjectionMatrix();

    const target = new THREE.WebGLRenderTarget(pxW, pxH, { colorSpace: THREE.SRGBColorSpace });
    const pixels = new Uint8Array(pxW * pxH * 4);
    const previous = gl.getRenderTarget();

    try {
        gl.setRenderTarget(target);
        gl.render(scene, camera);
        gl.readRenderTargetPixels(target, 0, 0, pxW, pxH, pixels);
    } finally {
        gl.setRenderTarget(previous);
        target.dispose();
    }

    const canvas = document.createElement('canvas');
    canvas.width = pxW;
    canvas.height = pxH;
    canvas.getContext('2d').putImageData(new ImageData(flipRows(pixels, pxW, pxH), pxW, pxH), 0, 0);

    // transforms the preview into a png
    return new Promise((resolve, reject) => {
        canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Could not capture the board.'))), 'image/png');
    });
}

export default function PreviewCapture({ captureRef, width, height }) {
    const { gl, scene } = useThree();

    useEffect(() => {
        if (!captureRef) return undefined;
        captureRef.current = () => renderBoardPreview(gl, scene, width, height);
        return () => {
            captureRef.current = null;
        };
    }, [captureRef, gl, scene, width, height]);

    return null;
}
