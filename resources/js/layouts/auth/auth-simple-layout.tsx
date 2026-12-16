import FondoMosaico from '@/components/fondo-mosaico';
import { SimboloOrbe } from '@/components/marca-orbe';
import { Link } from '@inertiajs/react';
import { type ReactNode } from 'react';

interface AuthLayoutProps {
    children: ReactNode;
    title: string;
    description?: ReactNode;
}

export default function AuthSimpleLayout({ children, title, description }: AuthLayoutProps) {
    return (
        <div className="bg-background relative isolate flex min-h-svh flex-col items-center overflow-hidden px-4 pt-12 pb-12 sm:pt-20">
            <FondoMosaico />
            <Link href={route('home')} aria-label="Ir al inicio" className="relative rounded-full transition-transform duration-150 active:scale-95">
                <SimboloOrbe className="size-13" />
            </Link>

            <h1 className="relative mt-6 text-center text-2xl font-semibold tracking-[-0.02em] sm:text-[28px]">{title}</h1>
            {description && <div className="text-muted-foreground relative mt-2 text-center text-sm">{description}</div>}

            <div className="bg-card border-border relative mt-10 w-full max-w-[515px] rounded-3xl border p-6 shadow-[0_24px_48px_-24px_rgb(0_0_0/0.18)] sm:mt-12 sm:p-11">
                {children}
            </div>
        </div>
    );
}
