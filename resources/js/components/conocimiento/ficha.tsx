import { HanamiZona } from '@/components/hanami-zona';
import { SegmentedControl, SegmentedControlIndicator, SegmentedControlItem } from '@hanami/ui/segmented-control';
import { Link, router, useForm } from '@inertiajs/react';
import { useMemo, useState, type FormEvent } from 'react';
import { CheckIcon, PencilIcon, PlusIcon, SearchIcon, TrashIcon } from './iconos';

import { IconoDeFormato, Paginacion, plano, usePagina, type Campo } from './comun';

type Filtro = 'todos' | 'confirmar' | 'falta';

/**
 * La ficha del negocio: lo que el agente lee en cada respuesta. Arriba lo que falta contarle (se contesta ahí
 * mismo), después lo demás con su fuente y confianza. Editar un valor lo deja «lo dijiste tú» y confirmado:
 * la IA no lo vuelve a cambiar.
 */
export function VistaFicha({ ficha, ia }: { ficha: Campo[]; ia: boolean }) {
    const [filtro, setFiltro] = useState<Filtro>('todos');
    const [busca, setBusca] = useState('');
    const [agregando, setAgregando] = useState(false);
    const [confirmando, setConfirmando] = useState(false);
    const faltan = ficha.filter((c) => c.valor === null);
    const porConfirmar = ficha.filter((c) => c.valor !== null && !c.confirmado);

    const lista = useMemo(() => {
        const base = filtro === 'falta' ? faltan : filtro === 'confirmar' ? porConfirmar : ficha;
        const q = plano(busca.trim());
        return q ? base.filter((c) => plano(`${c.etiqueta} ${c.valor ?? ''}`).includes(q)) : base;
    }, [ficha, filtro, busca, faltan, porConfirmar]);
    const p = usePagina(lista);

    return (
        <>
            <header className="cab">
                <div className="txt">
                    <h1>Ficha del negocio</h1>
                </div>
                <div className="acciones">
                    {porConfirmar.length > 0 && (
                        <button
                            type="button"
                            className="btn"
                            disabled={confirmando}
                            onClick={() =>
                                router.post(
                                    '/conocimiento/ficha/confirmar',
                                    {},
                                    { preserveScroll: true, onStart: () => setConfirmando(true), onFinish: () => setConfirmando(false) },
                                )
                            }
                        >
                            <CheckIcon size={14} />
                            Confirmar todos ({porConfirmar.length})
                        </button>
                    )}
                    <button type="button" className="btn" onClick={() => setAgregando(true)}>
                        <PlusIcon size={14} />
                        Agregar dato
                    </button>
                </div>
            </header>
            <div className="cuerpo">
                <section className="bloque" aria-label="Datos de la ficha">
                    <div className="bloque-cab flex-wrap">
                        <HanamiZona>
                            <SegmentedControl aria-label="Filtrar la ficha" value={filtro} onValueChange={(v) => v && setFiltro(v as Filtro)}>
                                <SegmentedControlIndicator />
                                {(
                                    [
                                        ['todos', 'Todos', ficha.length],
                                        ['confirmar', 'Por confirmar', porConfirmar.length],
                                        ['falta', 'Te falta contarle', faltan.length],
                                    ] as const
                                ).map(([valor, texto, n]) => (
                                    <SegmentedControlItem key={valor} value={valor} className="gap-1.5">
                                        {texto} <span className="text-muted-foreground tabular-nums">{n}</span>
                                    </SegmentedControlItem>
                                ))}
                            </SegmentedControl>
                        </HanamiZona>
                        <span className="flex-1" />
                        <label className="buscador">
                            <SearchIcon size={14} />
                            <input
                                type="search"
                                placeholder="Buscar dato"
                                aria-label="Buscar dato"
                                value={busca}
                                onChange={(e) => setBusca(e.target.value)}
                            />
                        </label>
                    </div>
                    {agregando && <AgregarDato cerrar={() => setAgregando(false)} />}
                    {lista.length ? (
                        <table className="tabla">
                            <thead>
                                <tr>
                                    <th>Dato</th>
                                    <th style={{ width: '100%' }}>Lo que sabe</th>
                                    <th className="ocultar-m">De dónde</th>
                                    <th className="ocultar-m">Confianza</th>
                                    <th className="der">
                                        <span className="sr-only">Confirmar</span>
                                    </th>
                                </tr>
                            </thead>
                            <tbody>
                                {p.filas.map((c) => (
                                    <FilaDeFicha key={c.id} campo={c} />
                                ))}
                            </tbody>
                        </table>
                    ) : (
                        <p className="text-muted-foreground py-6 text-center text-sm">
                            {busca
                                ? 'Ningún dato calza con lo que buscas.'
                                : filtro === 'falta'
                                  ? 'No le falta nada: la ficha está completa.'
                                  : filtro === 'confirmar'
                                    ? 'No hay datos por confirmar.'
                                    : ia
                                      ? 'Todavía no hay datos. Añade un documento y la IA los saca de ahí, o agrégalos tú.'
                                      : 'Todavía no hay datos. Agrégalos tú, o conecta la IA para que los saque de tus documentos.'}
                        </p>
                    )}
                    <Paginacion p={p} que={['dato', 'datos']} />
                </section>
            </div>
        </>
    );
}

