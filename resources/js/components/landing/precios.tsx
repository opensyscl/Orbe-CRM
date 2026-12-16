import { ZonaScroll } from '@/components/zona-scroll';
import { CheckmarkCircle02Icon, Coffee02Icon, MinusSignIcon, Rocket01Icon, Target02Icon, UserGroupIcon } from '@/lib/iconos';
import { cn } from '@/lib/utils';
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';
import { Link } from '@inertiajs/react';
import { motion, useReducedMotion } from 'motion/react';
import { Fragment, useState } from 'react';
import { Encabezado, Marco, Sello } from './piezas';

/** Los precios vienen de config/planes.php (lo mismo que se cobra); aquí, cómo se presenta cada plan. */
export type Precios = Record<string, { mensual: number | null; anual: number | null }>;

const PLANES: {
    id: string;
    nombre: string;
    icono: IconSvgElement;
    para: string;
    destacado?: boolean;
    boton: string;
    incluye: string[];
}[] = [
    {
        id: 'gratis',
        nombre: 'Gratis',
        icono: Coffee02Icon,
        para: 'Para probar con tu equipo chico.',
        boton: 'Crear mi cuenta',
        incluye: ['Hasta 2 usuarios', 'Chat en vivo y correo', 'Bandeja compartida', 'Contactos'],
    },
    {
        id: 'pyme',
        nombre: 'Pyme',
        icono: Rocket01Icon,
        para: 'Para atender y vender en serio.',
        boton: 'Partir con Pyme',
        incluye: ['Todo lo de Gratis', 'Agente IA y Conocimiento', 'Pipeline de ventas', 'Agenda con Google Calendar'],
    },
    {
        id: 'negocio',
        nombre: 'Negocio',
        icono: Target02Icon,
        para: 'Para equipos que crecen.',
        destacado: true,
        boton: 'Partir con Negocio',
        incluye: ['Todo lo de Pyme', 'Reparto automático', 'Informes del equipo', 'WhatsApp, Instagram y Facebook'],
    },
    {
        id: 'empresa',
        nombre: 'Empresa',
        icono: UserGroupIcon,
        para: 'Para operaciones grandes.',
        boton: 'Conversemos',
        incluye: ['Todo lo de Negocio', 'Usuarios ilimitados', 'Ayuda para migrar', 'Soporte prioritario'],
    },
];

/**
 * El color de cada plan (clases literales para que Tailwind las vea). Negocio va invertido, sobre el verde de la marca.
 */
const TONOS: Record<string, { cuadro: string; barra: string; check: string; fondo: string; punto: string }> = {
    gratis: { cuadro: 'bg-info/12 text-info', barra: 'bg-info', check: 'text-info', fondo: 'bg-info/4', punto: 'bg-info' },
    pyme: { cuadro: 'bg-success/14 text-success', barra: 'bg-success', check: 'text-success', fondo: 'bg-success/5', punto: 'bg-success' },
    negocio: { cuadro: 'bg-crema text-primary', barra: 'bg-warning', check: 'text-crema', fondo: 'bg-primary', punto: 'bg-primary' },
    empresa: { cuadro: 'bg-purple/12 text-purple', barra: 'bg-purple', check: 'text-purple', fondo: 'bg-purple/4', punto: 'bg-purple' },
};

/** La comparación completa: `true` lo incluye, `false` no, un texto lo dice con matiz. */
const FILAS: { grupo: string; color: string; filas: [string, ...(boolean | string)[]][] }[] = [
    {
        grupo: 'Atención',
        color: 'bg-info',
        filas: [
            ['Usuarios', '2', 'Hasta 10', 'Hasta 30', 'Ilimitados'],
            ['Chat en vivo y correo', true, true, true, true],
            ['WhatsApp, Instagram y Facebook', false, false, true, true],
            ['Respuestas rápidas', '10', 'Ilimitadas', 'Ilimitadas', 'Ilimitadas'],
            ['Reparto automático', false, false, true, true],
        ],
    },
    {
        grupo: 'Agente IA',
        color: 'bg-purple',
        filas: [
            ['Respuestas del agente al mes', false, '1.000', '5.000', 'A tu medida'],
            ['Documentos en Conocimiento', false, '50', 'Ilimitados', 'Ilimitados'],
            ['Agenda reuniones en el chat', false, true, true, true],
        ],
    },
    {
        grupo: 'Ventas y agenda',
        color: 'bg-warning',
        filas: [
            ['Pipeline de ventas', false, true, true, true],
            ['Agenda con Google Calendar', false, true, true, true],
            ['Informes', false, false, true, true],
        ],
    },
];

