<p align="center"><img src="https://raw.githubusercontent.com/AECODE-ConstruThon/correo-assets/main/encabezado-construthon.jpg" alt="ConstruThon: un edificio dibujado con letras y símbolos de código" width="100%"></p>

# Toc Toc · Inspección acústica de cerámicas

> **ConstruThon 2026** · Equipo **CT-085** · Tres Leches
> Con el micrófono del celular, Toc Toc escucha los golpes sobre cada loseta, marca en un mapa las que suenan distinto a una loseta firme de la misma obra y un agente de IA prioriza qué revisar y pide volver a golpear donde hay dudas, para que quien recibe una vivienda o supervisa acabados decida con evidencia.

## Antes de entregar

- [x] La solución abre y completa su caso de uso principal **sin errores** (bases, art. 6.5). Build de producción, lint y 59 pruebas automáticas en verde.
- [x] Hay un enlace o canal para probarla y **seguirá disponible hasta el final del Demo Day** (6.2 y 6.4).
- [x] Agregué como miembro de este repositorio la cuenta de AECODE que indica el correo de habilitación (6.3).
- [x] No hay claves, contraseñas ni datos personales en el repositorio **ni en su historial** (7.5). La clave de Gemini vive solo en variables de entorno.
- [x] Usé solo datos de prueba o públicos (2.7). La demo usa golpes sintéticos generados en el navegador; las pruebas reales fueron sobre losetas, sin datos personales.
- [x] Declaré la IA que usé y los componentes reutilizados (secciones 3 y 5).
- [x] Envié el formulario de entrega con el enlace de este repositorio.

## 1. Problema e impacto — criterio A (25 puntos)

- **El problema real:** las cerámicas y porcelanatos mal adheridos (con vacíos de pegamento debajo) no se ven: se oyen. Pasa en viviendas nuevas, departamentos recién entregados y en la autoconstrucción. Hoy se detectan golpeando con una varilla o una moneda y escuchando, lo que depende del oído y la experiencia de cada persona y casi nunca deja registro de qué loseta sonó raro ni cómo. Los huecos se descubren tarde, cuando la loseta ya se rajó, se levantó o se desprendió, y a veces cuando ya venció el plazo para reclamar.
- **Para quién es:** personas que reciben una vivienda (entrega o post-venta), maestros de obra, supervisores e inspectores de acabados.
- **Qué cambia con ella:** antes, un recorrido «a oído» sin registro. Ahora, un recorrido guiado en zigzag donde cada loseta se compara con una referencia firme **del mismo piso**, un mapa con lo que suena distinto, la evidencia de cada resultado (forma de onda, espectro y audio para volver a escuchar), un asistente que ordena qué revisar primero y un acta de observaciones para llevar a la constructora.

## 2. Cómo probar la solución — criterio B (25 puntos)

