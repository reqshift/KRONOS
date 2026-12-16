import { useAuth } from '../auth';
import { roleLabel } from '../lib/format';

export default function UserMenu() {
  const { user, logout } = useAuth();
  return <><span className="role-badge">{roleLabel[user.role]}</span><span className="user-name">{user.name}</span><button className="logout" onClick={logout}>Log out</button></>;
}
