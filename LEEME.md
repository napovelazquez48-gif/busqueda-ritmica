# Búsqueda del tesoro · Rítmica Club Ciudad

App web: un celular por equipo. Sin Supabase funciona sola (todo queda en cada celu).
Con Supabase las profes aprueban las fotos y hay ranking en vivo.

## Archivos
- `contenido.js`: **lo único que se edita** (preguntas, retos, lugares, puntajes, PIN, claves de Supabase).
- `index.html` + `app.js` + `styles.css` + `nube.js`: la app de los equipos.
- `organizadora.html`: pide PIN. Tiene las cartas de animales, los QR para imprimir y el panel para aprobar fotos (con el login de Supabase de las profes).
- `ranking.html`: ranking en vivo, público: lo ven todas desde un botón de la app (se puede ocultar con `mostrarRanking: false`).
- `supabase.sql`: se pega una vez en Supabase.

## 1) Publicar en GitHub Pages
1. Editá `contenido.js` (lugares, preguntas, PIN `pinOrganizadora`).
2. Repo público nuevo en github.com → "uploading an existing file" → arrastrá el **contenido** de la carpeta → Commit.
3. Settings → Pages → Deploy from a branch → `main` / `(root)` → Save.
4. Queda en `https://TU-USUARIO.github.io/NOMBRE-DEL-REPO/`.
5. Entrá a `organizadora.html` desde esa dirección, poné el PIN e imprimí los QR (así llevan la dirección correcta).

## 2) Activar Supabase (fotos + ranking)
1. supabase.com → New project (anotá la contraseña de la base; no la vas a usar acá).
2. **Authentication → Users → Add user → Create new user**: email y contraseña de las profes. Tildá "Auto Confirm User".
3. **SQL Editor → New query**: pegá todo `supabase.sql`, cambiá `CAMBIAR@correo.com` por ese email, y apretá Run. Tiene que decir "Success".
4. **Project Settings → API**: copiá la **Project URL** y la **anon / publishable key**. (Nunca la `service_role`.)
5. En `contenido.js`, sección `supabase`, pegá `url` y `anonKey`. Subí de nuevo `contenido.js` a GitHub (Add file → Upload files, reemplaza).
6. Probá: jugá un equipo de prueba, sacá una foto, entrá a `organizadora.html` (PIN), buscá «Fotos para revisar», iniciá sesión con el usuario de las profes y aprobala.

Notas:
- Los proyectos gratis de Supabase se pausan tras 1 semana sin uso: entrá al panel unos días antes del evento.
- Si Supabase muestra un aviso de seguridad sobre la vista `ranking`, es a propósito: solo expone nombre del equipo y puntos.
- **Al terminar el evento**: en `organizadora.html` → «Fotos para revisar» tocá "Borrar todo" (borra fotos y equipos; son menores).
- Si no hay internet en un momento, el juego sigue y la foto se manda sola cuando vuelve.

## Notas del juego
- Si cambian lugares o equipos en `contenido.js`, hay que reimprimir los QR. Etapas y lugares: misma cantidad.
- Los QR se escanean con la cámara normal; si no abre la app, se muestra el código para escribirlo.
- Los puntos de una foto suman solo cuando la profe la aprueba (con Supabase activo).
