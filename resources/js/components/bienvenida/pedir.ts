const xsrf = () => decodeURIComponent(document.cookie.match(/(?:^|; )XSRF-TOKEN=([^;]*)/)?.[1] ?? '');

/** POST con JSON a las rutas de la bienvenida. Si falla, lanza el primer error de validación o uno genérico. */
export async function pedir<T>(url: string, cuerpo: Record<string, unknown> = {}): Promise<T> {
    const r = await fetch(url, {
        method: 'POST',
        credentials: 'same-origin',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json', 'X-XSRF-TOKEN': xsrf(), 'X-Requested-With': 'XMLHttpRequest' },
        body: JSON.stringify(cuerpo),
    });
    if (!r.ok) {
        const e = (await r.json().catch(() => null)) as { message?: string; errors?: Record<string, string[]> } | null;
        throw new Error(Object.values(e?.errors ?? {})[0]?.[0] ?? e?.message ?? 'No se pudo conectar. Inténtalo de nuevo.');
    }
    return r.json() as Promise<T>;
}

export type Preparado = { nombre: string | null; sugerencias: string[]; tono: string; leido: boolean; ia: boolean };
