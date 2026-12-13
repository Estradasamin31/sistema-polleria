# Fase 2 — Autenticación

## Implementado

Registro por correo y contraseña, confirmación por email, inicio y cierre de sesión
local, persistencia de sesión, recuperación y cambio de contraseña. El perfil y el
rol se consultan en `public.profiles`, nunca en metadatos editables.

Rutas: `/ingresar`, `/registro`, `/recuperar`, `/restablecer`, `/cuenta`,
`/administracion`, `/cocina`, `/repartidor`, `/salir`, `/configuracion`.
Las rutas internas exigen sesión y las de personal validan el rol. La seguridad
real de los datos sigue en las políticas RLS del SQL; ocultar pantallas no la reemplaza.
Los paneles operativos son solo pantallas de acceso, sin gestión todavía.
El descargador de SQL sigue disponible en `/configuracion`.

## Configuración en Supabase

1. Ejecuta previamente la migración de la fase 1.
2. En **Authentication → Providers / Sign In → Email**, habilita acceso por correo
   y contraseña. Mantén activada la confirmación de email.
3. En **Authentication → URL Configuration**, configura el **Site URL** con el
   origen de tu app desplegada y agrega como Redirect URLs:
   - `https://TU_APP/cuenta`
   - `https://TU_APP/restablecer`
   - Los mismos destinos con el origen real de la vista previa si la usas.
   - Para Windows/Vite local: `http://localhost:5173/cuenta` y
     `http://localhost:5173/restablecer` (ajusta el puerto si Vite muestra otro).
4. El enlace debe abrir la misma aplicación. Si la vista previa embebida no permite
   navegar desde el correo, abre la app en una pestaña independiente.
5. Para producción configura SMTP propio, límites, CAPTCHA y requisitos de contraseña.
   El envío de prueba de Supabase tiene límites; no se ha configurado SMTP por código.

Make utiliza la conexión pública generada por su integración, sin modificarla.
En Windows puedes sobrescribirla creando `.env.local`:

```dotenv
VITE_SUPABASE_URL=https://TU_PROYECTO.supabase.co
VITE_SUPABASE_ANON_KEY=TU_CLAVE_PUBLICA
```

Ambas variables deben apuntar al mismo proyecto. No uses `service_role`.
Tras cambiar variables reinicia Vite local; Make gestiona su propio servidor.
Instala dependencias con `pnpm install --frozen-lockfile` y ejecuta `pnpm dev`
solo en tu computadora. En un hosting estático configura fallback a `index.html`
para que funcionen los enlaces directos del router.

## Cómo probar antes de seguir

Usa datos ficticios, no información personal sensible.

1. Abre `/registro`. Registra nombre, correo de prueba y contraseña de al menos
   ocho caracteres. Prueba contraseñas diferentes en la confirmación.
2. Si la confirmación de correo está activa, verás una indicación y no una sesión
   prematura. Abre el enlace del correo; debe llevar a `/cuenta`.
3. En SQL Editor verifica que el nuevo usuario tenga `role = 'cliente'`.
   No se puede seleccionar un rol en el registro.
4. Cierra sesión y entra con correo/contraseña. Prueba una contraseña incorrecta
   y un correo aún no confirmado: los errores deben mostrarse en español.
5. Recarga `/cuenta`: la sesión debe persistir. Cierra sesión y abre `/cuenta`
   directamente: debe redirigir a `/ingresar`.
6. Como cliente, visita `/administracion`, `/cocina` y `/repartidor`: debe aparecer
   acceso restringido. Repite con cuentas de prueba cuyos roles hayas cambiado
   desde SQL Editor como se explica en la fase 1. Recarga después del cambio.
7. Desde `/recuperar`, solicita el email y abre el enlace. Cambia la contraseña
   en `/restablecer`, cierra sesión y comprueba que entra con la nueva contraseña.
8. Abre `/restablecer` sin sesión y sin enlace: debe pedir un enlace nuevo.
   Prueba también un enlace caducado. No compartas enlaces ni tokens en el chat.
9. Si falta la tabla `profiles` o la consulta falla, la app muestra un error con
   opción de reintentar y cerrar sesión, no un panel con privilegios por defecto.
10. Comprueba móvil, navegación con teclado y estados de envío.

## Límites

No se han creado cuentas ni enviado correos automáticamente. Las pruebas reales
de Auth, envío, redirecciones y RLS con usuarios deben realizarse en tu proyecto
Supabase siguiendo los pasos anteriores. No hay OAuth, MFA ni paneles operativos
en esta fase. El siguiente paso es la carta digital.
