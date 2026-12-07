import { Link } from 'react-router-dom';
import { imageUrl } from '../services/imageService';
import { versionLabel } from '../services/versionLabel';
import './TemplateCard.css';

export default function TemplateCard({ template, onEdit, onToggleVisibility, visibilityBusy }) {
    const { id, name, description, previewImagePath, createdAt, updatedAt, isPublic, versionCount } = template;

    return (
        <Link to={`/editor/${id}`} className="template-card">
            <div className="template-card__top">
                <h3 className="template-card__title">{name}</h3>
                <button type="button" id="button" className="edit-button"
                    onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        onEdit(template);
                    }}
                >Edit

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
                <button
                    type="button"
                    role="switch"
                    aria-checked={!!isPublic}
                    className={`visibility-switch${isPublic ? ' visibility-switch--on' : ''}`}
                    disabled={visibilityBusy}
                    onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        onToggleVisibility(template);
                    }}
                    title={isPublic ? 'Shown on the home page. Click to make it private.' : 'Only you can see it. Click to show it on the home page.'}
                >
                    <span className="visibility-switch__track" aria-hidden="true" />
                    {isPublic ? 'Public' : 'Private'}
                </button>
                <p className="template-card__description">{description || 'No description'}</p>
                
            </div>

        </Link>
    );
}