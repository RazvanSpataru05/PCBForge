import { DEFAULT_LAYER_COUNT } from './layers';

export const BOARD_MIN_MM = 10;
export const BOARD_MAX_MM = 500;
export const BOARD_STEP_MM = 0.5;

export const BOARD_PRESETS = [
    { label: '50×50', width: 50, height: 50 },
    { label: '100×80', width: 100, height: 80 },
    { label: '100×100', width: 100, height: 100 },
    { label: '160×100', width: 160, height: 100 },
];

export function clampBoardSize(value) {
    const snapped = Math.round(value / BOARD_STEP_MM) * BOARD_STEP_MM;
    return Math.min(BOARD_MAX_MM, Math.max(BOARD_MIN_MM, snapped));
}

export function createEmptyBoard() {
    return { width: 100, height: 80, layers: DEFAULT_LAYER_COUNT };
}
