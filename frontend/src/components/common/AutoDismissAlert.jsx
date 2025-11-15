import { useEffect, useState, useRef } from 'react';
import Alert from 'react-bootstrap/Alert';

// Alerta reutilizable con auto-cierre y transición de aparición/desaparición.
// Props:
// - variant: estilo de bootstrap ("success", "danger", "info", etc.)
// - message: texto del mensaje a mostrar (opcional si se usa children)
// - delay: milisegundos antes de auto-cerrar (por defecto 4000)
// - appearMs: duración de la aparición (fade-in) en ms (por defecto 250)
// - disappearMs: duración de la desaparición (fade-out) en ms (por defecto 250)
// - onClose: callback al cerrar (se llama después del fade-out)
export default function AutoDismissAlert({ 
  variant = 'info', 
  message, 
  delay = 4000, 
  appearMs = 250,
  disappearMs = 250,
  onClose, 
  children 
}) {
  const hasContent = Boolean(message) || Boolean(children);
  const [mounted, setMounted] = useState(hasContent);
  const [shown, setShown] = useState(false);
  const hideTimerRef = useRef(null);
  const transitionTimerRef = useRef(null);

  useEffect(() => {
    // Limpiar timers al desmontar/cambiar
    return () => {
      clearTimeout(hideTimerRef.current);
      clearTimeout(transitionTimerRef.current);
    };
  }, []);

  useEffect(() => {
    clearTimeout(hideTimerRef.current);
    clearTimeout(transitionTimerRef.current);

    if (!hasContent) {
      // No hay contenido que mostrar
      setShown(false);
      transitionTimerRef.current = setTimeout(() => setMounted(false), disappearMs);
      return;
    }

    // Montar y hacer fade-in
    setMounted(true);
    setShown(false);
    transitionTimerRef.current = setTimeout(() => setShown(true), 10);

    // Programar auto-cierre (fade-out -> onClose)
    hideTimerRef.current = setTimeout(() => {
      setShown(false);
      transitionTimerRef.current = setTimeout(() => {
        setMounted(false);
        if (typeof onClose === 'function') onClose();
      }, disappearMs);
    }, delay);
  }, [hasContent, delay, disappearMs, appearMs, onClose]);

  if (!mounted) return null;

  const transitionMs = shown ? appearMs : disappearMs;

  return (
    <Alert
      variant={variant}
      dismissible
      className="auto-dismiss-alert shadow-sm"
      style={{
        opacity: shown ? 1 : 0,
        transition: `opacity ${transitionMs}ms ease-in-out`
      }}
      onClose={() => {
        clearTimeout(hideTimerRef.current);
        setShown(false);
        transitionTimerRef.current = setTimeout(() => {
          setMounted(false);
          if (typeof onClose === 'function') onClose();
        }, disappearMs);
      }}
    >
      {children || message}
    </Alert>
  );
}