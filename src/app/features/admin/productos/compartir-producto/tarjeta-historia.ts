import { Producto } from '../../../../models/producto.model';
import { urlImagenOptimizada } from '../../../../shared/utils/cloudinary-image.util';

/** Datos visuales de la tarjeta vertical (1080×1920) para estados e historias. */
export interface DatosTarjetaHistoria {
  producto: Producto;
  negocio: string;
  telefono: string | null;
  /** Enlace del producto sin protocolo, impreso al pie de la imagen. */
  enlace: string;
  colorAcento: string;
}

const ANCHO = 1080;
const ALTO = 1920;
const MARGEN = 80;
const FUENTE = '"DM Sans", ui-sans-serif, system-ui, sans-serif';
const precio = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN', maximumFractionDigits: 0 });

export function textoPrecio(producto: Producto): string | null {
  const precios = producto.presentaciones.map(p => p.precio).filter(p => p > 0);
  if (!precios.length) return null;
  const minimo = Math.min(...precios);
  return precios.length > 1 && precios.some(p => p !== minimo) ? `Desde ${precio.format(minimo)}` : precio.format(minimo);
}

/** Primera oración de la descripción, o un recorte en palabra completa si es muy larga. */
export function descripcionCorta(descripcion: string | null | undefined, maximo = 140): string {
  const texto = descripcion?.replace(/\s+/g, ' ').trim() || '';
  if (!texto) return '';
  const primeraOracion = texto.match(/^.+?[.!?¡](?=\s|$)/)?.[0] || texto;
  if (primeraOracion.length <= maximo) return primeraOracion;
  const corte = primeraOracion.slice(0, maximo);
  const espacio = corte.lastIndexOf(' ');
  return `${(espacio > maximo * .6 ? corte.slice(0, espacio) : corte).replace(/[\s,.;:]+$/, '')}…`;
}

export function telefonoLegible(telefono: string | null): string | null {
  const digitos = telefono?.replace(/\D/g, '') || '';
  if (!digitos) return null;
  const local = digitos.length === 12 && digitos.startsWith('52') ? digitos.slice(2) : digitos;
  return local.length === 10 ? `${local.slice(0, 2)} ${local.slice(2, 6)} ${local.slice(6)}` : telefono;
}

