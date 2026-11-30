export default function PropertiesPanel({ placed, component, onDelete }) {
    if (!placed || !component) {
        return <aside style={{ padding: 12 }}>Select a placed component to see its properties. </aside>
    }

    return (
        <aside style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
            <h3 style={{ margin: 0 }} >{component.name}</h3>
            <div>Type: {component.type}</div>
            <div>Footprint: {component.footprint}</div>
            <div>X: {placed.x} mm</div>
            <div>Y: {placed.y} mm</div>
            <div>Rotation: {placed.rotation}°</div>
            <button onClick={onDelete} >Delete</button>
        </aside>
    );
}