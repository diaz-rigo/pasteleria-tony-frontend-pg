import { environment } from '../../../environments/environment';

/**
 * Enlace corto para compartir un producto (`/p/:id`). En producción, `vercel.json`
 * lo reescribe a la API, que responde con las etiquetas Open Graph (foto, nombre y
 * descripción) y redirige a la página del producto. En desarrollo no existe esa
 * reescritura, así que se usa la ruta de la API directamente.
 */
export function enlaceCompartirProducto(productoId: number): string {
  return environment.production
    ? `${globalThis.location.origin}/p/${productoId}`
    : `${environment.apiUrl}/productos/share/${productoId}`;
}
