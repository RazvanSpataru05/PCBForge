import { useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import GhostLayer from '../components/GhostLayer';

function BoardCanvas({ board, selectedComponent }) {
    const { width, height } = board.board;
    const [ghost, setGhost] = useState({ x: 0, y: 0, rotation: 0, visible: false });
    const cx = width / 2;
    const cy = height / 2;

    return (
        <Canvas orthographic camera={{ position: [cx, cy, 100], zoom: 6 }}>
            <color attach="background" args={['#111']} />
            <mesh position={[cx, cy, 0]}>
                <planeGeometry args={[width, height]} />
                <meshBasicMaterial color='#0b6b3a' />
            </mesh>
            <OrbitControls makeDefault enableRotate={false}
                target={[cx, cy, 0]}
                minZoom={4}
                maxZoom={10}
            />
            <GhostLayer
                selectedComponent={selectedComponent}
                boardWidth={100}
                boardHeight={80}
                ghost={ghost}
                setGhost={setGhost}
            />
        </Canvas>
    );
}

export default BoardCanvas;