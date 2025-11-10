import { useState, useEffect } from 'react';
import NavigationBar from './components/Navbar';
import Login from './components/Login';
import LoginEstudiante from './components/LoginEstudiante';
import LoginDocente from './components/LoginDocente';
import LoginAdmin from './components/LoginAdmin';
import Signup from './components/Signup';
import DashboardEstudiante from './components/DashboardEstudiante';
import DashboardDocente from './components/DashboardDocente';
import DashboardAdmin from './components/DashboardAdmin';
import Recuperaciones from './components/admin/Recuperaciones';
import RecuperarPassword from './components/auth/RecuperarPassword';
import ResetPassword from './components/auth/ResetPassword';
import MatriculaWizard from './components/matricula/MatriculaWizard';
import ListaMatriculas from './components/ListaMatriculas';
import GestionRoles from './components/admin/GestionRoles';
import GestionPermisos from './components/admin/GestionPermisos';
import GestionUsuarios from './components/admin/GestionUsuarios';
import Configuracion from './components/admin/Configuracion';
import RegistrarEstudiante from './components/admin/RegistrarEstudiante';
import EditorNotas from './components/admin/EditorNotas';
import Reportes from './components/admin/Reportes';

function App() {
  // Persistencia de sesión en localStorage
  // Iniciar siempre sin sesión activa
  const [usuario, setUsuario] = useState(null);
  const [vista, setVista] = useState('login');

  // Mantener sincronizado localStorage cuando cambian usuario o vista
  useEffect(() => {
    if (usuario) {
      try {
        localStorage.setItem('usuario', JSON.stringify(usuario));
      } catch (_) {}
    } else {
      localStorage.removeItem('usuario');
    }
  }, [usuario]);

  useEffect(() => {
    try {
      localStorage.setItem('vista', vista);
    } catch (_) {}
  }, [vista]);

  // Asegurar que no se muestre un dashboard si no hay usuario cargado
  useEffect(() => {
    try {
      const path = window.location.pathname.toLowerCase();
      const isReset = path.startsWith('/reset');
      const isDashboard = typeof vista === 'string' && vista.startsWith('dashboard-');
      if (!usuario && isDashboard && !isReset) {
        setVista('login');
        localStorage.setItem('vista', 'login');
      }
    } catch (_) {}
  }, [usuario, vista]);

  // Detectar ruta /reset para abrir la pantalla de restablecimiento desde enlace externo
  useEffect(() => {
    try {
      const path = window.location.pathname;
      if (path && path.toLowerCase().startsWith('/reset')) {
        setVista('reset-password');
      } else if (path && (path.toLowerCase().startsWith('/recuperar') || path.toLowerCase().startsWith('/recuperar-password'))) {
        // Soportar acceso directo a recuperación desde URL
        setVista('recuperar-password');
      } else {
        // Intentar recuperar última vista guardada si existe
        const last = localStorage.getItem('vista');
        if (last && typeof last === 'string') {
          setVista(last);
        }
      }
    } catch (_) {}
  }, []);

  const handleLogin = (usuarioData) => {
    setUsuario(usuarioData);
    setVista(`dashboard-${usuarioData.tipo}`);
    try {
      localStorage.setItem('usuario', JSON.stringify(usuarioData));
      localStorage.setItem('vista', `dashboard-${usuarioData.tipo}`);
    } catch (_) {}
  };

  const handleLogout = () => {
    if (window.confirm('¿Está seguro de cerrar sesión?')) {
      setUsuario(null);
      setVista('login');
      try {
        localStorage.removeItem('usuario');
        localStorage.setItem('vista', 'login');
      } catch (_) {}
    }
  };

  const handleChangeView = (newView) => {
    setVista(newView);
  };

  return (
    <div style={{ minHeight: '100vh', backgroundColor: '#f8f9fa' }}>
      <NavigationBar usuario={usuario} onLogout={handleLogout} onNavigate={handleChangeView} />
      
      {vista === 'login' && <Login onLogin={handleLogin} onNavigate={handleChangeView} />}

      {vista === 'login-estudiante' && (
        <LoginEstudiante onLogin={handleLogin} onNavigate={handleChangeView} />
      )}

      {vista === 'login-docente' && (
        <LoginDocente onLogin={handleLogin} onNavigate={handleChangeView} />
      )}

      {vista === 'login-admin' && (
        <LoginAdmin onLogin={handleLogin} onNavigate={handleChangeView} />
      )}

      {/* Signup deshabilitado */}
      
      {vista === 'dashboard-estudiante' && (
        <DashboardEstudiante usuario={usuario} />
      )}
      
      {vista === 'dashboard-docente' && (
        <DashboardDocente usuario={usuario} />
      )}
      
      {vista === 'dashboard-admin' && (
        <DashboardAdmin usuario={usuario} onChangeView={handleChangeView} />
      )}
      
      {vista === 'matriculas' && (
        <MatriculaWizard onBack={() => setVista('dashboard-admin')} />
      )}
      
      {vista === 'consultas' && (
        <ListaMatriculas onBack={() => setVista('dashboard-admin')} />
      )}
      
      {vista === 'registrar-estudiante' && (
        <RegistrarEstudiante onBack={() => setVista('dashboard-admin')} />
      )}
      
      {vista === 'modificar-notas' && (
        <EditorNotas onBack={() => setVista('dashboard-admin')} />
      )}
      
      {vista === 'reportes' && (
        <Reportes onBack={() => setVista('dashboard-admin')} />
      )}
      
      {/* Módulos de Administración */}
      {vista === 'admin-roles' && (
        <GestionRoles onBack={() => setVista('dashboard-admin')} />
      )}
      
      {vista === 'admin-permisos' && (
        <GestionPermisos onBack={() => setVista('dashboard-admin')} />
      )}
      
      {vista === 'admin-usuarios' && (
        <GestionUsuarios onBack={() => setVista('dashboard-admin')} />
      )}
      
      {vista === 'admin-configuracion' && (
        <Configuracion onBack={() => setVista('dashboard-admin')} />
      )}

      {vista === 'admin-recuperaciones' && (
        <Recuperaciones onBack={() => setVista('dashboard-admin')} />
      )}

      {vista === 'recuperar-password' && (
        <RecuperarPassword onBack={() => setVista('login')} />
      )}

      {vista === 'reset-password' && (
        <ResetPassword onBack={() => setVista('login')} />
      )}
    </div>
  );
}

export default App;