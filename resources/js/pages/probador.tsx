import { Probador } from '@/components/probador';
import { Head } from '@inertiajs/react';

/** El probador solo, en su propia pestaña: para escribir como cliente mientras la bandeja queda en otra. */
export default function PaginaProbador() {
    return (
        <>
            <Head title="Probador" />
            <main className="bg-muted/50 grid min-h-dvh place-items-center p-4">
                <Probador solo />
            </main>
        </>
    );
}
