import { useEffect, useState } from 'react';
import BoardCanvas from './BoardCanvas';
import { createEmptyBoard } from './boardModel';
import ComponentLibrary from '../components/ComponentLibrary';
import { getAllComponents } from '../services/componentService';

function EditorPage() {
    const [board, setBoard] = useState(createEmptyBoard());
    const [components, setComponents] = useState([]);
    const [placedComponents, setPlacedComponents] = useState([]);
    const [selectedComponent, setSelectedComponent] = useState(null);

    const handlePlace = (data) =>
        setPlacedComponents((prev) => [...prev, { instanceId: crypto.randomUUID(), ...data }]);

    useEffect(() => {
        getAllComponents()
            .then(setComponents)
            .catch(err => console.error(err));
    }, []);

    return (
        <div style={{
            display: 'grid',
            gridTemplateColumns: '260px 1fr 280px',
            gridTemplateRows: 'minmax(0, 1fr)',
            height: '90vh'
        }}>
            <ComponentLibrary
                components={components}
                selectedId={selectedComponent?.id}
                onSelect={setSelectedComponent}
            />
            <main>
                <BoardCanvas
                    board={board}
                    selectedComponent={selectedComponent}
                    components={components}
                    placedComponents={placedComponents}
                    onPlace={handlePlace}
                    onDeselect={() => setSelectedComponent(null)}
                />
            </main>
            <aside>Properties</aside>
        </div>
    );
}

export default EditorPage;