import { imageUrl } from '../services/imageService';
import '../styles/Avatar.css';

export default function Avatar({ user, size = 22, className = '' }) {
    const src = imageUrl(user?.avatarPath);
    const initials = `${user?.firstName?.[0] ?? ''}${user?.lastName?.[0] ?? ''}`;

    return (
        <span
            className={`avatar${className ? ` ${className}` : ''}`}
            style={{ width: size, height: size, fontSize: Math.max(10, Math.round(size * 0.4)) }}
        >
            {src ? <img src={src} alt="" /> : initials}
        </span>
    );
}
