import { CircleDot, Cpu, Spline, Type } from 'lucide-react';

const TOOLS = [
    { id: 'components', label: 'Parts', icon: Cpu },
    { id: 'traces', label: 'Traces', icon: Spline },
    { id: 'vias', label: 'Vias', icon: CircleDot },
    { id: 'text', label: 'Text', icon: Type },
];

export default function ToolRail({ activeTool, onSelectTool }) {
    return (
        <nav className="rail" aria-label="Editor tools">
            {TOOLS.map(({ id, label, icon: Icon }) => {
                const active = id === activeTool;
                const enabled = id === 'components';

                return (
                    <button
                        key={id}
                        type="button"
                        className={`rail__tool${active ? ' rail__tool--active' : ''}`}
                        title={label}
                        aria-label={label}
                        aria-pressed={active}
                        onClick={enabled ? () => onSelectTool(id) : undefined}
                    >
                        <Icon size={18} strokeWidth={1.6} />
                        <span className="rail__label">{label}</span>
                    </button>
                );
            })}
        </nav>
    );
}
