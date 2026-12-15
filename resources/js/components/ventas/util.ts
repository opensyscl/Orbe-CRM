const pesos = new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP', maximumFractionDigits: 0 });

/** $1.250.000 */
export const dinero = (monto: number) => pesos.format(monto);

/** Lo que escribió la persona en el campo de monto, como número: «$1.250.000» → 1250000. */
export const leerMonto = (texto: string) => Number(texto.replace(/\D/g, '') || 0);

/** El monto mientras se escribe: «1250000» → «1.250.000». */
export const escribirMonto = (texto: string) => {
    const n = leerMonto(texto);
    return n ? n.toLocaleString('es-CL') : '';
};

/** Un Select de Hanami a todo el ancho y con la etiqueta igual a la de los demás campos. */
export const selectComoCampo =
    'grid w-full gap-1.5 [&_.hui-select-label]:text-muted-foreground [&_.hui-select-label]:text-xs [&_.hui-select-label]:font-normal [&_[role=combobox]]:w-full [&_[role=combobox]]:min-w-0!';