const pesos = (n: number) => `$${n.toLocaleString('es-CL')}`;

export function SeccionPrecios({ registro, precios }: { registro: boolean; precios: Precios }) {
    const [anual, setAnual] = useState(true);
    const reducir = useReducedMotion();

    return (
        <section id="precios" className="scroll-mt-20">
            <Marco>
                <div className="flex flex-wrap items-end justify-between gap-6">
                    <Encabezado icono={Target02Icon} etiqueta="Precios" titulo="Un precio simple, que crece contigo">
                        Paga por usuario y cambia de plan cuando quieras.
                    </Encabezado>

                    {/* Mensual o anual: el anual sale alrededor de un 15 % más barato. */}
                    <div className="px-6 pb-10 md:px-10">
                        <div
                            role="radiogroup"
                            aria-label="Forma de pago"
                            className="border-border bg-muted relative inline-flex rounded-xl border p-1"
                        >
                            {[
                                { valor: false, nombre: 'Mensual' },
                                { valor: true, nombre: 'Anual' },
                            ].map((o) => {
                                const es = anual === o.valor;
                                return (
                                    <button
                                        key={o.nombre}
                                        type="button"
                                        role="radio"
                                        aria-checked={es}
                                        onClick={() => setAnual(o.valor)}
                                        className={cn(
                                            'relative z-10 flex items-center gap-2 rounded-lg px-4 py-2 text-[15px] font-semibold transition-colors',
                                            es ? 'text-foreground' : 'text-muted-foreground hover:text-foreground',
                                        )}
                                    >
                                        {es && (
                                            <motion.span
                                                layoutId="lp-pago"
                                                transition={reducir ? { duration: 0 } : { type: 'spring', duration: 0.3, bounce: 0 }}
                                                className="bg-card absolute inset-0 -z-10 rounded-lg shadow-[0_1px_3px_rgb(0_0_0/0.12)]"
                                            />
                                        )}
                                        {o.nombre}
                                        {o.valor && (
                                            <span className="bg-success/14 text-success rounded-md px-1.5 py-0.5 text-xs font-bold">−15%</span>
                                        )}
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                </div>

                {/* Los planes: columnas separadas por líneas, como el resto de la página. */}
                <div className="border-border grid border-t md:grid-cols-2 xl:grid-cols-4">
                    {PLANES.map((p, i) => {
                        const mes = (anual ? precios[p.id]?.anual : precios[p.id]?.mensual) ?? null;
                        const t = TONOS[p.id];
                        const suave = p.destacado ? 'text-primary-foreground/70' : 'text-muted-foreground';
                        return (
                            <article
                                key={p.id}
                                aria-label={`Plan ${p.nombre}`}
                                className={cn(
                                    'border-border relative flex flex-col border-b px-6 pt-8 pb-8 md:px-8 xl:border-b-0',
                                    i % 2 === 0 && 'md:border-r',
                                    i < 3 && 'xl:border-r',
                                    t.fondo,
                                    p.destacado && 'text-primary-foreground',
                                )}
                            >
                                <span aria-hidden className={cn('absolute inset-x-0 top-0 h-1', t.barra)} />
                                {p.destacado && (
                                    <>
                                        <Sello
                                            rotulo="El más elegido"
                                            icono={CheckmarkCircle02Icon}
                                            className="text-foreground -top-5 right-5 rotate-[3deg] py-1.5!"
                                        >
                                            Recomendado
                                        </Sello>
                                    </>
                                )}
                                <div className="flex items-center gap-3">
                                    <span className={cn('grid size-10 place-items-center rounded-xl', t.cuadro)}>
                                        <HugeiconsIcon icon={p.icono} size={20} aria-hidden />
                                    </span>
                                    <h3 className="text-[22px] font-semibold tracking-[-0.02em]">{p.nombre}</h3>
                                </div>
                                <p className={cn('mt-3 text-[15px]', suave)}>{p.para}</p>

                                <div className="mt-7">
                                    <p className="text-[48px] leading-none font-semibold tracking-[-0.04em] tabular-nums">
                                        {mes === null ? 'A medida' : pesos(mes)}
                                    </p>
                                    <p className={cn('mt-2.5 text-[13px] tabular-nums', suave)}>
                                        {mes === null
                                            ? 'Según tu volumen y tus canales'
                                            : mes === 0
                                              ? 'Para siempre'
                                              : anual
                                                ? `Por usuario al mes, ${pesos(mes * 12)} al año`
                                                : 'Por usuario al mes'}
                                    </p>
                                </div>

                                <Link
                                    href={mes === null ? '#inicio' : registro ? '/register' : '/login'}
                                    className={cn(
                                        'mt-7 rounded-xl px-5 py-3 text-center text-[15px] font-bold transition-colors',
                                        p.destacado
                                            ? 'bg-crema text-primary hover:bg-crema/90'
                                            : 'border-border bg-card hover:bg-muted border shadow-[0_1px_2px_rgb(0_0_0/0.05)]',
                                    )}
                                >
                                    {p.boton}
                                </Link>

                                <ul
                                    className={cn(
                                        'mt-8 grid gap-3 border-t pt-7 text-[15px]',
                                        p.destacado ? 'border-primary-foreground/15' : 'border-border',
                                    )}
                                >
                                    {p.incluye.map((f) => (
                                        <li key={f} className="flex items-start gap-2.5">
                                            <HugeiconsIcon
                                                icon={CheckmarkCircle02Icon}
                                                size={18}
                                                className={cn('mt-px shrink-0', t.check)}
                                                aria-hidden
                                            />
                                            <span className={f.startsWith('Todo lo de') ? 'font-semibold' : undefined}>{f}</span>
                                        </li>
                                    ))}
                                </ul>
                            </article>
                        );
                    })}
                </div>

                {/* La tabla completa, para comparar fila por fila. */}
                <ZonaScroll horizontal etiqueta="Comparación de los planes" className="border-border flex-none border-t!">
                    <table className="w-full min-w-[760px] border-collapse text-[15px]">
                        <caption className="sr-only">Comparación de los planes</caption>
                        <thead>
                            <tr className="border-border bg-card border-b">
                                <th scope="col" className="w-[34%] px-6 py-4 text-left font-semibold md:px-10">
                                    Compara los planes
                                </th>
                                {PLANES.map((p) => (
                                    <th
                                        key={p.id}
                                        scope="col"
                                        className={cn('border-border border-l px-4 py-4 text-center font-semibold', p.destacado && 'lp-tinte')}
                                    >
                                        <span className="inline-flex items-center gap-2">
                                            <span aria-hidden className={cn('size-2 rounded-full', TONOS[p.id].punto)} />
                                            {p.nombre}
                                        </span>
                                    </th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {FILAS.map((g) => (
                                <Fragment key={g.grupo}>
                                    <tr>
                                        <th
                                            scope="colgroup"
                                            colSpan={5}
                                            className="bg-muted/60 text-muted-foreground px-6 py-2.5 text-left text-xs font-bold tracking-[0.1em] uppercase md:px-10"
                                        >
                                            <span className="inline-flex items-center gap-2">
                                                <span aria-hidden className={cn('size-2 rounded-[3px]', g.color)} />
                                                {g.grupo}
                                            </span>
                                        </th>
                                    </tr>
                                    {g.filas.map(([nombre, ...valores]) => (
                                        <tr key={nombre} className="border-border hover:bg-muted/30 border-b">
                                            <th scope="row" className="px-6 py-3.5 text-left font-normal md:px-10">
                                                {nombre}
                                            </th>
                                            {valores.map((v, i) => (
                                                <td
                                                    key={PLANES[i].id}
                                                    className={cn(
                                                        'border-border border-l px-4 py-3.5 text-center tabular-nums',
                                                        PLANES[i].destacado && 'lp-tinte',
                                                    )}
                                                >
                                                    {v === true ? (
                                                        <HugeiconsIcon
                                                            icon={CheckmarkCircle02Icon}
                                                            size={20}
                                                            className={cn('inline', PLANES[i].destacado ? 'text-primary' : TONOS[PLANES[i].id].check)}
                                                            aria-label="Incluido"
                                                        />
                                                    ) : v === false ? (
                                                        <HugeiconsIcon
                                                            icon={MinusSignIcon}
                                                            size={16}
                                                            className="text-muted-foreground/70 inline"
                                                            aria-label="No incluido"
                                                        />
                                                    ) : (
                                                        <span className="font-medium">{v}</span>
                                                    )}
                                                </td>
                                            ))}
                                        </tr>
                                    ))}
                                </Fragment>
                            ))}
                        </tbody>
                    </table>
                </ZonaScroll>
                <p className="text-muted-foreground px-6 py-5 text-[13px] md:px-10">
                    Precios en pesos chilenos, IVA incluido. El plan anual se paga por adelantado.
                </p>
            </Marco>
        </section>
    );
}
