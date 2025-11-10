import Login from './Login';

const LoginAdmin = ({ onLogin, onNavigate }) => {
  return <Login onLogin={onLogin} onNavigate={onNavigate} fixedTipo="admin" />;
};

export default LoginAdmin;