/** Dibuja la tarjeta y la devuelve como JPEG listo para compartir o descargar. */
export async function generarTarjetaHistoria(datos: DatosTarjetaHistoria): Promise<Blob> {
  const canvas = document.createElement('canvas');
  canvas.width = ANCHO; canvas.height = ALTO;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas no disponible');
  await cargarFuentes();

  const { producto, colorAcento } = datos;
  const foto = producto.fotos.find(f => f.principal)?.url || producto.fotos[0]?.url || null;
  const imagen = foto ? await cargarImagen(urlImagenOptimizada(foto, 1200) || foto) : null;

  // Fondo cálido con acentos decorativos suaves.
  ctx.fillStyle = '#faf6f1';
  ctx.fillRect(0, 0, ANCHO, ALTO);
  ctx.fillStyle = mezclar(colorAcento, .1);
  circulo(ctx, ANCHO - 60, 140, 260);
  circulo(ctx, 40, ALTO - 300, 200);

  // Encabezado con el nombre del negocio.
  ctx.fillStyle = colorAcento;
  ctx.font = `700 34px ${FUENTE}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  dibujarEspaciado(ctx, datos.negocio.toUpperCase(), ANCHO / 2, 120, 6);

  // Foto principal; se acorta cuando hay descripción para dejarle espacio.
  const descripcion = descripcionCorta(producto.descripcion);
  const fotoY = 190; const fotoTam = ANCHO - MARGEN * 2;
  const fotoAlto = descripcion ? 800 : fotoTam;
  ctx.save();
  ctx.shadowColor = 'rgba(48,37,31,.18)'; ctx.shadowBlur = 50; ctx.shadowOffsetY = 18;
  rectanguloRedondeado(ctx, MARGEN, fotoY, fotoTam, fotoAlto, 48);
  ctx.fillStyle = mezclar(colorAcento, .14);
  ctx.fill();
  ctx.restore();
  ctx.save();
  rectanguloRedondeado(ctx, MARGEN, fotoY, fotoTam, fotoAlto, 48);
  ctx.clip();
  if (imagen) dibujarCubriendo(ctx, imagen, MARGEN, fotoY, fotoTam, fotoAlto);
  else {
    ctx.fillStyle = colorAcento; ctx.font = `800 260px ${FUENTE}`;
    ctx.fillText(producto.nombre.slice(0, 1).toUpperCase(), ANCHO / 2, fotoY + fotoAlto / 2);
  }
  ctx.restore();

  // Etiqueta de categoría sobre la foto.
  const etiqueta = (producto.subcategoria?.nombre || producto.categoria.nombre).toUpperCase();
  ctx.font = `700 28px ${FUENTE}`;
  const anchoEtiqueta = ctx.measureText(etiqueta).width + 56;
  ctx.fillStyle = 'rgba(255,255,255,.94)';
  rectanguloRedondeado(ctx, MARGEN + 32, fotoY + 32, anchoEtiqueta, 62, 31); ctx.fill();
  ctx.fillStyle = colorAcento; ctx.textAlign = 'left';
  ctx.fillText(etiqueta, MARGEN + 60, fotoY + 64);

  // Nombre, sabor, descripción y precio.
  const ctaY = ALTO - 270; const ctaAlto = 140;
  const textoDePrecio = textoPrecio(producto);
  let y = fotoY + fotoAlto + 100;
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#30251f';
  ctx.font = `800 74px ${FUENTE}`;
  for (const linea of envolver(ctx, producto.nombre, fotoTam, 2)) { ctx.fillText(linea, MARGEN, y); y += 84; }

  if (producto.sabor) {
    ctx.fillStyle = colorAcento; ctx.font = `700 36px ${FUENTE}`;
    ctx.fillText(`Sabor ${producto.sabor}`, MARGEN, y - 8, fotoTam); y += 50;
  }

  if (descripcion) {
    const interlineado = 48;
    const limite = ctaY - 50 - (textoDePrecio ? 100 : 0);
    const maxLineas = Math.min(3, Math.max(1, Math.floor((limite - y + 34) / interlineado)));
    ctx.fillStyle = '#5f544d'; ctx.font = `500 35px ${FUENTE}`;
    y += 6;
    for (const linea of envolver(ctx, descripcion, fotoTam, maxLineas)) { ctx.fillText(linea, MARGEN, y); y += interlineado; }
  }

  if (textoDePrecio) {
    y += 40;
    ctx.fillStyle = colorAcento; ctx.font = `800 62px ${FUENTE}`;
    ctx.fillText(textoDePrecio, MARGEN, y);
  }

  // Llamado a la acción con el WhatsApp del negocio.
  ctx.fillStyle = colorAcento;
  rectanguloRedondeado(ctx, MARGEN, ctaY, fotoTam, ctaAlto, 70); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const telefono = telefonoLegible(datos.telefono);
  ctx.font = `800 46px ${FUENTE}`;
  ctx.fillText('Pide por WhatsApp', ANCHO / 2, ctaY + (telefono ? 50 : ctaAlto / 2));
  if (telefono) { ctx.font = `600 36px ${FUENTE}`; ctx.fillText(telefono, ANCHO / 2, ctaY + 98); }

  ctx.fillStyle = '#786d65'; ctx.font = `600 30px ${FUENTE}`;
  ctx.fillText(`Ver producto: ${datos.enlace}`, ANCHO / 2, ALTO - 70, fotoTam);

  return new Promise((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('No se pudo generar la imagen')), 'image/jpeg', .92));
}

async function cargarFuentes(): Promise<void> {
  try { await Promise.all(['500', '600', '700', '800'].map(peso => document.fonts.load(`${peso} 40px "DM Sans"`))); } catch { /* usa la fuente del sistema */ }
}

function cargarImagen(url: string): Promise<HTMLImageElement | null> {
  return new Promise(resolve => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

function dibujarCubriendo(ctx: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, ancho: number, alto: number): void {
  const escala = Math.max(ancho / img.naturalWidth, alto / img.naturalHeight);
  const w = img.naturalWidth * escala; const h = img.naturalHeight * escala;
  ctx.drawImage(img, x + (ancho - w) / 2, y + (alto - h) / 2, w, h);
}

function rectanguloRedondeado(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function circulo(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
}

function dibujarEspaciado(ctx: CanvasRenderingContext2D, texto: string, centroX: number, y: number, espacio: number): void {
  const letras = [...texto];
  const total = letras.reduce((suma, letra) => suma + ctx.measureText(letra).width, 0) + espacio * (letras.length - 1);
  let x = centroX - total / 2;
  const alineacion = ctx.textAlign; ctx.textAlign = 'left';
  for (const letra of letras) { ctx.fillText(letra, x, y); x += ctx.measureText(letra).width + espacio; }
  ctx.textAlign = alineacion;
}

function envolver(ctx: CanvasRenderingContext2D, texto: string, ancho: number, maxLineas: number): string[] {
  const palabras = texto.replace(/\s+/g, ' ').trim().split(' ');
  const lineas: string[] = [];
  let actual = '';
  for (const palabra of palabras) {
    const prueba = actual ? `${actual} ${palabra}` : palabra;
    if (ctx.measureText(prueba).width <= ancho || !actual) { actual = prueba; continue; }
    lineas.push(actual); actual = palabra;
    if (lineas.length === maxLineas) break;
  }
  if (lineas.length < maxLineas && actual) lineas.push(actual);
  else if (actual && lineas.length === maxLineas) {
    let ultima = lineas[maxLineas - 1];
    while (ultima && ctx.measureText(`${ultima}…`).width > ancho) ultima = ultima.slice(0, -1);
    lineas[maxLineas - 1] = `${ultima.trimEnd()}…`;
  }
  return lineas;
}

/** Mezcla el color de acento con blanco para fondos suaves. */
function mezclar(hex: string, intensidad: number): string {
  const limpio = hex.replace('#', '');
  const completo = limpio.length === 3 ? [...limpio].map(c => c + c).join('') : limpio;
  const valor = Number.parseInt(completo, 16);
  if (!/^[0-9a-f]{6}$/i.test(completo) || Number.isNaN(valor)) return `rgba(166,79,54,${intensidad})`;
  return `rgba(${(valor >> 16) & 255},${(valor >> 8) & 255},${valor & 255},${intensidad})`;
}
