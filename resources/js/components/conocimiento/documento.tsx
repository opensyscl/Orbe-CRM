import { Link, router } from '@inertiajs/react';
import { useEffect, useRef, useState } from 'react';
import { ArrowLeftIcon, DownloadIcon, ExternalLinkIcon, LoaderCircleIcon, RotateCwIcon } from './iconos';

import { cuando, IconoDeFormato, NOMBRE_DEL_FORMATO, peso, type Carpeta, type DocumentoAbierto } from './comun';
import { MenuDeDocumento } from './menus';

type Guardado = 'guardado' | 'guardando' | 'error';

/**
 * Un documento abierto: a la izquierda la hoja (lo escrito se edita y se guarda solo; de un archivo o una página,
 * el texto que se sacó) y a la derecha lo que la IA sacó de aquí para la ficha y lo que no deja pasar.
 */
export function VistaDocumento({ documento, carpeta, carpetas }: { documento: DocumentoAbierto; carpeta: Carpeta | null; carpetas: Carpeta[] }) {
    const escrito = documento.formato === 'escrito';
    const [texto, setTexto] = useState(documento.contenido ?? '');
    const [titulo, setTitulo] = useState(documento.nombre);
    const [guardado, setGuardado] = useState<Guardado>('guardado');
    const [guardadoAt, setGuardadoAt] = useState(documento.actualizado_at);
    const espera = useRef<ReturnType<typeof setTimeout>>(undefined);
    const ultimo = useRef(documento.contenido ?? '');

    const guardar = (datos: Record<string, string>) => {
        setGuardado('guardando');
        router.patch(`/conocimiento/documentos/${documento.id}`, datos, {
            preserveScroll: true,
            preserveState: true,
            onSuccess: () => {
                setGuardado('guardado');
                setGuardadoAt(new Date().toISOString());
            },
            onError: () => setGuardado('error'),
        });
    };

    // Se guarda un momento después de dejar de escribir.
    useEffect(() => {
        if (!escrito || texto === ultimo.current) return;
        clearTimeout(espera.current);
        espera.current = setTimeout(() => {
            ultimo.current = texto;
            guardar({ contenido: texto });
        }, 900);
        return () => clearTimeout(espera.current);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [texto]);

    const leyendo = documento.estado === 'pendiente';

    return (
        <div className="docu">
            <div className="editor">
                <div className="barra-sup">
                    <Link href={carpeta ? `/conocimiento?carpeta=${carpeta.id}` : '/conocimiento'} className="volver">
                        <ArrowLeftIcon size={14} />
                        {carpeta?.nombre ?? 'Resumen'}
                    </Link>
                    <span className="guardado" role="status">
                        {guardado === 'guardando' ? (
                            <>
                                <span className="gira">
                                    <LoaderCircleIcon size={14} />
                                </span>
                                Guardando…
                            </>
                        ) : guardado === 'error' ? (
                            <>
                                <i className="pt alerta" />
                                No se guardó. Revisa tu conexión.
                            </>
                        ) : (
                            <>
                                <i className="pt ok" />
                                Guardado {cuando(guardadoAt)}
                            </>
                        )}
                    </span>
                    <MenuDeDocumento documento={documento} carpetas={carpetas} etiqueta="Más acciones del documento" />
                </div>
                <div className="hoja">
                    <input
                        className="titulo-doc"
                        value={titulo}
                        onChange={(e) => setTitulo(e.target.value)}
                        onBlur={() => titulo.trim() && titulo.trim() !== documento.nombre && guardar({ nombre: titulo.trim() })}
                        onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
                        aria-label="Título del documento"
                    />
                    <div className="meta">
                        <span>
                            {escrito
                                ? `Escrito${documento.autor ? ` por ${documento.autor.split(' ')[0]}` : ''}`
                                : NOMBRE_DEL_FORMATO[documento.formato]}
                        </span>
                        {carpeta && <span>En «{carpeta.nombre}»</span>}
                    </div>

                    {!escrito && (
                        <div className="origen">
                            <IconoDeFormato formato={documento.formato} url={documento.url} size={16} />
                            <span className="t">
                                {documento.url ??
                                    `${NOMBRE_DEL_FORMATO[documento.formato]}${peso(documento.bytes) ? `, ${peso(documento.bytes)}` : ''}`}
                            </span>
                            {documento.url && (
                                <a className="ib" href={documento.url} target="_blank" rel="noreferrer" aria-label="Abrir la página">
                                    <ExternalLinkIcon size={14} />
                                </a>
                            )}
                            {documento.archivo && (
                                <a className="ib" href={documento.archivo} download aria-label="Descargar el original">
                                    <DownloadIcon size={14} />
                                </a>
                            )}
                        </div>
                    )}

                    {escrito ? (
                        <textarea
                            className="texto"
                            value={texto}
                            onChange={(e) => setTexto(e.target.value)}
                            placeholder={
                                'Escribe aquí lo que tu agente tiene que saber. Por ejemplo:\n\n¿Desde cuántas personas atienden?\nDesde 30 personas.'
                            }
                            aria-label="Contenido del documento"
                            autoFocus={!texto}
                        />
                    ) : documento.contenido ? (
                        <div className="leido">{documento.contenido}</div>
                    ) : (
                        <p className="text-muted-foreground text-sm">{leyendo ? 'Leyendo el documento…' : 'Todavía no hay texto que mostrar.'}</p>
                    )}
                </div>
            </div>

            <aside className="saco" aria-labelledby="kb-saco">
                <div className="l1">
                    <h2 id="kb-saco">Qué sacó la IA de aquí</h2>
                    {leyendo ? (
                        <small>
                            <span className="gira">
                                <LoaderCircleIcon size={12} />
                            </span>
                            Leyendo
                        </small>
                    ) : (
                        documento.estado === 'procesada' && (
                            <small>{documento.campos.length === 1 ? '1 dato' : `${documento.campos.length} datos`}</small>
                        )
                    )}
                </div>
                {leyendo && (
                    <p>
                        {escrito
                            ? 'Leyendo lo que cambiaste. El agente ya usa el texto nuevo; la ficha se pone al día en un momento.'
                            : 'Leyendo el documento. Tarda unos segundos.'}
                    </p>
                )}
                {documento.estado === 'fallida' && (
                    <div className="dato-s">
                        <div className="k">
                            <i className="pt alerta" />
                            <b className="text-foreground font-normal">No pudimos leerlo</b>
                        </div>
                        <div className="v">{documento.error}</div>
                        <div className="pie-d">
                            {documento.contenido ? 'El agente usa lo último que se leyó.' : 'El agente todavía no lo usa.'}
                            <button
                                type="button"
                                className="lnk"
                                onClick={() => router.post(`/conocimiento/documentos/${documento.id}/leer`, {}, { preserveScroll: true })}
                            >
                                <RotateCwIcon size={12} />
                                Leer otra vez
                            </button>
                        </div>
                    </div>
                )}
                {!leyendo && documento.estado === 'procesada' && documento.campos.length === 0 && documento.descartados.length === 0 && (
                    <p>
                        {escrito && !texto.trim()
                            ? 'Cuando escribas, la IA saca de aquí los datos para la ficha.'
                            : 'No encontró datos para la ficha. El agente igual usa el texto para contestar.'}
                    </p>
                )}
                {documento.campos.map((c) => (
                    <div className="dato-s" key={c.id}>
                        <div className="k">
                            {c.etiqueta}
                            {!c.confirmado && <span className="tinta">Por confirmar</span>}
                        </div>
                        <div className="v">{c.valor}</div>
                        <div className="pie-d">
                            <span className="conf">
                                <i className={c.confianza === 'alta' ? 'pt ok' : 'pt amarillo'} />
                                {c.confianza === 'alta' ? 'Alta' : c.confianza === 'media' ? 'Media' : 'Baja'}
                            </span>
                            {c.confirmado ? (
                                <Link href="/conocimiento?vista=ficha" className="lnk">
                                    Ver en la ficha
                                </Link>
                            ) : (
                                <button
                                    type="button"
                                    className="lnk"
                                    onClick={() =>
                                        router.patch(
                                            `/conocimiento/ficha/${c.id}`,
                                            { confirmado: true },
                                            { preserveScroll: true, preserveState: true },
                                        )
                                    }
                                >
                                    Confirmar
                                </button>
                            )}
                        </div>
                    </div>
                ))}
                {documento.descartados.length > 0 && (
                    <>
                        <div className="sec-cab">
                            <h3>No lo usa</h3>
                        </div>
                        {documento.descartados.map((d, i) => (
                            <div className="dato-s" key={i}>
                                <div className="k">
                                    <i className="pt alerta" />
                                    {d.etiqueta}
                                </div>
                                <div className="v">
                                    Aquí dice «{d.valor}». {d.motivo}
                                </div>
                            </div>
                        ))}
                    </>
                )}
            </aside>
        </div>
    );
}
