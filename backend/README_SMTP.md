# Configuración de SMTP para correos reales

El sistema puede enviar correos reales para las acciones:
- `Enviar credenciales` (administración)
- `Atender` solicitud de recuperación de contraseña
- `Completar` recuperación (notificación de cambio de contraseña)
- Envío de credenciales al crear usuario automáticamente en matrícula

Si NO configuras SMTP, el sistema usa **Ethereal** (modo prueba) y devuelve un `previewUrl` para ver el correo en una bandeja simulada.

## Variables de entorno necesarias
Edita el archivo `.env` en la raíz del proyecto y agrega:

```
SMTP_HOST=
SMTP_PORT=
SMTP_USER=
SMTP_PASS=
SMTP_FROM=
ADMIN_EMAIL=
RESET_BASE_URL=http://localhost:5173/reset
LOGIN_BASE_URL=http://localhost:5173/login
```

- `SMTP_HOST`: servidor SMTP (ej. `smtp.gmail.com`, `smtp.office365.com`).
- `SMTP_PORT`: `465` (TLS implícito) o `587` (STARTTLS). El código usa `secure = (port === 465)`.
- `SMTP_USER`: usuario/correo del SMTP.
- `SMTP_PASS`: contraseña del SMTP. En Gmail, usa una **Contraseña de Aplicación**.
- `SMTP_FROM`: remitente visible, por ejemplo `Plataforma <no-reply@tu-dominio.com>`.
- `ADMIN_EMAIL` (opcional): correo del administrador que recibe notificaciones de recuperación. Si no se define, se usa `SMTP_FROM`.
- `RESET_BASE_URL`: URL de frontend para el enlace de restablecimiento. Cámbiala a tu dominio en producción.
- `LOGIN_BASE_URL`: URL de login usada en correos de matrícula.

## Ejemplos de configuración

### Gmail (recomendado con App Password)
```
SMTP_HOST=smtp.gmail.com
SMTP_PORT=465
SMTP_USER=tu-correo@gmail.com
SMTP_PASS=tu-app-password
SMTP_FROM=Plataforma <no-reply@tu-dominio.com>
ADMIN_EMAIL=admin@tu-dominio.com
RESET_BASE_URL=https://tu-frontend/reset
LOGIN_BASE_URL=https://tu-frontend/login
```

Para Gmail, habilita **Verificación en dos pasos** y crea una **Contraseña de Aplicación**.

### Office365/Outlook
```
SMTP_HOST=smtp.office365.com
SMTP_PORT=587
SMTP_USER=tu-correo@tu-dominio.com
SMTP_PASS=tu-contraseña-o-token
SMTP_FROM=Plataforma <no-reply@tu-dominio.com>
ADMIN_EMAIL=admin@tu-dominio.com
RESET_BASE_URL=https://tu-frontend/reset
LOGIN_BASE_URL=https://tu-frontend/login
```

## Pruebas y verificación

1. Asegúrate de que las personas en la base de datos tengan el campo `email` correcto.
2. Inicia el backend: `npm run dev` dentro de `backend/`.
3. Prueba desde la UI:
   - En Administración, usa `Enviar credenciales` con un documento/usuario que tenga correo.
   - En Recuperaciones, usa `Atender` para enviar el enlace de restablecimiento.
   - Al `Completar`, se enviará notificación de actualización de contraseña.
4. Si ves `previewUrl` en las respuestas, estás en **modo prueba** (Ethereal). Configura las variables SMTP para correo real.

## Resolución de problemas

- `La persona no tiene correo registrado`: actualiza el email en la ficha de persona.
- Error de autenticación SMTP: verifica `SMTP_USER/SMTP_PASS` y que el proveedor permita envío (Gmail requiere App Password).
- Correos no llegan: revisa carpeta de SPAM y que `SMTP_FROM` esté en un dominio válido.