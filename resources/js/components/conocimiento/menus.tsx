import { HanamiZona } from '@/components/hanami-zona';
import { Menu, MenuContent, MenuItem, MenuSub, MenuSubContent, MenuSubTrigger, MenuTrigger } from '@hanami/ui/menu';
import { router } from '@inertiajs/react';
import { useState, type ReactNode } from 'react';
import { DownloadIcon, FolderInputIcon, MoreHorizontalIcon, RotateCwIcon, TrashIcon } from './iconos';

import { RutaDeCarpeta, TOPE, useArbol, type Carpeta, type Documento } from './comun';
import { Cancelar, Modal } from './modal';

/**
 * Los menús «···» de un documento y de una carpeta, y la confirmación antes de borrar (borrar no se deshace).
 */
export function Confirmar({
    abierto,
    cambiar,
    titulo,
    children,
    accion,
    alConfirmar,
}: {
    abierto: boolean;
    cambiar: (abierto: boolean) => void;
    titulo: string;
    children: ReactNode;
    accion: string;
    alConfirmar: () => void;
}) {
    return (
        <Modal abierto={abierto} cambiar={cambiar} titulo={titulo} descripcion={children} ancho={420}>
            <div className="m-pie">
                <Cancelar />
                <button
                    type="button"
                    className="btn pri peligro"
                    data-agent-confirm={`${titulo} No se puede deshacer.`}
                    onClick={() => {
                        alConfirmar();
                        cambiar(false);
                    }}
                >
                    {accion}
                </button>
            </div>
        </Modal>
    );
}

export function MenuDeDocumento({
    documento,
    carpetas,
    etiqueta = 'Más acciones',
}: {
    documento: Documento;
    carpetas: Carpeta[];
    etiqueta?: string;
}) {
    const [borrar, setBorrar] = useState(false);
    const arbol = useArbol(carpetas);
    const otras = arbol.enOrden.filter((c) => c.id !== documento.carpeta_id);
    const parchar = (datos: Record<string, string | number | boolean | number[]>) =>
        router.patch(`/conocimiento/documentos/${documento.id}`, datos, { preserveScroll: true });

    return (
        <>
            <Menu>
                <MenuTrigger className="ib" aria-label={etiqueta} onClick={(e) => e.stopPropagation()}>
                    <MoreHorizontalIcon size={16} />
                </MenuTrigger>
                <HanamiZona>
                    <MenuContent className="kb-menu" align="end" onClick={(e) => e.stopPropagation()}>
                        {documento.formato !== 'escrito' && (
                            <MenuItem
                                label={`Leer otra vez «${documento.nombre}»`}
                                onSelect={() => router.post(`/conocimiento/documentos/${documento.id}/leer`, {}, { preserveScroll: true })}
                            >
                                <RotateCwIcon size={14} />
                                Leer otra vez
                            </MenuItem>
                        )}
                        {documento.archivo && (
                            <MenuItem label={`Descargar «${documento.nombre}»`} onSelect={() => window.location.assign(documento.archivo!)}>
                                <DownloadIcon size={14} />
                                Descargar el original
                            </MenuItem>
                        )}
                        {otras.length > 0 && (
                            <MenuSub>
                                <MenuSubTrigger className="kb-sub" aria-label={`Mover «${documento.nombre}» a…`}>
                                    <FolderInputIcon size={14} />
                                    Mover a…
                                </MenuSubTrigger>
                                <MenuSubContent className="kb-menu">
                                    {otras.map((c) => (
                                        <MenuItem
                                            key={c.id}
                                            label={`Mover a ${arbol
                                                .ruta(c.id)
                                                .map((x) => x.nombre)
                                                .join(' › ')}`}
                                            onSelect={() => parchar({ carpeta_id: c.id })}
                                        >
                                            <RutaDeCarpeta arbol={arbol} id={c.id} />
                                        </MenuItem>
                                    ))}
                                </MenuSubContent>
                            </MenuSub>
                        )}
                        <MenuItem className="peligro" destructive label={`Eliminar «${documento.nombre}»`} onSelect={() => setBorrar(true)}>
                            <TrashIcon size={14} />
                            Eliminar
                        </MenuItem>
                    </MenuContent>
                </HanamiZona>
            </Menu>
            <Confirmar
                abierto={borrar}
                cambiar={setBorrar}
                titulo={`¿Eliminar «${documento.nombre}»?`}
                accion="Eliminar"
                alConfirmar={() => router.delete(`/conocimiento/documentos/${documento.id}`)}
            >
                El agente deja de usarlo y se quitan de la ficha los datos que salieron de aquí sin confirmar. No se puede deshacer.
            </Confirmar>
        </>
    );
}

