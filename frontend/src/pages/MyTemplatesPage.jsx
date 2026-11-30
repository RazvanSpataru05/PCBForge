import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getMyTemplates } from '../services/templateService';
import TemplateCard from '../components/TemplateCard';
import './MyTemplatesPage.css';

export default function MyTemplatesPage() {
    const [templates, setTemplates] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    useEffect(() => {
        getMyTemplates()
            .then(setTemplates)
            .catch((err) => setError(err.message))
            .finally(() => setLoading(false));
    }, []);

    if (loading) return <div className="my-templates__status">Loading templates...</div>;
    if (error) return <div classNmae="my-templates__status my-templates__status--error">{error}</div>;

    return (
        <section className="my-templates">
            <header className="my-templates__header">
                <h1>My templates</h1>
                <Link to="/editor" className="my-templates__create">Create template</Link>
            </header>

            {templates.length === 0 ? (

                <p className="my-templates__status">You have no templates.</p>
            ) : (
                    <div className="my-templates__grid">
                        {templates.map((t) => (
                        <TemplateCard key={t.id} template={t} />
                        ))}
                    </div>
            )}
        </section>
    );
}