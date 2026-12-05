import { useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import GhostLayer from '../components/GhostLayer';
import PlacedLayer from '../components/PlacedLayer';

function BoardCanvas({
    board,
    selectedComponent,
    placedComponents,
    components,
    onPlace,
    onDeselect,
    selectedInstanceId,
    onSelectInstance
}) {
    const { width, height } = board.board;
    const [ghost, setGhost] = useState({ x: 0, y: 0, rotation: 0, visible: false });
    const cx = width / 2;
    const cy = height / 2;

    return (
        <Canvas orthographic camera={{ position: [cx, cy, 100], zoom: 6 }}>
            <color attach="background" args={['#111']} />
            <mesh position={[cx, cy, 0]} onClick={() => onSelectInstance(null)} >
                <planeGeometry args={[width, height]} />
                <meshBasicMaterial color='#0b6b3a' />
            </mesh>
            <OrbitControls makeDefault enableRotate={false}
                target={[cx, cy, 0]}
                minZoom={4}
                maxZoom={15}
            />
            <PlacedLayer
                placedComponents={placedComponents}
                components={components}
                selectedInstanceId={selectedInstanceId}
                onSelectInstance={onSelectInstance}
            />
            <GhostLayer
                selectedComponent={selectedComponent}
                boardWidth={width}
                boardHeight={height}
                ghost={ghost}
                setGhost={setGhost}
                onPlace={onPlace}
                onDeselect={onDeselect}
            />
        </Canvas>
    );
}

export default BoardCanvas;