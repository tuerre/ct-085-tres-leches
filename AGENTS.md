# Instrucciones para agentes de IA — ConstruThon 2026

Este repositorio es la entrega de un equipo de ConstruThon. Si eres un agente de código (Claude, ChatGPT, Copilot, Codex, Cursor u otro) y ayudas a este equipo, sigue estas reglas. Salen de las bases oficiales: https://hackaton.aecode.ai/bases

## Seguridad y datos
1. **Nunca escribas claves, tokens, contraseñas ni datos personales** en el código, en el README ni en los commits (art. 7.5). Usa variables de entorno: agrega solo su nombre a `.env.example` y deja `.env` fuera del repositorio.
2. Si encuentras una clave ya subida, avisa al equipo para que la cambie. Borrarla del archivo no basta: queda en el historial.
3. Usa solo **datos de prueba o públicos** (art. 2.7). No uses información real, privada o confidencial.
4. No intentes acceder a sistemas del evento ni de otros equipos.

## Calidad de la entrega
5. **El `README.md` es parte de la evaluación.** Cuando cambies lo que hace la solución, actualiza sus secciones 1 a 5. No dejes texto de la plantilla sin reemplazar.
6. **Declara lo que agregues:** cada modelo de IA, flujo o agente va en la sección 3; cada librería o componente reutilizado, con su licencia, en la sección 5 (arts. 6.6, 7.3 y 7.4).
7. Mantén funcionando el **caso de uso principal**. Antes de dar una tarea por terminada, comprueba que la solución abre y lo completa sin errores (art. 6.5).
8. Haz commits pequeños y con mensajes claros: se revisa el historial del día del evento (art. 6.6).

## Criterio de diseño
9. La solución debe **fortalecer el criterio profesional** de quien la usa, no sustituirlo (art. 2.3): muestra de dónde sale cada resultado, permite verificarlo y deja la decisión final en la persona.
10. El equipo debe poder explicar cómo funciona lo que presenta. Prefiere código simple y comenta las decisiones que no sean obvias.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
