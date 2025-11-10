import { useEffect, useState } from 'react';
import Alert from 'react-bootstrap/Alert';

// Alerta reutilizable que aparece, se puede leer y se cierra sola.
// Props:
// - variant: estilo de bootstrap ("success", "danger", "info", etc.)
// - message: texto del mensaje a mostrar
// - delay: milisegundos antes de auto-cerrar (por defecto 5000)
// - onClose: callback al cerrar (auto o manual)
export default function AutoDismissAlert({ variant = 'info', message, delay = 4000, onClose, children }) {
  const [visible, setVisible] = useState(Boolean(message));

  useEffect(() => {
    // Reinicia visibilidad cuando cambia el mensaje
    setVisible(Boolean(message));
    if (!message) return;

    const timer = setTimeout(() => {
      setVisible(false);
      if (typeof onClose === 'function') onClose();
    }, delay);

    return () => clearTimeout(timer);
  }, [message, delay, onClose]);

  if ((!message && !children) || !visible) return null;

  return (
    <Alert
      variant={variant}
      dismissible
      className="auto-dismiss-alert shadow-sm"
      onClose={() => {
        setVisible(false);
        if (typeof onClose === 'function') onClose();
      }}
    >
      {children || message}
    </Alert>
  );
}