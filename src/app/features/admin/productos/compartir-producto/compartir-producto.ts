import { Component, computed, DestroyRef, EventEmitter, inject, Input, OnInit, Output, signal } from '@angular/core';
import { LucideCopy, LucideDownload, LucideLink, LucideLoader2, LucideMessageCircle, LucideShare2, LucideX } from '@lucide/angular';
import { Producto } from '../../../../models/producto.model';
import { ConfiguracionStore } from '../../../../store/configuracion/configuracion.store';
import { ToastService } from '../../../../shared/components/toast/toast.service';
import { environment } from '../../../../../environments/environment';
import { descripcionCorta, generarTarjetaHistoria, textoPrecio } from './tarjeta-historia';

@Component({
  selector: 'app-compartir-producto',
  imports: [LucideCopy, LucideDownload, LucideLink, LucideLoader2, LucideMessageCircle, LucideShare2, LucideX],
  templateUrl: './compartir-producto.html',
  styleUrl: './compartir-producto.css',
  host: { '(document:keydown.escape)': 'cerrar.emit()' },
})
export class CompartirProducto implements OnInit {
  @Input({ required: true }) producto!: Producto;
  @Output() cerrar = new EventEmitter<void>();

  private readonly config = inject(ConfiguracionStore);
  private readonly avisos = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  readonly generando = signal(true);
  readonly vistaPrevia = signal<string | null>(null);
  private tarjeta: Blob | null = null;

  readonly negocio = computed(() => this.config.config()?.strCfgNombreNegocio?.trim() || 'Pastelería Tony');
  readonly telefono = computed(() => this.config.telefonos().find(t => t.blnTelPrincipal)?.strTelNumero || this.config.telefonos()[0]?.strTelNumero || null);

  /** Enlace con vista previa (foto + nombre) para redes; redirige a la página del producto. */
  get enlace(): string { return `${environment.apiUrl}/productos/share/${this.producto.id}?modo=contacto`; }
  /** Página pública del producto, legible para imprimirla en la imagen. */
  get enlaceVisible(): string { return `${location.host}/producto/${this.producto.id}`; }
  get mensaje(): string {
    const precio = textoPrecio(this.producto);
    const descripcion = descripcionCorta(this.producto.descripcion);
    return [
      `🎂 *${this.producto.nombre}*${this.producto.sabor ? ` · _${this.producto.sabor}_` : ''}`,
      descripcion || null,
      precio ? `💰 ${precio}` : null,
      '',
      `👉 Ver producto y pedir: ${this.enlace}`,
    ].filter(linea => linea !== null).join('\n');
  }
  get urlWhatsApp(): string { return `https://wa.me/?text=${encodeURIComponent(this.mensaje)}`; }
  get urlFacebook(): string { return `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(this.enlace)}`; }
  get puedeCompartirArchivo(): boolean {
    return !!this.tarjeta && typeof navigator.canShare === 'function' && navigator.canShare({ files: [this.archivo()] });
  }

  ngOnInit(): void {
    this.destroyRef.onDestroy(() => { const url = this.vistaPrevia(); if (url) URL.revokeObjectURL(url); });
    void this.prepararTarjeta();
  }

  async compartirImagen(): Promise<void> {
    if (!this.tarjeta) return;
    if (!this.puedeCompartirArchivo) {
      this.descargar();
      this.avisos.info('Imagen descargada. Súbela a tu estado de WhatsApp o historia de Facebook desde tu galería.');
      return;
    }
    try { await navigator.share({ files: [this.archivo()], text: this.mensaje }); }
    catch (error) { if ((error as DOMException)?.name !== 'AbortError') this.avisos.error('No se pudo abrir el menú para compartir.'); }
  }

  descargar(): void {
    const url = this.vistaPrevia();
    if (!url) return;
    const enlace = document.createElement('a');
    enlace.href = url; enlace.download = this.nombreArchivo();
    enlace.click();
  }

  async copiar(texto: string, aviso: string): Promise<void> {
    try { await navigator.clipboard.writeText(texto); this.avisos.success(aviso); }
    catch { this.avisos.error('No se pudo copiar. Intenta de nuevo.'); }
  }

  private async prepararTarjeta(): Promise<void> {
    this.generando.set(true);
    try {
      this.tarjeta = await generarTarjetaHistoria({
        producto: this.producto,
        negocio: this.negocio(),
        telefono: this.telefono(),
        enlace: this.enlaceVisible,
        colorAcento: this.config.config()?.strCfgColorPrimario?.trim() || '#a64f36',
      });
      this.vistaPrevia.set(URL.createObjectURL(this.tarjeta));
    } catch { this.avisos.error('No se pudo preparar la imagen para compartir.'); }
    finally { this.generando.set(false); }
  }

  private archivo(): File { return new File([this.tarjeta!], this.nombreArchivo(), { type: 'image/jpeg' }); }
  private nombreArchivo(): string {
    const base = this.producto.nombre.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    return `${base || 'producto'}-estado.jpg`;
  }
}
