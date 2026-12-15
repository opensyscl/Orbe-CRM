import { ViewIcon, ViewOffSlashIcon } from '@/lib/iconos';
import { Button } from '@hanami/ui/button';
import { Field, FieldError, FieldLabel } from '@hanami/ui/field';
import { Input } from '@hanami/ui/input';
import { PasswordInput, PasswordInputControl, PasswordInputToggle } from '@hanami/ui/password-input';
import { HugeiconsIcon } from '@hugeicons/react';
import { LoaderCircle } from 'lucide-react';
import { type ComponentProps, type ReactNode } from 'react';

export const campo =
    'bg-muted text-foreground placeholder:text-muted-foreground h-12 w-full min-w-0 rounded-control border border-transparent px-3.5 text-[15px] outline-none transition-[border-color,box-shadow] duration-150 hover:border-border focus-visible:border-primary focus-visible:ring-3 focus-visible:ring-primary/20 group-data-invalid:border-danger read-only:text-muted-foreground read-only:hover:border-transparent';
export const etiqueta = 'text-foreground text-[13px] font-medium';
export const enlace =
    'text-primary h-auto min-h-0 rounded-sm border-0 bg-transparent p-0 text-[13px] font-medium underline-offset-4 hover:bg-transparent hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring';

type Base = {
    name: string;
    etiqueta: string;
    error?: string;
    value: string;
    onValueChange: (valor: string) => void;
    /** Algo a la derecha de la etiqueta, como «¿Olvidaste tu contraseña?». */
    extra?: ReactNode;
};

function Campo({ name, etiqueta: texto, error, extra, children }: Pick<Base, 'name' | 'etiqueta' | 'error' | 'extra'> & { children: ReactNode }) {
    return (
        <Field name={name} invalid={error ? true : undefined} className="group flex min-w-0 flex-col gap-2">
            {extra ? (
                <div className="flex items-center justify-between gap-3">
                    <FieldLabel className={etiqueta}>{texto}</FieldLabel>
                    {extra}
                </div>
            ) : (
                <FieldLabel className={etiqueta}>{texto}</FieldLabel>
            )}
            {children}
            {error && (
                <FieldError match className="text-danger text-sm">
                    {error}
                </FieldError>
            )}
        </Field>
    );
}

export function CampoTexto({
    name,
    etiqueta,
    error,
    extra,
    ...input
}: Base & Omit<ComponentProps<typeof Input>, 'name' | 'value' | 'onValueChange' | 'className'>) {
    return (
        <Campo name={name} etiqueta={etiqueta} error={error} extra={extra}>
            <Input {...input} className={campo} />
        </Campo>
    );
}

export function CampoClave({
    name,
    etiqueta,
    error,
    extra,
    value,
    onValueChange,
    autoComplete,
    placeholder,
    autoFocus,
}: Base & { autoComplete: 'current-password' | 'new-password'; placeholder?: string; autoFocus?: boolean }) {
    return (
        <Campo name={name} etiqueta={etiqueta} error={error} extra={extra}>
            <PasswordInput
                required
                autoComplete={autoComplete}
                value={value}
                onValueChange={onValueChange}
                className="relative flex min-h-0 w-full items-center border-0 bg-transparent p-0"
            >
                <PasswordInputControl placeholder={placeholder} autoFocus={autoFocus} className={`${campo} pr-12`} />
                <PasswordInputToggle
                    aria-label={`Mostrar ${etiqueta.toLowerCase()}`}
                    className="text-muted-foreground hover:text-foreground focus-visible:outline-ring absolute right-1.5 grid size-9 place-items-center rounded-md border-0 bg-transparent p-0 hover:bg-transparent focus-visible:outline-2"
                >
                    <HugeiconsIcon icon={ViewIcon} size={18} aria-hidden="true" className="[[data-visible]>&]:hidden" />
                    <HugeiconsIcon icon={ViewOffSlashIcon} size={18} aria-hidden="true" className="[:not([data-visible])>&]:hidden" />
                </PasswordInputToggle>
            </PasswordInput>
        </Campo>
    );
}

export function BotonEnviar({ cargando, children }: { cargando: boolean; children: ReactNode }) {
    return (
        <Button
            type="submit"
            disabled={cargando}
            focusableWhenDisabled
            className="bg-primary text-primary-foreground hover:bg-primary/90 focus-visible:outline-ring rounded-control flex h-12 w-full items-center justify-center gap-2 border-0 text-[15px] font-medium focus-visible:outline-2 focus-visible:outline-offset-2 aria-disabled:opacity-80"
        >
            {cargando && <LoaderCircle aria-hidden="true" className="size-4 animate-spin motion-reduce:animate-none" />}
            {children}
        </Button>
    );
}
