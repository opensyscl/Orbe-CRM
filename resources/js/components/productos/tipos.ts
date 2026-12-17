// Igual que ProductoController::index().
export type Stock = { local_id: number; cantidad: number; minimo: number | null };
export type Producto = {
    id: number;
    nombre: string;
    foto: string | null;
    codigo: string | null;
    categoria_id: number | null;
    marca_id: number | null;
    formato_id: number | null;
    precio: number;
    costo: number | null;
    precio_interno: number | null;
    comision_tipo: '%' | '$';
    comision: number | null;
    iva_incluido: boolean;
    alarma: boolean;
    activo: boolean;
    stock: Stock[];
};
export type Tipo = 'categoria' | 'marca' | 'formato';
export type OpcionProducto = { id: number; tipo: Tipo; nombre: string };
export type Local = { id: number; nombre: string; correos_stock: string[] | null };
