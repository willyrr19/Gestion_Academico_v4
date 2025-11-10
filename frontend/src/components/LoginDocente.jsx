import Login from './Login';

const LoginDocente = ({ onLogin, onNavigate }) => {
  return <Login onLogin={onLogin} onNavigate={onNavigate} fixedTipo="docente" />;
};

export default LoginDocente;