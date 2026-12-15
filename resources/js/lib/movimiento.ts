import { type Transition } from 'motion/react';

/**
 * Los valores de movimiento de la app (los mismos que --ease-salida y --ease-mueve en app.css).
 * Lo que entra tarda más que lo que se va; lo que se reacomoda, un punto medio. Nada pasa de 250 ms
 * salvo lo que cubre la pantalla.
 */
export const EASE_SALIDA = [0.23, 1, 0.32, 1] as const;
export const EASE_MUEVE = [0.77, 0, 0.175, 1] as const;

export const ENTRA: Transition = { duration: 0.22, ease: EASE_SALIDA };
export const SE_VA: Transition = { duration: 0.14, ease: EASE_SALIDA };
export const REACOMODA: Transition = { duration: 0.24, ease: EASE_SALIDA };

/** Entrada de una fila o tarjeta nueva en una lista que se actualiza sola. */
export const FILA = {
    initial: { opacity: 0, y: -6 },
    animate: { opacity: 1, y: 0, transition: ENTRA },
    exit: { opacity: 0, scale: 0.98, transition: SE_VA },
    transition: REACOMODA,
} as const;
