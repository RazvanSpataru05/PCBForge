import { useState } from 'react';
import BoardCanvas from './BoardCanvas';
import { createEmptyBoard } from './boardModel';

function EditorPage() {
    const [board, setBoard] = useState(createEmptyBoard());

    return (
        <div style={{ display: 'grid', gridTemplateColumns: '260px 1fr 280px', height: '90vh' }}>
            <aside>Library</aside>
            <main><BoardCanvas board={board} /></main>
            <aside>Properties</aside>
        </div>
    );
}

export default EditorPage;