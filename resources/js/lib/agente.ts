// El puente del agente (window.agent) y su barra, sólo en desarrollo. app.tsx lo carga antes de montar la app para
// que el puente oiga a cada componente al montarse.
import { createAgent, registerTools } from '@hanami/ui/agent';
import { createHistory } from '@hanami/ui/history';

// Lo marcado con data-agent-confirm le pregunta a la persona.
export const agent = createAgent({
    allow: (step) => (step.confirm ? window.confirm(`El agente quiere: ${step.confirm}`) : true),
});

export const historial = createHistory(agent);

declare global {
    interface Window {
        agent: typeof agent;
        historial: typeof historial;
    }
}

window.agent = agent;
window.historial = historial;

// WebMCP: snapshot, query y act como herramientas del sitio para el agente del navegador. Donde el navegador no lo
// soporta no hace nada. Ese agente no es nuestro: cambiar valores pasa, apretar un botón se pregunta antes.
const quitarHerramientas = registerTools(agent, {
    allow: (step) =>
        step.action !== 'press' || window.confirm(`El agente del navegador quiere apretar «${String(step.args[0] ?? step.ref)}». ¿Lo dejas?`),
});
import.meta.hot?.dispose(quitarHerramientas);

export { AgenteDevtools } from '@hanami/devtools';
