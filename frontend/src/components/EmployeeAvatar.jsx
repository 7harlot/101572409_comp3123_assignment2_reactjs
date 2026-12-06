import { buildAssetUrl } from '../api/client';

// Profile picture, or the employee's initials when there isn't one
export default function EmployeeAvatar({ employee, size = 40 }) {
    const pictureUrl = buildAssetUrl(employee.profile_picture_url);
    const initials = `${employee.first_name?.[0] || ''}${employee.last_name?.[0] || ''}`.toUpperCase();
    const style = { width: size, height: size, fontSize: size / 2.5 };

    return pictureUrl ? (
        <img className="avatar" src={pictureUrl} alt={`${employee.first_name} ${employee.last_name}`} style={style} />
    ) : (
        <span className="avatar avatar-initials" style={style} aria-hidden="true">{initials}</span>
    );
}
