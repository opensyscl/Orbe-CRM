import {
    ArrowRightIcon,
    ChevronDownIcon,
    FileTextIcon,
    FolderIcon,
    FolderOpenIcon,
    FolderPlusIcon,
    GlobeIcon,
    LayoutDashboardIcon,
    PencilIcon,
    PlusIcon,
    SearchIcon,
    UploadIcon,
} from '@/components/conocimiento/iconos';
import { Head, Link, router, usePoll } from '@inertiajs/react';
import { FolderIcon as CarpetaGrande, FolderPlusIcon as CarpetaMasGrande } from 'kubai-icons-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';

import { AnadirDocumento, type TipoNuevo } from '@/components/conocimiento/anadir-documento';
import {
    cuando,
    EstadoDeLectura,
    IconoDeFormato,
    NOMBRE_DEL_FORMATO,
    Paginacion,
    peso,
    plano,
    TOPE,
    useArbol,
    usePagina,
    type Arbol,
    type Campo,
    type Carpeta,
    type Documento,
    type DocumentoAbierto,
} from '@/components/conocimiento/comun';
import '@/components/conocimiento/conocimiento.css';
import { VistaDocumento } from '@/components/conocimiento/documento';
import { VistaFicha } from '@/components/conocimiento/ficha';
import { MenuDeCarpeta, MenuDeDocumento } from '@/components/conocimiento/menus';
import { Cancelar, Modal } from '@/components/conocimiento/modal';
import AppLayout from '@/layouts/app-layout';

/**
 * Conocimiento (`ConocimientoController`, igual al de wasin-lite): lo que sabe el agente IA. A la izquierda las herramientas (Resumen y la ficha del negocio) y las carpetas; a la derecha la vista
 * de la URL: `?vista=ficha`, `?carpeta=id` o `?documento=id`. Mientras algo se está leyendo, la página se refresca sola.
 */
interface Props {
    vista: 'resumen' | 'carpeta' | 'documento' | 'ficha';
    ia: boolean;
    carpetas: Carpeta[];
    documentos: Documento[];
    documento: DocumentoAbierto | null;
    carpetaId: number | null;
    ficha: Campo[];
}

export default function Conocimiento(props: Props) {
    const { vista, ia, carpetas, carpetaId, documento, documentos, ficha } = props;
    const [modal, setModal] = useState<TipoNuevo | null>(null);
    const [ultimoTipo, setUltimoTipo] = useState<TipoNuevo>('escrito');
    const carpeta = carpetas.find((c) => c.id === carpetaId) ?? null;
    const faltan = ficha.filter((c) => c.valor === null);

    const abrir = (tipo: TipoNuevo = 'escrito') => {
        setUltimoTipo(tipo);
        setModal(tipo);
    };

    // Mientras la IA lee algo, se pide de nuevo cada 3 s.
    const leyendo = carpetas.some((c) => c.leyendo > 0) || documento?.estado === 'pendiente';
    const { start, stop } = usePoll(3000, { only: ['carpetas', 'documentos', 'documento', 'ficha'] }, { autoStart: false });
    useEffect(() => {
        if (leyendo) start();
        else stop();
        return stop;
    }, [leyendo, start, stop]);

    return (
        <AppLayout>
            <Head title="Conocimiento" />
            <div className="h-full">
                <div className="kb">
                    <Panel vista={vista} carpetas={carpetas} carpetaId={carpetaId} faltan={faltan.length} />
                    <section className="kb-main" aria-live="polite">
                        {vista === 'documento' && documento ? (
                            <VistaDocumento key={documento.id} documento={documento} carpeta={carpeta} carpetas={carpetas} />
                        ) : vista === 'carpeta' && carpeta ? (
                            <VistaCarpeta key={carpeta.id} carpeta={carpeta} carpetas={carpetas} documentos={documentos} abrir={abrir} />
                        ) : vista === 'ficha' ? (
                            <VistaFicha ficha={ficha} ia={ia} />
                        ) : (
                            <Resumen carpetas={carpetas} faltan={faltan} abrir={abrir} ia={ia} />
                        )}
                    </section>
                </div>
                <AnadirDocumento
                    abierto={modal !== null}
                    cambiar={(a) => !a && setModal(null)}
                    tipoInicial={modal ?? ultimoTipo}
                    carpetas={carpetas}
                    carpetaId={carpetaId}
                />
            </div>
        </AppLayout>
    );
}

