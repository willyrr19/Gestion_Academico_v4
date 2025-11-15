import { Navigate, useLocation } from 'react-router-dom';

const RequireAuth = ({ children, usuario, allow = [] }) => {
  const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
  const location = useLocation();
  if (!token) return <Navigate to="/login" state={{ from: location }} replace />;
  if (Array.isArray(allow) && allow.length > 0) {
    const t = (usuario?.tipo || '').toLowerCase();
    const ok = allow.map(r => String(r).toLowerCase()).includes(t);
    if (!ok) return <Navigate to="/login" replace />;
  }
  return children;
};

export default RequireAuth;
