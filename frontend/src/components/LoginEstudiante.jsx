import Login from './Login';

const LoginEstudiante = ({ onLogin, onNavigate }) => {
  return <Login onLogin={onLogin} onNavigate={onNavigate} fixedTipo="estudiante" />;
};

export default LoginEstudiante;