function Panel({ vista, carpetas, carpetaId, faltan }: { vista: Props['vista']; carpetas: Carpeta[]; carpetaId: number | null; faltan: number }) {
    const arbol = useArbol(carpetas);
    const [busca, setBusca] = useState('');
    const [nueva, setNueva] = useState<string | null>(null);
    // Abiertas: las de la ruta de la carpeta que se está viendo; los chevrones abren y cierran las demás.
    const [abiertas, setAbiertas] = useState<Set<number>>(() => new Set(carpetaId ? arbol.ruta(carpetaId).map((c) => c.id) : []));
    useEffect(() => {
        if (carpetaId) setAbiertas((a) => new Set([...a, ...arbol.ruta(carpetaId).map((c) => c.id)]));
    }, [carpetaId, arbol]);
    const lista = useMemo(() => {
        const q = plano(busca.trim());
        return q ? arbol.enOrden.filter((c) => plano(c.nombre).includes(q)) : null;
    }, [arbol, busca]);

    const crear = () => {
        if (!nueva?.trim()) return setNueva(null);
        router.post('/conocimiento/carpetas', { nombre: nueva.trim() }, { onSuccess: () => setNueva(null) });
    };
    const alternar = (id: number) =>
        setAbiertas((a) => {
            const b = new Set(a);
            if (b.has(id)) b.delete(id);
            else b.add(id);
            return b;
        });
    const actual = (id: number) => ((vista === 'carpeta' || vista === 'documento') && carpetaId === id ? 'page' : undefined);

    const rama = (c: Carpeta, n: number) => {
        const hijas = arbol.hijas(c.id);
        const abierta = abiertas.has(c.id);
        return (
            <li key={c.id}>
                <div className="rama" style={{ '--n': n } as React.CSSProperties}>
                    {hijas.length > 0 && (
                        <button
                            type="button"
                            className="chev"
                            aria-expanded={abierta}
                            aria-controls={`kb-ar-${c.id}`}
                            aria-label={`Subcarpetas de ${c.nombre}`}
                            onClick={() => alternar(c.id)}
                        >
                            <ChevronDownIcon size={12} />
                        </button>
                    )}
                    <Link href={`/conocimiento?carpeta=${c.id}`} className="nv" aria-current={actual(c.id)}>
                        {carpetaId === c.id ? <FolderOpenIcon size={16} /> : <FolderIcon size={16} />}
                        <span className="n">{c.nombre}</span>
                        <span className="c">{arbol.suma(c.id, 'documentos')}</span>
                    </Link>
                </div>
                {hijas.length > 0 && abierta && <ul id={`kb-ar-${c.id}`}>{hijas.map((h) => rama(h, n + 1))}</ul>}
            </li>
        );
    };

    return (
        <aside className="kb-nav" aria-label="Conocimiento">
            <div className="scroll">
                <div className="titulo">
                    <img src="/image/iconos/conocimiento.svg" alt="" />
                    Conocimiento
                </div>
                <Link href="/conocimiento" className="nv" aria-current={vista === 'resumen' ? 'page' : undefined}>
                    <LayoutDashboardIcon size={16} />
                    <span className="n">Resumen</span>
                </Link>
                <Link href="/conocimiento?vista=ficha" className="nv" aria-current={vista === 'ficha' ? 'page' : undefined}>
                    <FileTextIcon size={16} />
                    <span className="n">Ficha del negocio</span>
                    {faltan > 0 && (
                        <span className="badge-f" title={`Te falta contarle ${faltan} ${faltan === 1 ? 'dato' : 'datos'}`}>
                            {faltan}
                        </span>
                    )}
                </Link>

                <div className="rot">
                    Carpetas
                    <span className="esp" />
                    <button type="button" className="mini" aria-label="Nueva carpeta" onClick={() => setNueva('')}>
                        <PlusIcon size={14} />
                    </button>
                </div>
                {nueva !== null && (
                    <form
                        className="nueva-carpeta"
                        onSubmit={(e) => {
                            e.preventDefault();
                            crear();
                        }}
                    >
                        <input
                            className="inp"
                            placeholder="Nombre de la carpeta"
                            value={nueva}
                            onChange={(e) => setNueva(e.target.value)}
                            onBlur={crear}
                            onKeyDown={(e) => e.key === 'Escape' && setNueva(null)}
                            aria-label="Nombre de la carpeta nueva"
                            autoFocus
                        />
                    </form>
                )}
                {carpetas.length > 6 && (
                    <label className="buscador">
                        <SearchIcon size={14} />
                        <input
                            type="search"
                            placeholder="Buscar carpeta"
                            aria-label="Buscar carpeta"
                            value={busca}
                            onChange={(e) => setBusca(e.target.value)}
                        />
                    </label>
                )}
                {carpetas.length === 0 && nueva === null && (
                    <p className="text-muted-foreground px-2.5 py-1.5 text-xs leading-[1.45]">
                        Todavía no tienes carpetas. Se crea una al añadir tu primer documento.
                    </p>
                )}
                {lista ? (
                    lista.map((c) => (
                        <Link key={c.id} href={`/conocimiento?carpeta=${c.id}`} className="nv" aria-current={actual(c.id)}>
                            <FolderIcon size={16} />
                            <span className="n">
                                {arbol
                                    .ruta(c.id)
                                    .map((x) => x.nombre)
                                    .join(' › ')}
                            </span>
                            <span className="c">{arbol.suma(c.id, 'documentos')}</span>
                        </Link>
                    ))
                ) : (
                    <ul className="arbol">{arbol.hijas(null).map((c) => rama(c, 0))}</ul>
                )}
            </div>
        </aside>
    );
}

