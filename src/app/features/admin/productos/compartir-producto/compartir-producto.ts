import { Component, computed, DestroyRef, EventEmitter, inject, Input, OnInit, Output, signal } from '@angular/core';
import { LucideCopy, LucideDownload, LucideLink, LucideLoader2, LucideMessageCircle, LucideX } from '@lucide/angular';
import { Producto } from '../../../../models/producto.model';
import { ConfiguracionStore } from '../../../../store/configuracion/configuracion.store';
import { ToastService } from '../../../../shared/components/toast/toast.service';
import { enlaceCompartirProducto } from '../../../../shared/utils/enlace-producto.util';
import { descripcionCorta, generarTarjetaHistoria, textoPrecio } from './tarjeta-historia';

@Component({
  selector: 'app-compartir-producto',
  imports: [LucideCopy, LucideDownload, LucideLink, LucideLoader2, LucideMessageCircle, LucideX],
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
  /** Muestra los pasos para pegar el enlace después de compartir a Facebook. */
  readonly guiaFacebook = signal(false);
  private tarjeta: Blob | null = null;

  readonly negocio = computed(() => this.config.config()?.strCfgNombreNegocio?.trim() || 'Pastelería Tony');
  readonly telefono = computed(() => this.config.telefonos().find(t => t.blnTelPrincipal)?.strTelNumero || this.config.telefonos()[0]?.strTelNumero || null);

  /** Enlace corto con vista previa (foto + nombre) para redes; abre la página del producto. */
  get enlace(): string { return enlaceCompartirProducto(this.producto.id); }
  /** El mismo enlace sin protocolo, para imprimirlo en la imagen. */
  get enlaceVisible(): string { return this.enlace.replace(/^https?:\/\//, ''); }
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

  /** Estado de WhatsApp: la imagen viaja con el mensaje (y el enlace) como texto. */
  async compartirEstadoWhatsApp(): Promise<void> {
    if (!this.tarjeta) return;
    if (!this.puedeCompartirArchivo) {
      this.descargar();
      await this.copiarEnSilencio(this.mensaje);
      this.avisos.info('Imagen descargada y mensaje copiado. Súbela a tu estado y pega el texto.');
      return;
    }
    await this.compartirArchivo(this.mensaje);
  }

  /**
   * Historia de Facebook: Facebook no permite que una web agregue el sticker de enlace,
   * así que copiamos el enlace antes de abrir el menú para que solo haya que pegarlo.
   */
  async compartirHistoriaFacebook(): Promise<void> {
    if (!this.tarjeta) return;
    const copiado = await this.copiarEnSilencio(this.enlace);
    this.guiaFacebook.set(copiado);
    if (!this.puedeCompartirArchivo) {
      this.descargar();
      this.avisos.info(copiado ? 'Imagen descargada y enlace copiado. Súbela como historia y agrega el sticker «Enlace».' : 'Imagen descargada. Súbela como historia.');
      return;
    }
    await this.compartirArchivo();
  }

  private async compartirArchivo(texto?: string): Promise<void> {
    try { await navigator.share(texto ? { files: [this.archivo()], text: texto } : { files: [this.archivo()] }); }
    catch (error) { if ((error as DOMException)?.name !== 'AbortError') this.avisos.error('No se pudo abrir el menú para compartir.'); }
  }

  private async copiarEnSilencio(texto: string): Promise<boolean> {
    try { await navigator.clipboard.writeText(texto); return true; } catch { return false; }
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