function FilaDeFicha({ campo }: { campo: Campo }) {
    const [editando, setEditando] = useState(campo.valor === null);
    const form = useForm({ valor: campo.valor ?? '' });
    const guardar = (e: FormEvent) => {
        e.preventDefault();
        form.patch(`/conocimiento/ficha/${campo.id}`, { preserveScroll: true, onSuccess: () => setEditando(!form.data.valor.trim()) });
    };
    const borrar = () => router.delete(`/conocimiento/ficha/${campo.id}`, { preserveScroll: true });

    if (editando) {
        return (
            <tr>
                <td>
                    <span className="con-punto">
                        {campo.valor === null && <i className="pt amarillo" title="Te falta contarle" />}
                        {campo.etiqueta}
                    </span>
                </td>
                <td className="v" colSpan={3}>
                    <form className="resp" onSubmit={guardar}>
                        <input
                            className="inp"
                            value={form.data.valor}
                            onChange={(e) => form.setData('valor', e.target.value)}
                            placeholder={campo.valor === null ? `Cuéntale a tu agente: ${campo.etiqueta.toLowerCase()}` : undefined}
                            aria-label={campo.etiqueta}
                            aria-invalid={!!form.errors.valor}
                            autoFocus={campo.valor !== null}
                            onKeyDown={(e) => e.key === 'Escape' && campo.valor !== null && setEditando(false)}
                        />
                        <button className="btn chico" disabled={form.processing || (!form.data.valor.trim() && campo.valor === null)}>
                            Guardar
                        </button>
                        {campo.valor !== null && (
                            <button type="button" className="btn chico quieto" onClick={() => setEditando(false)}>
                                Cancelar
                            </button>
                        )}
                    </form>
                    {form.errors.valor && <small className="msg-error mt-1">{form.errors.valor}</small>}
                </td>
                <td className="der">
                    {campo.valor === null && (
                        <button type="button" className="ib" aria-label={`Quitar «${campo.etiqueta}» de la ficha`} onClick={borrar}>
                            <TrashIcon size={14} />
                        </button>
                    )}
                </td>
            </tr>
        );
    }

    return (
        <tr>
            <td>{campo.etiqueta}</td>
            <td className="v">
                <button type="button" className="valor-editable" onClick={() => setEditando(true)} title="Editar">
                    {campo.valor}
                </button>
            </td>
            <td className="ocultar-m">
                {campo.fuente ? (
                    <Link href={`/conocimiento?documento=${campo.fuente.id}`} className="fuente-chip">
                        <IconoDeFormato formato={campo.fuente.formato} url={campo.fuente.url} size={14} />
                        <span>{campo.fuente.nombre}</span>
                    </Link>
                ) : (
                    <span className="fuente-chip">
                        <PencilIcon size={14} />
                        <span>Lo dijiste tú</span>
                    </span>
                )}
            </td>
            <td className="ocultar-m">
                <span className="conf">
                    <i className={campo.confianza === 'alta' ? 'pt ok' : 'pt amarillo'} />
                    {campo.confianza === 'alta' ? 'Alta' : campo.confianza === 'media' ? 'Media' : 'Baja'}
                </span>
            </td>
            <td className="der">
                {campo.confirmado ? (
                    <span className="confirmado">
                        <CheckIcon size={14} />
                        Confirmado
                    </span>
                ) : (
                    <button
                        type="button"
                        className="confirmar"
                        onClick={() => router.patch(`/conocimiento/ficha/${campo.id}`, { confirmado: true }, { preserveScroll: true })}
                    >
                        Confirmar
                    </button>
                )}
            </td>
        </tr>
    );
}

function AgregarDato({ cerrar }: { cerrar: () => void }) {
    const form = useForm({ etiqueta: '', valor: '' });
    return (
        <form
            className="banda"
            onSubmit={(e) => {
                e.preventDefault();
                form.post('/conocimiento/ficha', { preserveScroll: true, onSuccess: cerrar });
            }}
        >
            <input
                className="inp"
                style={{ maxWidth: 220 }}
                placeholder="Dato (ej.: Formas de pago)"
                value={form.data.etiqueta}
                onChange={(e) => form.setData('etiqueta', e.target.value)}
                aria-label="Nombre del dato"
                aria-invalid={!!form.errors.etiqueta}
                autoFocus
            />
            <input
                className="inp"
                style={{ flex: 1, minWidth: 200 }}
                placeholder="Lo que tiene que saber"
                value={form.data.valor}
                onChange={(e) => form.setData('valor', e.target.value)}
                aria-label="Valor del dato"
            />
            <button className="btn pri" disabled={form.processing || !form.data.etiqueta.trim()}>
                Agregar
            </button>
            <button type="button" className="btn quieto" onClick={cerrar}>
                Cancelar
            </button>
            {form.errors.etiqueta && <small className="msg-error basis-full">{form.errors.etiqueta}</small>}
        </form>
    );
}