// Sólo las carpetas de arriba, con los conteos que suman sus subcarpetas.
function Resumen({ carpetas, faltan, abrir, ia }: { carpetas: Carpeta[]; faltan: Campo[]; abrir: (t?: TipoNuevo) => void; ia: boolean }) {
    const arbol = useArbol(carpetas);
    const [busca, setBusca] = useState('');
    const lista = useMemo(() => {
        const q = plano(busca.trim());
        const arriba = arbol.hijas(null);
        return q ? arriba.filter((c) => plano(c.nombre).includes(q)) : arriba;
    }, [arbol, busca]);
    const p = usePagina(lista);
    const sinDocumentos = carpetas.every((c) => c.documentos === 0);
    const nombresQueFaltan = faltan.slice(0, 2).map((c) => c.etiqueta.toLowerCase());

    return (
        <>
            <header className="cab">
                <div className="txt">
                    <h1>Resumen</h1>
                </div>
                <div className="acciones">
                    <button type="button" className="btn pri" onClick={() => abrir()}>
                        <PlusIcon size={14} />
                        Añadir documento
                    </button>
                </div>
            </header>
            <div className="cuerpo">
                {!ia && (
                    <p className="linea-falta">
                        <i className="pt amarillo" />
                        <span>
                            Falta conectar la IA (<b>ANTHROPIC_API_KEY</b>): los documentos se guardan y el agente los lee, pero la ficha no se llena
                            sola.
                        </span>
                    </p>
                )}
                <section className="bloque" aria-labelledby="kb-rapido">
                    <div className="bloque-cab">
                        <h2 id="kb-rapido">Acceso rápido</h2>
                    </div>
                    <div className="rapido">
                        {arbol
                            .hijas(null)
                            .slice(0, 7)
                            .map((c) => {
                                const fallidas = arbol.suma(c.id, 'fallidas');
                                const docs = arbol.suma(c.id, 'documentos');
                                return (
                                    <Link key={c.id} href={`/conocimiento?carpeta=${c.id}`} className="carp">
                                        {fallidas > 0 ? (
                                            <i
                                                className="pt alerta"
                                                title={`${fallidas} ${fallidas === 1 ? 'documento no se pudo leer' : 'documentos no se pudieron leer'}`}
                                            />
                                        ) : arbol.suma(c.id, 'leyendo') > 0 ? (
                                            <i className="pt leyendo" title="Leyendo" />
                                        ) : null}
                                        <span className="ic">
                                            <CarpetaGrande size={48} color="var(--relay-accent)" />
                                        </span>
                                        <b>{c.nombre}</b>
                                        <small>{docs ? `${docs} ${docs === 1 ? 'documento' : 'documentos'}` : 'Vacía'}</small>
                                    </Link>
                                );
                            })}
                        <NuevaCarpetaTile />
                    </div>
                </section>
                {sinDocumentos && (
                    <div className="vacio">
                        <h3>Tu agente sólo sabe lo que contaste en la bienvenida</h3>
                        <p>
                            Agrega tu web, tus preguntas frecuentes o tus condiciones. La IA los lee, llena la ficha del negocio y te muestra lo que
                            no encuentre.
                        </p>
                        <BotonesParaAnadir abrir={abrir} />
                    </div>
                )}

                <section className="bloque" aria-labelledby="kb-carpetas">
                    <div className="bloque-cab">
                        <h2 id="kb-carpetas">Carpetas</h2>
                        <label className="buscador">
                            <SearchIcon size={14} />
                            <input
                                type="search"
                                placeholder="Buscar carpeta"
                                aria-label="Buscar carpeta"
                                value={busca}
                                onChange={(e) => setBusca(e.target.value)}
                            />
                        </label>
                    </div>
                    {faltan.length > 0 && (
                        <p className="linea-falta">
                            <i className="pt amarillo" />
                            <span>
                                A tu ficha le {faltan.length === 1 ? 'falta' : 'faltan'} <b>{nombresQueFaltan[0]}</b>
                                {nombresQueFaltan[1] && (
                                    <>
                                        {faltan.length > 2 ? ', ' : ' y '}
                                        <b>{nombresQueFaltan[1]}</b>
                                    </>
                                )}
                                {faltan.length > 2 && ` y ${faltan.length - 2} más`}.
                            </span>
                            <Link href="/conocimiento?vista=ficha" className="lnk">
                                Completar
                                <ArrowRightIcon size={12} />
                            </Link>
                        </p>
                    )}
                    {lista.length ? (
                        <table className="tabla">
                            <thead>
                                <tr>
                                    <th>Carpeta</th>
                                    <th className="der">Documentos</th>
                                    <th className="der ocultar-m">Datos de la ficha</th>
                                    <th className="ocultar-m">Actualizada</th>
                                </tr>
                            </thead>
                            <tbody>
                                {p.filas.map((c) => {
                                    const docs = arbol.suma(c.id, 'documentos');
                                    const datos = arbol.suma(c.id, 'datos');
                                    const subs = arbol.adentro(c.id).length;
                                    return (
                                        <tr key={c.id} className="clic" onClick={() => router.get(`/conocimiento?carpeta=${c.id}`)}>
                                            <td>
                                                <Link href={`/conocimiento?carpeta=${c.id}`} className="nom" onClick={(e) => e.stopPropagation()}>
                                                    <FolderIcon size={18} />
                                                    {c.nombre}
                                                    {subs > 0 && (
                                                        <small className="subs ocultar-m">
                                                            {subs === 1 ? '1 subcarpeta' : `${subs} subcarpetas`}
                                                        </small>
                                                    )}
                                                </Link>
                                            </td>
                                            <td className={docs ? 'der cifra' : 'der cifra cero'}>{docs}</td>
                                            <td className={datos ? 'der cifra ocultar-m' : 'der cifra cero ocultar-m'}>{datos}</td>
                                            <td className="mudo ocultar-m">{cuando(c.actualizada_at)}</td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    ) : (
                        <p className="text-muted-foreground py-6 text-center text-sm">
                            {busca ? 'Ninguna carpeta calza con lo que buscas.' : 'Todavía no tienes carpetas.'}
                        </p>
                    )}
                    <Paginacion p={p} que={['carpeta', 'carpetas']} />
                </section>
            </div>
        </>
    );
}

function NuevaCarpetaTile() {
    const [nombre, setNombre] = useState<string | null>(null);
    const crear = () => {
        if (!nombre?.trim()) return setNombre(null);
        router.post('/conocimiento/carpetas', { nombre: nombre.trim() });
    };
    if (nombre !== null) {
        return (
            <form
                className="carp nueva"
                onSubmit={(e) => {
                    e.preventDefault();
                    crear();
                }}
            >
                <span className="ic">
                    <FolderPlusIcon size={36} strokeWidth={1.6} />
                </span>
                <input
                    className="inp"
                    style={{ height: 32, fontSize: 12, textAlign: 'center' }}
                    placeholder="Nombre"
                    value={nombre}
                    onChange={(e) => setNombre(e.target.value)}
                    onBlur={crear}
                    onKeyDown={(e) => e.key === 'Escape' && setNombre(null)}
                    aria-label="Nombre de la carpeta nueva"
                    autoFocus
                />
            </form>
        );
    }
    return (
        <button type="button" className="carp nueva" onClick={() => setNombre('')}>
            <span className="ic">
                <CarpetaMasGrande size={40} color="var(--relay-muted)" />
            </span>
            <b>Nueva carpeta</b>
        </button>
    );
}

function BotonesParaAnadir({ abrir }: { abrir: (t?: TipoNuevo) => void }) {
    return (
        <div className="acc">
            <button type="button" className="btn" onClick={() => abrir('escrito')}>
                <PencilIcon size={14} />
                Escribir
            </button>
            <button type="button" className="btn" onClick={() => abrir('archivo')}>
                <UploadIcon size={14} />
                Subir archivo
            </button>
            <button type="button" className="btn" onClick={() => abrir('link')}>
                <GlobeIcon size={14} />
                Pegar un link
            </button>
        </div>
    );
}

function VistaCarpeta({
    carpeta,
    carpetas,
    documentos,
    abrir,
}: {
    carpeta: Carpeta;
    carpetas: Carpeta[];
    documentos: Documento[];
    abrir: (t?: TipoNuevo) => void;
}) {
    const arbol = useArbol(carpetas);
    const [nombre, setNombre] = useState(carpeta.nombre);
    const [busca, setBusca] = useState('');
    const [nuevaSub, setNuevaSub] = useState(false);
    const subcarpetas = arbol.hijas(carpeta.id);
    const filas = useMemo(() => {
        const q = plano(busca.trim());
        const todas: Fila[] = [...subcarpetas.map((c) => ({ carpeta: c })), ...documentos.map((d) => ({ documento: d }))];
        return q ? todas.filter((f) => plano('carpeta' in f ? f.carpeta.nombre : f.documento.nombre).includes(q)) : todas;
    }, [subcarpetas, documentos, busca]);
    const p = usePagina(filas);
    const ruta = arbol.ruta(carpeta.id);
    const total = arbol.suma(carpeta.id, 'documentos');
    const enSubs = total - carpeta.documentos;

    const parchar = (cambios: Record<string, string>) =>
        router.patch(`/conocimiento/carpetas/${carpeta.id}`, cambios, { preserveScroll: true, preserveState: true });

    return (
        <>
            <header className="cab">
                <div className="txt">
                    <nav className="migas" aria-label="Ruta de la carpeta">
                        <ol>
                            <li>
                                <Link href="/conocimiento">Resumen</Link>
                            </li>
                            {ruta.slice(0, -1).map((c) => (
                                <li key={c.id}>
                                    <Link href={`/conocimiento?carpeta=${c.id}`}>{c.nombre}</Link>
                                </li>
                            ))}
                            <li aria-current="page">{carpeta.nombre}</li>
                        </ol>
                    </nav>
                    <input
                        className="enlugar"
                        value={nombre}
                        onChange={(e) => setNombre(e.target.value)}
                        onBlur={() =>
                            nombre.trim() ? nombre.trim() !== carpeta.nombre && parchar({ nombre: nombre.trim() }) : setNombre(carpeta.nombre)
                        }
                        onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
                        aria-label="Nombre de la carpeta"
                    />
                    <p>
                        {total
                            ? `${total} ${total === 1 ? 'documento' : 'documentos'}${
                                  enSubs ? `, ${enSubs} en ${subcarpetas.length === 1 ? `«${subcarpetas[0]!.nombre}»` : 'sus subcarpetas'}` : ''
                              }`
                            : 'Vacía'}
                    </p>
                </div>
                <div className="acciones">
                    <MenuDeCarpeta carpeta={carpeta} carpetas={carpetas} />
                    {ruta.length < TOPE && (
                        <button type="button" className="btn" onClick={() => setNuevaSub(true)}>
                            <FolderPlusIcon size={14} />
                            Nueva subcarpeta
                        </button>
                    )}
                    <button type="button" className="btn pri" onClick={() => abrir()}>
                        <PlusIcon size={14} />
                        Añadir documento
                    </button>
                </div>
            </header>
            <div className="cuerpo">
                {filas.length || busca ? (
                    <section className="bloque" aria-labelledby="kb-docs">
                        <div className="bloque-cab">
                            <h2 id="kb-docs">{subcarpetas.length ? 'Contenido' : 'Documentos'}</h2>
                            <label className="buscador">
                                <SearchIcon size={14} />
                                <input
                                    type="search"
                                    placeholder="Buscar en la carpeta"
                                    aria-label="Buscar en la carpeta"
                                    value={busca}
                                    onChange={(e) => setBusca(e.target.value)}
                                />
                            </label>
                        </div>
                        <table className="tabla">
                            <thead>
                                <tr>
                                    <th>Título</th>
                                    <th>Estado</th>
                                    <th className="der ocultar-m">Datos de la ficha</th>
                                    <th className="ocultar-m">Actualizado</th>
                                    <th className="der">
                                        <span className="sr-only">Acciones</span>
                                    </th>
                                </tr>
                            </thead>
                            <tbody>
                                {p.filas.map((f) =>
                                    'carpeta' in f ? (
                                        <FilaDeSubcarpeta key={`c${f.carpeta.id}`} carpeta={f.carpeta} carpetas={carpetas} arbol={arbol} />
                                    ) : (
                                        <FilaDeDocumento key={f.documento.id} documento={f.documento} carpetas={carpetas} />
                                    ),
                                )}
                            </tbody>
                        </table>
                        {!filas.length && <p className="text-muted-foreground py-6 text-center text-sm">Nada calza con lo que buscas.</p>}
                        <Paginacion p={p} que={['elemento', 'elementos']} />
                    </section>
                ) : (
                    <div className="vacio">
                        <h3>Esta carpeta está vacía</h3>
                        <p>Escribe lo que tu agente tiene que saber, sube un PDF, un Word o un Excel, o pega el link de una página de tu web.</p>
                        <BotonesParaAnadir abrir={abrir} />
                    </div>
                )}
            </div>
            <NuevaSubcarpeta abierto={nuevaSub} cambiar={setNuevaSub} padre={carpeta} />
        </>
    );
}

type Fila = { carpeta: Carpeta } | { documento: Documento };

function FilaDeSubcarpeta({ carpeta: c, carpetas, arbol }: { carpeta: Carpeta; carpetas: Carpeta[]; arbol: Arbol }) {
    const docs = arbol.suma(c.id, 'documentos');
    const datos = arbol.suma(c.id, 'datos');
    return (
        <tr className="clic" onClick={() => router.get(`/conocimiento?carpeta=${c.id}`)}>
            <td>
                <Link href={`/conocimiento?carpeta=${c.id}`} className="nom" onClick={(e) => e.stopPropagation()}>
                    <FolderIcon size={18} />
                    {c.nombre}
                </Link>
            </td>
            <td className="mudo">{docs ? `${docs} ${docs === 1 ? 'documento' : 'documentos'}` : 'Vacía'}</td>
            <td className={datos ? 'der cifra ocultar-m' : 'der cifra cero ocultar-m'}>{datos}</td>
            <td className="mudo ocultar-m">{cuando(c.actualizada_at)}</td>
            <td className="der" onClick={(e) => e.stopPropagation()}>
                <MenuDeCarpeta carpeta={c} carpetas={carpetas} etiqueta={`Más acciones de ${c.nombre}`} />
            </td>
        </tr>
    );
}

function NuevaSubcarpeta({ abierto, cambiar, padre }: { abierto: boolean; cambiar: (a: boolean) => void; padre: Carpeta }) {
    const [nombre, setNombre] = useState('');
    const [error, setError] = useState<string | null>(null);
    const crear = (e: FormEvent) => {
        e.preventDefault();
        if (!nombre.trim()) return;
        router.post(
            '/conocimiento/carpetas',
            { nombre: nombre.trim(), padre_id: padre.id },
            {
                onSuccess: () => {
                    cambiar(false);
                    setNombre('');
                },
                onError: (errores) => setError(errores.padre_id ?? errores.nombre ?? null),
            },
        );
    };
    return (
        <Modal
            abierto={abierto}
            cambiar={(a) => {
                cambiar(a);
                setError(null);
            }}
            titulo={`Nueva subcarpeta en «${padre.nombre}»`}
            ancho={420}
        >
            <form onSubmit={crear}>
                <div className="m-cuerpo">
                    <label className="campo-f">
                        <span>Nombre</span>
                        <input
                            className="inp"
                            placeholder="Ej.: Cancelaciones"
                            value={nombre}
                            onChange={(e) => setNombre(e.target.value)}
                            aria-invalid={!!error}
                            autoFocus
                        />
                        {error && <small className="msg-error">{error}</small>}
                    </label>
                </div>
                <div className="m-pie">
                    <Cancelar />
                    <button type="submit" className="btn pri" disabled={!nombre.trim()}>
                        Crear
                    </button>
                </div>
            </form>
        </Modal>
    );
}

function FilaDeDocumento({ documento: d, carpetas }: { documento: Documento; carpetas: Carpeta[] }) {
    const detalle = d.formato === 'escrito' ? 'Escrito' : [NOMBRE_DEL_FORMATO[d.formato], peso(d.bytes)].filter(Boolean).join(', ');
    const ir = () => router.get(`/conocimiento?documento=${d.id}`);
    return (
        <>
            <tr className="clic" onClick={ir}>
                <td>
                    <Link href={`/conocimiento?documento=${d.id}`} className="nom" onClick={(e) => e.stopPropagation()}>
                        <IconoDeFormato formato={d.formato} url={d.url} />
                        {d.nombre}
                        <small className="ocultar-m">{detalle}</small>
                    </Link>
                </td>
                <td>
                    <EstadoDeLectura estado={d.estado} />
                </td>
                <td className={d.datos ? 'der cifra ocultar-m' : 'der cifra cero ocultar-m'}>{d.estado === 'procesada' ? d.datos : ''}</td>
                <td className="mudo ocultar-m">{cuando(d.actualizado_at)}</td>
                <td className="der" onClick={(e) => e.stopPropagation()}>
                    <MenuDeDocumento documento={d} carpetas={carpetas} />
                </td>
            </tr>
            {d.estado === 'fallida' && d.error && (
                <tr className="sub">
                    <td colSpan={5}>
                        <span className="nota-error">
                            <span>{d.error}</span>
                            {d.formato !== 'escrito' && (
                                <button
                                    type="button"
                                    className="lnk"
                                    onClick={() => router.post(`/conocimiento/documentos/${d.id}/leer`, {}, { preserveScroll: true })}
                                >
                                    Leer otra vez
                                </button>
                            )}
                        </span>
                    </td>
                </tr>
            )}
        </>
    );
}
