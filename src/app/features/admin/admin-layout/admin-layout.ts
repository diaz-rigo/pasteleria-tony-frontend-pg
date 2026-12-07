import { Component, inject, signal } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
import { LucideArrowLeft, LucideBriefcaseBusiness, LucideExternalLink, LucideImages, LucideLogOut, LucideMenu, LucidePackage, LucideSettings, LucideShoppingBag, LucideTags, LucideUsers, LucideX } from '@lucide/angular';
import { AuthStore } from '../../../store/auth/auth.store';

const SECCIONES: Record<string, string> = {
  productos: 'Productos',
  categorias: 'Categorías',
  sabores: 'Sabores',
  pedidos: 'Pedidos',
  galerias: 'Galerías',
  portafolios: 'Portafolios',
  usuarios: 'Usuarios',
  configuracion: 'Negocio',
};

@Component({
  selector: 'app-admin-layout',
  imports: [NgTemplateOutlet, RouterLink, RouterLinkActive, RouterOutlet, LucideArrowLeft, LucideBriefcaseBusiness, LucideExternalLink, LucideImages, LucideLogOut, LucideMenu, LucidePackage, LucideSettings, LucideShoppingBag, LucideTags, LucideUsers, LucideX],
  templateUrl: './admin-layout.html',
  styleUrl: './admin-layout.css',
})
export class AdminLayout {
  readonly auth = inject(AuthStore);
  private readonly router = inject(Router);
  readonly menuMovil = signal(false);
  /** Nombre de la sección abierta, para que en móvil se sepa dónde se está sin abrir el menú. */
  readonly seccionActual = toSignal(
    this.router.events.pipe(filter(e => e instanceof NavigationEnd), map(() => this.nombreSeccion(this.router.url))),
    { initialValue: this.nombreSeccion(this.router.url) },
  );

  cerrarMenu(): void { this.menuMovil.set(false); }
  logout(): void { this.cerrarMenu(); this.auth.logout(); }

  private nombreSeccion(url: string): string {
    const segmento = url.split(/[?#]/)[0].split('/')[2] ?? '';
    return SECCIONES[segmento] ?? 'Panel de gestión';
  }
}
