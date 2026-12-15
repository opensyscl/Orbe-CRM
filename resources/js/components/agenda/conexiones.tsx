import { Tick02Icon } from '@/lib/iconos';
import { cn } from '@/lib/utils';
import { type AgendaProps, type Horario } from '@/types/agenda';
import { Select } from '@hanami/ui';
import { Button } from '@hanami/ui/button';
import { Checkbox, CheckboxIndicator } from '@hanami/ui/checkbox';
import { Input } from '@hanami/ui/input';
import { HugeiconsIcon } from '@hugeicons/react';
import { router, useForm } from '@inertiajs/react';

const DIAS = [
    { n: 1, corto: 'L', largo: 'lunes' },
    { n: 2, corto: 'M', largo: 'martes' },
    { n: 3, corto: 'X', largo: 'miércoles' },
    { n: 4, corto: 'J', largo: 'jueves' },
    { n: 5, corto: 'V', largo: 'viernes' },
    { n: 6, corto: 'S', largo: 'sábado' },
    { n: 7, corto: 'D', largo: 'domingo' },
];

const DURACIONES = [15, 30, 45, 60].map((m) => ({ value: String(m), label: `${m} minutos` }));

function LogoGoogle() {
    return (
        <svg width={18} height={18} viewBox="0 0 48 48" aria-hidden className="shrink-0">
            <path
                fill="#FFC107"
                d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.3-.1-2.4-.4-3.5z"
            />
            <path
                fill="#FF3D00"
                d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"
            />
            <path
                fill="#4CAF50"
                d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"
            />
            <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3a12 12 0 0 1-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
        </svg>
    );
}

/** Google Calendar de la persona: conectarlo copia allá sus actividades y trae sus eventos a la agenda. */
export function PanelGoogle({ google }: { google: AgendaProps['google'] }) {
    return (
        <section aria-label="Google Calendar" className="border-border border-t pt-5">
            <h2 className="flex items-center gap-2 text-sm font-semibold">
                <LogoGoogle />
                Google Calendar
            </h2>
            {google.conectado ? (
                <>
                    <p className="text-muted-foreground mt-2 text-xs leading-relaxed">
                        Conectado{google.correo ? ` con ${google.correo}` : ''}. Tus actividades se copian allá y tus eventos se ven aquí en gris.
                    </p>
                    <Button
                        data-agent-confirm="¿Desconectar Google Calendar? Los eventos ya copiados quedan en Google."
                        onClick={() => router.delete('/agenda/google', { preserveScroll: true })}
                        className="mt-3 h-8! w-full px-3! text-[13px]"
                    >
                        Desconectar Google Calendar
                    </Button>
                </>
            ) : (
                <>
                    <p className="text-muted-foreground mt-2 text-xs leading-relaxed">
                        {google.disponible
                            ? 'Ve tus eventos aquí, copia tus actividades allá y el agente IA no agenda encima de lo que ya tienes.'
                            : 'Falta configurar la app de Google (GOOGLE_CLIENT_ID y GOOGLE_CLIENT_SECRET) para poder conectarlo.'}
                    </p>
                    {/* Es una salida a Google (OAuth): visita completa, no de Inertia. */}
                    <Button
                        disabled={!google.disponible}
                        onClick={() => window.location.assign('/agenda/google/conectar')}
                        className="mt-3 h-8! w-full px-3! text-[13px]"
                    >
                        Conectar Google Calendar
                    </Button>
                </>
            )}
        </section>
    );
}

/** El horario en que el agente IA ofrece y agenda reuniones con los clientes. */
export function HorarioAgente({ horario }: { horario: Horario }) {
    const form = useForm<Horario>(horario);
    const cambio = JSON.stringify(form.data) !== JSON.stringify(horario);
    const alternar = (n: number) =>
        form.setData('dias', form.data.dias.includes(n) ? form.data.dias.filter((d) => d !== n) : [...form.data.dias, n].sort());

    return (
        <section aria-label="Horario para reuniones" className="border-border border-t pt-5">
            <h2 className="text-sm font-semibold">Horario para reuniones</h2>
            <p className="text-muted-foreground mt-1 text-xs leading-relaxed">El agente IA sólo ofrece estas horas, libres en tu agenda.</p>
            <form
                onSubmit={(e) => {
                    e.preventDefault();
                    form.put('/agenda/horario', { preserveScroll: true, preserveState: true });
                }}
                className="mt-3 grid gap-3"
            >
                <div className="flex justify-between gap-1">
                    {DIAS.map((d) => (
                        <label key={d.n} className="flex flex-col items-center gap-1 text-[11px]">
                            <span aria-hidden className="text-muted-foreground">
                                {d.corto}
                            </span>
                            <Checkbox
                                aria-label={`Atender el ${d.largo}`}
                                checked={form.data.dias.includes(d.n)}
                                onCheckedChange={() => alternar(d.n)}
                                className={cn(
                                    'border-input text-primary-foreground grid size-[22px]! min-w-0! place-items-center rounded-md! border p-0!',
                                    'data-checked:border-primary data-checked:bg-primary',
                                )}
                            >
                                <CheckboxIndicator>
                                    <HugeiconsIcon icon={Tick02Icon} size={12} strokeWidth={3} aria-hidden="true" />
                                </CheckboxIndicator>
                            </Checkbox>
                        </label>
                    ))}
                </div>
                <div className="grid grid-cols-2 gap-2">
                    <label className="grid min-w-0 gap-1 text-xs">
                        Desde
                        <Input
                            type="time"
                            aria-label="Desde"
                            className="w-full min-w-0"
                            value={form.data.desde}
                            onChange={(e) => form.setData('desde', e.target.value)}
                        />
                    </label>
                    <label className="grid min-w-0 gap-1 text-xs">
                        Hasta
                        <Input
                            type="time"
                            aria-label="Hasta"
                            className="w-full min-w-0"
                            value={form.data.hasta}
                            onChange={(e) => form.setData('hasta', e.target.value)}
                        />
                    </label>
                </div>
                <Select
                    label="Duración de cada reunión"
                    value={String(form.data.duracion)}
                    onValueChange={(v) => v && form.setData('duracion', Number(v))}
                    items={DURACIONES}
                />
                {Object.values(form.errors)[0] && <p className="text-danger text-xs">{Object.values(form.errors)[0]}</p>}
                {cambio && (
                    <Button type="submit" data-variant="solid" disabled={form.processing} className="h-8! px-3! text-[13px]">
                        Guardar horario
                    </Button>
                )}
            </form>
        </section>
    );
}
