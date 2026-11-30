import { Link } from 'react-router-dom';
import './TemplateCard.css';

export default function TemplateCard({ template }) {
    const { id, name, description, previewImagePath, createdAt } = template;

    return (
        <Link to={`/editor/${id}`} className="template-card">
            <div className="template-card__top">
                <h3 className="template-card__title">{name}</h3>
                {previewImagePath ? (
                    <img
                        className="template-card__image"
                        src={previewImagePath}
                        alt={`Preview of ${name}`}
                    />
                ) : (
                    <div className="template-card__image template-card__image--empty"></div>
                )}
            </div>

            <div className="template-card__bottom">
                <div className="template-card__date">Created at - {createdAt.slice(0, 10)}</div>
                <p className="template-card__description">{description || 'No description'}</p>
            </div>

        </Link>
    );
}