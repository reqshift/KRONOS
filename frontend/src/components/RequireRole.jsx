import { useAuth } from '../auth';
import Forbidden from '../pages/Forbidden';

export default function RequireRole({ roles, children }) {
  const { user } = useAuth();
  return roles.includes(user?.role) ? children : <Forbidden />;
}
