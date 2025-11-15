import { useState, useEffect } from 'react';
import { Routes, Route, useNavigate, Navigate } from 'react-router-dom';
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
import SoporteSolicitudes from './components/admin/SoporteSolicitudes';
import RequireAuth from './components/auth/RequireAuth';

function App() {
  const [usuario, setUsuario] = useState(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (usuario) {
      try { localStorage.setItem('usuario', JSON.stringify(usuario)); } catch (_) {}
    } else {
      try { localStorage.removeItem('usuario'); } catch (_) {}
    }
  }, [usuario]);

  useEffect(() => {}, []);

  useEffect(() => {}, [usuario]);

  useEffect(() => {}, []);

  const handleLogin = (usuarioData) => {
    setUsuario(usuarioData);
    try { localStorage.setItem('usuario', JSON.stringify(usuarioData)); } catch (_) {}
    navigate(`/dashboard-${usuarioData.tipo}`);
  };

  const handleLogout = () => {
    if (window.confirm('¿Está seguro de cerrar sesión?')) {
      setUsuario(null);
      try { localStorage.removeItem('usuario'); } catch (_) {}
      try { localStorage.removeItem('token'); } catch (_) {}
      navigate('/login');
    }
  };

  const handleChangeView = (newView) => {
    const map = {
      'login': '/login',
      'login-estudiante': '/login-estudiante',
      'login-docente': '/login-docente',
      'login-admin': '/login-admin',
      'dashboard-estudiante': '/dashboard-estudiante',
      'dashboard-docente': '/dashboard-docente',
      'dashboard-admin': '/dashboard-admin',
      'matriculas': '/matriculas',
      'consultas': '/consultas',
      'registrar-estudiante': '/registrar-estudiante',
      'modificar-notas': '/modificar-notas',
      'reportes': '/reportes',
      'admin-roles': '/admin/roles',
      'admin-permisos': '/admin/permisos',
      'admin-usuarios': '/admin/usuarios',
      'admin-configuracion': '/admin/configuracion',
      'admin-recuperaciones': '/admin/recuperaciones',
      'admin-soporte': '/admin/soporte',
      'recuperar-password': '/recuperar-password',
      'reset-password': '/reset'
    };
    const path = map[newView] || '/';
    navigate(path);
  };

  return (
    <div style={{ minHeight: '100vh', backgroundColor: '#f8f9fa' }}>
      <NavigationBar usuario={usuario} onLogout={handleLogout} onNavigate={handleChangeView} />
      <Routes>
        <Route path="/" element={<Navigate to="/login" replace />} />
        <Route path="/login" element={<Login onLogin={handleLogin} onNavigate={handleChangeView} />} />
        <Route path="/recuperar-password" element={<RecuperarPassword onBack={() => navigate('/login')} />} />
        <Route path="/reset" element={<ResetPassword onBack={() => navigate('/login')} />} />

        <Route path="/login-estudiante" element={<LoginEstudiante onLogin={handleLogin} onNavigate={handleChangeView} />} />
        <Route path="/login-docente" element={<LoginDocente onLogin={handleLogin} onNavigate={handleChangeView} />} />
        <Route path="/login-admin" element={<LoginAdmin onLogin={handleLogin} onNavigate={handleChangeView} />} />

        <Route path="/dashboard-estudiante" element={
          <RequireAuth usuario={usuario} allow={['estudiante']}>
            <DashboardEstudiante usuario={usuario} />
          </RequireAuth>
        } />
        <Route path="/dashboard-docente" element={
          <RequireAuth usuario={usuario} allow={['docente']}>
            <DashboardDocente usuario={usuario} />
          </RequireAuth>
        } />
        <Route path="/dashboard-admin" element={
          <RequireAuth usuario={usuario} allow={['admin']}>
            <DashboardAdmin usuario={usuario} onChangeView={handleChangeView} />
          </RequireAuth>
        } />

        <Route path="/matriculas" element={
          <RequireAuth usuario={usuario} allow={['admin']}>
            <MatriculaWizard onBack={() => navigate('/dashboard-admin')} />
          </RequireAuth>
        } />
        <Route path="/consultas" element={
          <RequireAuth usuario={usuario} allow={['admin','docente']}>
            <ListaMatriculas onBack={() => navigate('/dashboard-admin')} />
          </RequireAuth>
        } />
        <Route path="/registrar-estudiante" element={
          <RequireAuth usuario={usuario} allow={['admin']}>
            <RegistrarEstudiante onBack={() => navigate('/dashboard-admin')} />
          </RequireAuth>
        } />
        <Route path="/modificar-notas" element={
          <RequireAuth usuario={usuario} allow={['admin','docente']}>
            <EditorNotas onBack={() => navigate('/dashboard-admin')} />
          </RequireAuth>
        } />
        <Route path="/reportes" element={
          <RequireAuth usuario={usuario} allow={['admin','docente']}>
            <Reportes onBack={() => navigate('/dashboard-admin')} />
          </RequireAuth>
        } />

        <Route path="/admin/roles" element={
          <RequireAuth usuario={usuario} allow={['admin']}>
            <GestionRoles onBack={() => navigate('/dashboard-admin')} />
          </RequireAuth>
        } />
        <Route path="/admin/permisos" element={
          <RequireAuth usuario={usuario} allow={['admin']}>
            <GestionPermisos onBack={() => navigate('/dashboard-admin')} />
          </RequireAuth>
        } />
        <Route path="/admin/usuarios" element={
          <RequireAuth usuario={usuario} allow={['admin']}>
            <GestionUsuarios onBack={() => navigate('/dashboard-admin')} />
          </RequireAuth>
        } />
        <Route path="/admin/configuracion" element={
          <RequireAuth usuario={usuario} allow={['admin']}>
            <Configuracion onBack={() => navigate('/dashboard-admin')} />
          </RequireAuth>
        } />
        <Route path="/admin/recuperaciones" element={
          <RequireAuth usuario={usuario} allow={['admin']}>
            <Recuperaciones onBack={() => navigate('/dashboard-admin')} />
          </RequireAuth>
        } />
        <Route path="/admin/soporte" element={
          <RequireAuth usuario={usuario} allow={['admin']}>
            <SoporteSolicitudes onBack={() => navigate('/dashboard-admin')} />
          </RequireAuth>
        } />

        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </div>
  );
}

export default App;
