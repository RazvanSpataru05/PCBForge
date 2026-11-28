import { Canvas } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';

function BoardCanvas({ board }) {
    const { width, height } = board.board;
    const cx = width / 2;
    const cy = height / 2;

    return (
        <Canvas ortographic camera={{ position: [cx, cy, 100], zoom: 6 }}>
            <color attach="background" args={['#111']} />
            <mesh position={[cx, cy, 0]}>
                <planeGeometry args={[width, height]} />
                <meshBasicMaterial color='#0b6b3a' />
            </mesh>
            <OrbitControls makeDefault enableRotate={false} target={[cx, cy, 0]} />
        </Canvas>
    );
}

export default BoardCanvas;