// Mover (arriba o dentro de otra, sin meterla en sí misma ni pasar de 3 niveles) y eliminar con lo que tiene adentro.
export function MenuDeCarpeta({
    carpeta,
    carpetas,
    etiqueta = 'Más acciones de la carpeta',
}: {
    carpeta: Carpeta;
    carpetas: Carpeta[];
    etiqueta?: string;
}) {
    const [borrar, setBorrar] = useState(false);
    const arbol = useArbol(carpetas);
    const adentro = arbol.adentro(carpeta.id);
    const documentos = arbol.suma(carpeta.id, 'documentos');
    const alto = arbol.alto(carpeta.id);
    const mover = (padreId: number | null) =>
        router.patch(`/conocimiento/carpetas/${carpeta.id}`, { padre_id: padreId }, { preserveScroll: true, preserveState: true });
    const motivo = (c: Carpeta) => (c.id === carpeta.padre_id ? 'Aquí está' : arbol.nivel(c.id) + alto > TOPE ? 'Pasaría de 3 niveles' : null);
    const destinos = arbol.enOrden.filter((c) => c.id !== carpeta.id && !adentro.some((a) => a.id === c.id));

    const queSeVa = [
        adentro.length ? (adentro.length === 1 ? `su subcarpeta «${adentro[0]!.nombre}»` : `sus ${adentro.length} subcarpetas`) : null,
        documentos ? (documentos === 1 ? 'su documento' : `sus ${documentos} documentos`) : null,
    ].filter(Boolean);

    return (
        <>
            <Menu>
                <MenuTrigger className="ib" aria-label={etiqueta} onClick={(e) => e.stopPropagation()}>
                    <MoreHorizontalIcon size={16} />
                </MenuTrigger>
                <HanamiZona>
                    <MenuContent className="kb-menu" align="end" onClick={(e) => e.stopPropagation()}>
                        <MenuSub>
                            <MenuSubTrigger className="kb-sub" aria-label={`Mover la carpeta «${carpeta.nombre}» a…`}>
                                <FolderInputIcon size={14} />
                                Mover a…
                            </MenuSubTrigger>
                            <MenuSubContent className="kb-menu ancho">
                                <MenuItem label="Mover arriba, a «Tus carpetas»" disabled={carpeta.padre_id === null} onSelect={() => mover(null)}>
                                    <span className="ruta">
                                        <b>Arriba, en «Tus carpetas»</b>
                                    </span>
                                    {carpeta.padre_id === null && <small>Aquí está</small>}
                                </MenuItem>
                                {destinos.map((c) => {
                                    const no = motivo(c);
                                    return (
                                        <MenuItem
                                            key={c.id}
                                            label={`Mover dentro de ${arbol
                                                .ruta(c.id)
                                                .map((x) => x.nombre)
                                                .join(' › ')}`}
                                            disabled={!!no}
                                            onSelect={() => mover(c.id)}
                                        >
                                            <RutaDeCarpeta arbol={arbol} id={c.id} />
                                            {no && <small>{no}</small>}
                                        </MenuItem>
                                    );
                                })}
                            </MenuSubContent>
                        </MenuSub>
                        <MenuItem className="peligro" destructive label={`Eliminar la carpeta «${carpeta.nombre}»`} onSelect={() => setBorrar(true)}>
                            <TrashIcon size={14} />
                            Eliminar la carpeta
                        </MenuItem>
                    </MenuContent>
                </HanamiZona>
            </Menu>
            <Confirmar
                abierto={borrar}
                cambiar={setBorrar}
                titulo={`¿Eliminar «${carpeta.nombre}»?`}
                accion="Eliminar"
                alConfirmar={() => router.delete(`/conocimiento/carpetas/${carpeta.id}`)}
            >
                {queSeVa.length
                    ? `Se van también ${queSeVa.join(' y ')}, y los datos de la ficha que salieron de ahí sin confirmar. No se puede deshacer.`
                    : 'Está vacía. No se puede deshacer.'}
            </Confirmar>
        </>
    );
}
