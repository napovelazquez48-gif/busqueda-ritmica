# Búsqueda del tesoro · Rítmica Club Ciudad

App web (sin servidor): un celular por equipo, todo se guarda en el propio celu.

## Archivos
- `index.html` + `app.js` + `styles.css`: la app de los equipos.
- `contenido.js`: **lo único que hay que editar** (preguntas, retos, lugares, puntajes, colores).
- `organizadora.html`: imprime las cartas de animales (mezclador) y los QR de cada equipo.

## Publicarla (necesita una dirección pública con https)
1. Netlify: entrar a app.netlify.com/drop y arrastrar esta carpeta. Te da una dirección.
2. Abrir `organizadora.html` desde esa dirección, imprimir los QR (así llevan la dirección correcta).
3. Probar con un celular antes del día del juego.

## Notas
- Si cambian lugares o equipos en `contenido.js`, hay que volver a imprimir los QR.
- Las etapas y los lugares tienen que ser la misma cantidad.
- Los QR se escanean con la cámara normal del celu; si no abre, se escribe el código que está debajo.
- Mejor jugar desde el navegador (no instalar en la pantalla de inicio): en iPhone el QR abre Safari y no comparte datos con la app instalada.
- Las fotos y el puntaje quedan en el celular de cada equipo: Cande los ve en la pantalla final.
