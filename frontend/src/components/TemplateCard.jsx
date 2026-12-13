import { Link } from 'react-router-dom';
import { Pencil } from 'lucide-react';
import { imageUrl } from '../services/imageService';
import { formatPrice } from '../services/marketplace';
import { versionLabel } from '../services/versionLabel';
import '../styles/TemplateCard.css';

export default function TemplateCard({ template, onEdit }) {
    const { id, name, description, previewImagePath, createdAt, updatedAt, isPublic, versionCount, price } = template;

    return (
        <Link to={`/editor/${id}`} className="template-card">
            <div className="template-card__top">
                <h3 className="template-card__title">{name}</h3>
                <button
                    type="button"
                    className="edit-button"
                    aria-label={`Edit ${name}`}
                    title="Edit details, visibility and versions"
                    onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        onEdit(template);
                    }}
                >
                    <Pencil size={14} strokeWidth={1.75} aria-hidden="true" />
                </button>
            </div>

            {previewImagePath ? (
                <img
                    className="template-card__image"
                    src={imageUrl(previewImagePath)}
                    alt={`Preview of ${name}`}
                />
            ) : (
                <div className="template-card__image template-card__image--empty"></div>
            )}

            <div className="template-card__bottom">
                <div className="template-card__date">Created: {createdAt.slice(0, 10)}</div>
                <div className="template-card__date">Updated: {updatedAt.slice(0, 10)}</div>
                {versionCount > 0 && <div className="template-card__date">{versionLabel(versionCount)}</div>}
                <span className={`template-card__visibility${isPublic ? ' template-card__visibility--public' : ''}`}>
                    {isPublic ? 'Public' : 'Private'}
                </span>
                {price != null && (
                    <span className="template-card__price mono">{price === 0 ? 'Free' : formatPrice(price)}</span>
                )}
                <p className="template-card__description">{description || 'No description'}</p>
            </div>

        </Link>
    );
}