import { HanamiZona } from '@/components/hanami-zona';
import { SegmentedControl, SegmentedControlIndicator, SegmentedControlItem } from '@hanami/ui/segmented-control';
import { useForm } from '@inertiajs/react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { CloudUploadIcon, GlobeIcon, PencilIcon, UploadIcon, XIcon } from './iconos';

import { IconoDeFormato, peso, useArbol, type Carpeta, type Formato } from './comun';
import { Cancelar, Modal } from './modal';

export type TipoNuevo = 'escrito' | 'archivo' | 'link';

const FORMATO_DE: Record<string, Formato> = { pdf: 'pdf', docx: 'word', xlsx: 'excel' };

// Cuántos archivos se suben de una vez (`ConocimientoController::TOPE_ARCHIVOS`).
const TOPE = 10;

/**
 * «Añadir documento» : escribir (sólo el título; el texto va en el editor), subir uno o
 * varios archivos o pegar un link, y en qué carpeta. Se cierra con Escape o al hacer clic afuera. `POST /conocimiento/documentos`.
 */
export function AnadirDocumento({
    abierto,
    cambiar,
    tipoInicial,
    carpetas,
    carpetaId,
}: {
    abierto: boolean;
    cambiar: (abierto: boolean) => void;
    tipoInicial: TipoNuevo;
    carpetas: Carpeta[];
    carpetaId: number | null;
}) {
    const form = useForm<{ tipo: TipoNuevo; carpeta_id: string; carpeta_nueva: string; nombre: string; url: string; archivos: File[] }>({
        tipo: tipoInicial,
        carpeta_id: carpetaId ? String(carpetaId) : String(carpetas[0]?.id ?? ''),
        carpeta_nueva: '',
        nombre: '',
        url: '',
        archivos: [],
    });
    const [encima, setEncima] = useState(false);
    const arbol = useArbol(carpetas);
    const archivoRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        if (!abierto) return;
        form.setData({
            tipo: tipoInicial,
            carpeta_id: carpetaId ? String(carpetaId) : arbol.enOrden.length ? String(arbol.enOrden[0]!.id) : '',
            carpeta_nueva: '',
            nombre: '',
            url: '',
            archivos: [],
        });
        form.clearErrors();
        // Sólo al abrir: lo demás lo cambia la persona.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [abierto]);

    const enviar = (e: FormEvent) => {
        e.preventDefault();
        form.transform((d) => ({
            tipo: d.tipo,
            carpeta_id: d.carpeta_id === 'nueva' || d.carpeta_id === '' ? null : Number(d.carpeta_id),
            carpeta_nueva: d.carpeta_id === 'nueva' ? d.carpeta_nueva : null,
            nombre: d.nombre || null,
            url: d.tipo === 'link' ? d.url : null,
            archivos: d.tipo === 'archivo' ? d.archivos : [],
        }));
        form.post('/conocimiento/documentos', { onSuccess: () => cambiar(false) });
    };

    // Suma a los que ya eligió, sin repetir el mismo nombre.
    const elegir = (nuevos: FileList | null | undefined) => {
        if (!nuevos?.length) return;
        const nombres = new Set(form.data.archivos.map((a) => a.name));
        form.setData('archivos', [...form.data.archivos, ...Array.from(nuevos).filter((a) => !nombres.has(a.name))].slice(0, TOPE));
        if (archivoRef.current) archivoRef.current.value = '';
    };
    const quitar = (i: number) =>
        form.setData(
            'archivos',
            form.data.archivos.filter((_, j) => j !== i),
        );
    const extension = (a: File) => a.name.split('.').pop()?.toLowerCase() ?? '';
    // Los errores de cada archivo llegan como `archivos.0`, `archivos.1`…
    const errores = form.errors as Record<string, string | undefined>;
    const errorDeArchivos =
        errores.archivos ??
        Object.keys(errores)
            .filter((k) => k.startsWith('archivos.'))
            .map((k) => errores[k])[0];

    return (
        <Modal abierto={abierto} cambiar={cambiar} titulo="Añadir documento">
            <form onSubmit={enviar}>
                <div className="m-cuerpo">
                    <HanamiZona>
                        <SegmentedControl
                            aria-label="Tipo de documento"
                            value={form.data.tipo}
                            onValueChange={(v) => v && form.setData('tipo', v as TipoNuevo)}
                            className="w-full"
                        >
                            <SegmentedControlIndicator />
                            {(
                                [
                                    ['escrito', 'Escribir', PencilIcon],
                                    ['archivo', 'Subir archivo', UploadIcon],
                                    ['link', 'Link web', GlobeIcon],
                                ] as const
                            ).map(([valor, texto, Icono]) => (
                                <SegmentedControlItem key={valor} value={valor} className="flex-1 gap-1.5">
                                    <Icono size={14} />
                                    {texto}
                                </SegmentedControlItem>
                            ))}
                        </SegmentedControl>
                    </HanamiZona>

                    {form.data.tipo === 'escrito' && (
                        <label className="campo-f">
                            <span>Título</span>
                            <input
                                className="inp"
                                placeholder="Ej.: Política de cancelación"
                                value={form.data.nombre}
                                onChange={(e) => form.setData('nombre', e.target.value)}
                                aria-invalid={!!form.errors.nombre}
                                autoFocus
                            />
                            {form.errors.nombre && <small className="msg-error">{form.errors.nombre}</small>}
                        </label>
                    )}

                    {form.data.tipo === 'archivo' && (
                        <>
                            {form.data.archivos.map((a, i) => (
                                <div key={a.name} className="subiendo">
                                    <span className="text-muted-foreground">
                                        <IconoDeFormato formato={FORMATO_DE[extension(a)] ?? 'texto'} size={16} />
                                    </span>
                                    <span className="t">
                                        <b>{a.name}</b>
                                        <small>{form.progress ? `Subiendo ${form.progress.percentage ?? 0} %` : peso(a.size)}</small>
                                        {form.progress && (
                                            <div className="barra-p">
                                                <i style={{ width: `${form.progress.percentage ?? 0}%` }} />
                                            </div>
                                        )}
                                    </span>
                                    <button type="button" className="ib" aria-label="Quitar" onClick={() => quitar(i)} disabled={form.processing}>
                                        <XIcon size={14} />
                                    </button>
                                </div>
                            ))}
                            {form.data.archivos.length < TOPE && (
                                <label
                                    className={encima ? 'soltar encima' : 'soltar'}
                                    onDragOver={(e) => {
                                        e.preventDefault();
                                        setEncima(true);
                                    }}
                                    onDragLeave={() => setEncima(false)}
                                    onDrop={(e) => {
                                        e.preventDefault();
                                        setEncima(false);
                                        elegir(e.dataTransfer.files);
                                    }}
                                >
                                    <CloudUploadIcon size={20} />
                                    <b>
                                        {form.data.archivos.length
                                            ? 'Suma otro archivo'
                                            : `Arrastra hasta ${TOPE} PDF, Word, Excel o textos de hasta 20 MB cada uno, o búscalos en tu equipo`}
                                    </b>
                                    <input
                                        ref={archivoRef}
                                        type="file"
                                        multiple
                                        accept=".pdf,.docx,.xlsx,.txt,.csv,.md"
                                        className="sr-only"
                                        onChange={(e) => elegir(e.target.files)}
                                    />
                                </label>
                            )}
                        </>
                    )}
                    {form.data.tipo === 'archivo' && errorDeArchivos && <small className="msg-error">{errorDeArchivos}</small>}

                    {form.data.tipo === 'link' && (
                        <label className="campo-f">
                            <span>Link de una página (se lee sólo esa)</span>
                            <input
                                className="inp"
                                type="url"
                                placeholder="https://www.tunegocio.cl/preguntas"
                                value={form.data.url}
                                onChange={(e) => form.setData('url', e.target.value)}
                                aria-invalid={!!form.errors.url}
                                autoFocus
                            />
                            {form.errors.url && <small className="msg-error">{form.errors.url}</small>}
                        </label>
                    )}

                    <label className="campo-f">
                        <span>Carpeta</span>
                        <select className="inp" value={form.data.carpeta_id} onChange={(e) => form.setData('carpeta_id', e.target.value)}>
                            {/* Sin carpetas, va a «General», que se crea sola. */}
                            {!arbol.enOrden.length && <option value="">General</option>}
                            {arbol.enOrden.map((c) => (
                                <option key={c.id} value={c.id}>
                                    {arbol
                                        .ruta(c.id)
                                        .map((x) => x.nombre)
                                        .join(' › ')}
                                </option>
                            ))}
                            <option value="nueva">Nueva carpeta…</option>
                        </select>
                    </label>
                    {form.data.carpeta_id === 'nueva' && (
                        <label className="campo-f">
                            <span>Nombre de la carpeta nueva</span>
                            <input
                                className="inp"
                                placeholder="Ej.: Políticas y reservas"
                                value={form.data.carpeta_nueva}
                                onChange={(e) => form.setData('carpeta_nueva', e.target.value)}
                            />
                        </label>
                    )}
                </div>
                <div className="m-pie">
                    <Cancelar />
                    <button
                        type="submit"
                        className="btn pri"
                        disabled={
                            form.processing ||
                            (form.data.tipo === 'escrito' && !form.data.nombre.trim()) ||
                            (form.data.tipo === 'archivo' && !form.data.archivos.length) ||
                            (form.data.tipo === 'link' && !form.data.url.trim()) ||
                            (form.data.carpeta_id === 'nueva' && !form.data.carpeta_nueva.trim())
                        }
                    >
                        {form.processing
                            ? 'Añadiendo…'
                            : form.data.tipo === 'archivo' && form.data.archivos.length > 1
                              ? `Añadir ${form.data.archivos.length}`
                              : 'Añadir'}
                    </button>
                </div>
            </form>
        </Modal>
    );
}
