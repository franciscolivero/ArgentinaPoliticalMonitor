# Comentarios y participación: puesta en marcha

`engage.js` agrega a cada página: "Discuss this chart" debajo de cada gráfico, un hilo de comentarios al final de la página, el bloque "Be part of it" y, en `index.html`, la predicción del lector ("Who do you think wins in 2027?").

Los comentarios usan **Giscus**, que guarda cada hilo en GitHub Discussions. No hace falta servidor. Mientras no completes los pasos de abajo, el sitio muestra enlaces a GitHub Discussions y a Substack en lugar de los comentarios: no se rompe nada.

## Los 3 pasos

1. **Activar Discussions.** En el repo: *Settings → General → Features* → tildar **Discussions**. Después, en la pestaña *Discussions*, crear una categoría llamada **Comments** (ícono del lápiz junto a *Categories* → *New category*). Tipo recomendado: **Announcement** (solo vos y Giscus crean hilos nuevos; cualquiera puede responder). *Open-ended discussion* también funciona.
2. **Instalar la app de Giscus:** https://github.com/apps/giscus → *Install* → elegir solo este repositorio.
3. **Copiar los ids.** En https://giscus.app escribir `franciscolivero/argentinapoliticalmonitor` y elegir la categoría **Comments**. En el bloque de código que aparece abajo copiar `data-repo-id` y `data-category-id` y pegarlos en `engage.js`, en el objeto `CONFIG` del principio:

   ```js
   repoId: 'R_kgDO...',          // en lugar de REPLACE_WITH_REPO_ID
   categoryId: 'DIC_kwDO...',    // en lugar de REPLACE_WITH_CATEGORY_ID
   ```

   Commit y push. Listo: los hilos se crean solos con el primer comentario (título `index#forecast`, `governors#ranking`, etc.; el de cada página completa se llama `index (whole page)`).

## Opcional

- **Etiquetas de issues.** Los formularios "New poll" y "Suggest a chart" usan las etiquetas `new poll` y `suggestion`. Crearlas en *Issues → Labels* para que se apliquen solas.
- **Encuesta pública "¿Quién gana en 2027?".** La predicción del lector se guarda solo en el navegador de cada uno: no se cuenta ni se publica ningún total. Si querés un conteo real, creá una discusión de tipo *Poll* en GitHub y pegá su URL en `CONFIG.pollUrl`; el widget mostrará el enlace "Vote in the public poll on GitHub".
- **Idioma.** `CONFIG.lang` toma el `lang` del `<html>` (`en` o `es`). Todos los textos visibles están en el objeto `STR` de `engage.js`.
- **Moderación.** Desde Discussions podés editar, ocultar o bloquear comentarios, y bloquear usuarios desde *Settings → Moderation options*.