- **Enlace de prueba:** [https://toctoc85.vercel.app](https://toctoc85.vercel.app) (disponible hasta el final del Demo Day).
- **Acceso:** no pide usuario ni clave. Para golpear de verdad se necesita un navegador con micrófono; el enlace es HTTPS, requisito del navegador para usar el micrófono.
- **Caso de uso principal sin piso ni micrófono (2 minutos):**
  1. Entra a [toctoc85.vercel.app/demo](https://toctoc85.vercel.app/demo) (o pulsa **Probar demo sin micrófono** en la portada). Se carga un baño de 5×6 con **datos de prueba**: golpes sintéticos que pasan por el mismo detector, extractor y clasificador que un golpe real.
  2. Mira el mapa: hay una zona que suena distinto, una loseta dudosa y dos «no aplica» (inodoro y desagüe). Toca cualquier loseta para ver de dónde sale su resultado: métricas, forma de onda, espectro comparado con la referencia y el audio.
  3. Pulsa **Ir al asistente IA** y luego **Analizar con IA** (antes puedes añadir contexto opcional, como «Zona húmeda» o «Se ve una fisura»). El agente prioriza y **pide golpes dirigidos** en las esquinas de losetas concretas.
  4. Pulsa **Simular esos golpes y reevaluar**. Aparece el **«Hallazgo escondido»**: B3 suena bien al centro (habría pasado como normal), pero 2 de sus 4 esquinas suenan distinto. El asistente vuelve a analizar y muestra qué cambió.
  5. Confirma o descarta losetas en su detalle; luego **Guardar en PDF**, **Enviar por WhatsApp** o **Preparar acta de observaciones**, donde solo entran como observaciones las losetas que tú confirmaste.
- **Caso de uso con un piso real:** **Iniciar inspección** → nombre del área y tamaño de la grilla → permiso de micrófono → unos segundos de silencio para medir el ruido → 5 golpes en una loseta que sabes firme (o «No sé cuál está firme»: la app agrupa las que suenan parecido y tú eliges) → loseta hueca conocida (opcional) → 3 golpes por loseta siguiendo el zigzag → reporte. Sin micrófono se pueden subir grabaciones (modo archivo).
- **Qué hace la solución con la información:** **avisa** qué losetas suenan distinto (con icono y texto, no solo color), **recomienda** qué revisar primero, **guía** la verificación pidiendo golpes dirigidos (centro o esquinas) donde la duda cambia la decisión y **genera** el acta que la persona entrega a la constructora.
<<<<<<< HEAD
- **Antes de golpear:** `/guia` es una guía visual (ilustraciones animadas y sonidos de ejemplo) sobre qué herramienta usar, dónde y cómo golpear, el recorrido en zigzag y la diferencia entre una loseta firme y una hueca. En el inicio, la sección «La obra» cuenta con una escena 3D que avanza con el scroll por qué hace falta: un edificio que se arma, un piso que se abre y sus losetas recorridas una a una (simulación ilustrativa).
- **Otras páginas:** `/validar` mide la precisión con losetas reales de condición conocida (aciertos, errores y matriz de confusión) y `/captura` prueba en el celular que los golpes se detectan bien.
- **Ejecución local:** Node 20.9 o superior (probado con Node 24).
=======
- **Pruebas reales:** además de la demo con datos sintéticos, el equipo probó Toc Toc golpeando losetas reales con el micrófono. Todavía no publicamos una cifra de precisión: para eso falta una medición a escala con losetas de condición comprobada.
- **Otras páginas:** **Precisión** (`/validar`) cuenta aciertos y errores con losetas reales de condición conocida y permite copiar el resultado y `/captura` prueba en el celular que los golpes se detectan bien.
- **Ejecución local:** Node 22.12 o superior.
>>>>>>> 2e75bf537a10565507528a04e23af1d6591c6123

  ```bash
  npm install
  cp .env.example .env   # opcional: completa GEMINI_TOKEN para activar el asistente IA
  npm run dev            # http://localhost:3000
  npm test               # pruebas del análisis de audio, la demo y el verificador de la IA
  ```

  Para probar el micrófono desde un celular en la misma red: `npm run dev:https`. Sin `GEMINI_TOKEN` todo funciona y el asistente usa la revisión por reglas fijas.

## 3. Uso de IA — criterio C (15 puntos)

| Herramienta o modelo | Para qué se usa | Dónde corre |
|---|---|---|
| **IA dentro de la página:** Google Gemini (`gemini-3.5-flash`; respaldo `gemini-3.5-flash-lite`; configurables con `GEMINI_MODEL` y `GEMINI_FALLBACK_MODEL`) | Agente que lee los resultados ya medidos, resume, prioriza zonas, explica patrones, advierte los límites de los datos y pide volver a golpear donde tiene dudas | Parte de la solución: en el servidor (`/api/asistente`, función de Vercel). La clave nunca llega al navegador |
| Análisis de señal propio: FFT, MFCC, decaimiento y distancia estadística (no es IA generativa ni un modelo entrenado) | **Clasifica** cada loseta (similar, dudosa o distinta) comparándola con la referencia de la misma obra | Parte de la solución: en el navegador de quien inspecciona. El audio no sale del dispositivo |
| Claude (Anthropic), con Claude Code | Principal apoyo de programación: ayudó a implementar y refinar el análisis de audio, el asistente y su verificador, el reporte y la interfaz; a escribir pruebas automáticas, encontrar y corregir fallos y redactar documentación. La idea, las decisiones, la revisión y las pruebas con losetas son del equipo | Apoyo para construirla; no forma parte de la página en funcionamiento |

- **Flujo del agente (investigación en vueltas):**
  1. El sistema arma la entrada solo con números: veredictos, distancias, características que más se alejan, grupos contiguos sospechosos calculados en código y notas y el contexto opcional que escriba la persona. **Nunca se envía el audio.**
  2. Gemini responde en un JSON con esquema fijo: resumen, prioridades, patrones, advertencias y hasta 3 pedidos de golpeo.
  3. La persona hace esos golpes y toca **Reevaluar** (en la demo, un solo botón los simula y reevalúa). En la vuelta siguiente el asistente recibe «qué cambió».
     Si al golpear esquinas aparece algo en una loseta que sonaba bien al centro, se destaca como **«Hallazgo escondido»**, indicando si lo pidió la IA o una regla.
  4. Queda una traza visible: «Cómo se investigó · N vueltas».
- **Cómo se verifica el resultado:**
  - La IA **no clasifica**: el veredicto sale del análisis de señal, que es repetible (la misma grabación da siempre los mismos números).
  - Un **verificador en código** valida el esquema y quita lo que cite losetas inexistentes o cifras que no salen de las mediciones, lo que diga «seguro/segura» o afirme cómo está el pegado, las prioridades sobre losetas que midieron «similar» y los pedidos imposibles. Si una loseta que suena distinto queda sin prioridad, o no se investiga ninguna loseta vecina a la zona sospechosa, lo añade una regla fija **declarada como regla, no como IA**. Los ajustes se muestran en «Verificación automática».
  - Cada loseta citada es un botón que abre su detalle con la evidencia.
  - Si el modelo principal agota su cuota o tarda, se intenta con el de respaldo; si tampoco responde o no hay configuración, una **revisión por reglas fijas** la reemplaza y queda rotulada como «sin IA».
- **Quién decide al final:** la persona. La app dice «suena distinto», nunca «está hueca» ni «es segura». Cada loseta se confirma o descarta a mano, el acta solo incluye las confirmadas y los límites de la herramienta se muestran en el inicio, la inspección y el reporte.

## 4. Viabilidad — criterio D (10 puntos)

- **Costo de operación:** bajo por inspección.
  - Todo el análisis de audio corre en el celular y no hay base de datos (se guarda en el dispositivo).
  - El único costo variable es el asistente: normalmente 1 o 2 llamadas por inspección a un modelo Flash de Gemini (precios vigentes en ai.google.dev/pricing).
  - Hosting: plan gratuito de Vercel para la demo y plan Pro (unos US$ 20 al mes) para uso comercial.
  - La ruta del asistente limita las solicitudes por minuto y reutiliza la respuesta para datos idénticos. El nivel gratuito de Gemini tiene un límite que se alcanza con varios análisis seguidos.
- **Límites:**
  - Solo detecta diferencias de sonido en cerámicas y porcelanatos. No evalúa estructura, resistencia ni calidad del material.
  - Los umbrales (`src/lib/audio/config.ts`) se ajustaron sobre todo con señales sintéticas: se probó con losetas reales, pero falta validarlos a escala.
  - El ruido de obra alto empeora la detección. La app mide el ruido y avisa, pero no lo elimina.
  - El resultado depende de que la referencia firme sea correcta. Si casi todo el piso está hueco, la referencia asistida puede elegir mal: por eso lo confirma la persona.
  - Las inspecciones viven en el navegador del dispositivo: se pierden si se borran los datos del sitio.
- **Datos necesarios:** grabaciones de golpes en losetas de condición conocida (firmes y huecas confirmadas con mazo de goma o al retirar la pieza), de distintos formatos y contrapisos. Se recogen con `/validar`, que ya calcula aciertos y errores. No requiere datos personales.
- **Qué falta para un piloto:**
  1. Validar con `/validar` en 2 o 3 obras reales junto a un inspector y ajustar los umbrales con esas cifras.
  2. Probar en celulares Android de gama baja y con distintas varillas o herramientas de golpeo.
  3. Acordar con una constructora o un servicio de post-venta el formato del acta y una forma opcional de respaldar las inspecciones fuera del teléfono.

## 5. Componentes reutilizados y licencias

La solución se construyó durante el hackathon (6.6). El código propio (análisis de audio, detector de golpes, clasificador, asistente, verificador e interfaz) se escribió el 5 de diciembre, con el apoyo de IA declarado en la sección 3. Se reutilizan solo estas librerías abiertas:

| Componente | Origen y licencia | ¿Existía antes del 5 de diciembre? |
|---|---|---|
| Next.js 16 | [vercel/next.js](https://github.com/vercel/next.js) · MIT | Sí |
| React 19 y React DOM | [facebook/react](https://github.com/facebook/react) · MIT | Sí |
| three.js | [mrdoob/three.js](https://github.com/mrdoob/three.js) · MIT | Sí |
| @react-three/fiber y @react-three/drei | [pmndrs/react-three-fiber](https://github.com/pmndrs/react-three-fiber), [pmndrs/drei](https://github.com/pmndrs/drei) · MIT | Sí |
| framer-motion | [motiondivision/motion](https://github.com/motiondivision/motion) · MIT | Sí |
| zod | [colinhacks/zod](https://github.com/colinhacks/zod) · MIT | Sí |
| Tailwind CSS 4 | [tailwindlabs/tailwindcss](https://github.com/tailwindlabs/tailwindcss) · MIT | Sí |
| Vitest, ESLint (desarrollo) | [vitest-dev/vitest](https://github.com/vitest-dev/vitest), [eslint/eslint](https://github.com/eslint/eslint) · MIT | Sí |
| TypeScript (desarrollo) | [microsoft/TypeScript](https://github.com/microsoft/TypeScript) · Apache-2.0 | Sí |
| Fuentes Inter, Newsreader, JetBrains Mono y Geist | Google Fonts vía `next/font` · SIL Open Font License 1.1 | Sí |
| API de Google Gemini | [ai.google.dev](https://ai.google.dev) · servicio externo (nivel gratuito o pago por uso), términos de Google | Sí |
| Plantilla de este README | Organización de ConstruThon (AECODE) | Sí |

## 6. Equipo

| Nombre | Rol |
|---|---|
| Bryan Gómez | Base de la aplicación y experiencia visual: portada 3D interactiva, temas claro y oscuro, estilo de la interfaz, identidad (ícono y logo), integración de la IA y documentación |
| Jendry De León | Lógica de inspección e IA: asistente que pide volver a golpear y su verificador, manejo del ruido, golpeo de esquinas y referencia asistida, reporte, PDF, WhatsApp, acta y pruebas |
| Bryan De Jesús | Diseño de producto: rediseño visual de la portada y la navegación, color, tipografías y botones |

Los tres: definición del problema, pruebas con losetas reales y preparación de la entrega.

## 7. Demo (opcional)

Video no incluido por ahora (es opcional).
