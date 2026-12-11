import { Component, DestroyRef, EventEmitter, Input, OnInit, Output, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CommonModule } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { BusinessResponse, businessLocationDisplay } from '../../models/bipsy.models';
import { SessionService } from '../../core/session.service';
import { BipsyService } from '../../services/bipsy.service';
import { businessPath } from '../../shared/slug';
import { fixImageUrl } from '../../shared/image-url';
import { ImgFadeDirective } from '../../shared/img-fade.directive';
import { BusinessPreviewService } from '../../core/business-preview.service';
import { VerifiedBadgeComponent } from '../verified-badge/verified-badge.component';

/**
 * Tarjeta de un negocio. Port de `_GlassHomeCard` (Explorar, app cliente).
 *
 * "Elevación por luz": ni desenfoque, ni borde, ni sombra. La tarjeta se
 * distingue por ser más clara que el suelo. La foto llega a los cantos —con
 * margen se veían dos rectángulos, uno dentro de otro, y parecía un marco— y
 * las insignias que van encima llevan su propio fondo oscuro, así que no hace
 * falta oscurecer media imagen para que se lean.
 *
 * El corazón vive en la propia tarjeta: "Tus favoritos" es la primera fila de
 * la portada, y obligar a abrir la ficha para guardar un sitio era la mitad
 * del camino para llegar a ella.
 */
@Component({
  selector: 'app-business-card',
  standalone: true,
  imports: [CommonModule, RouterLink, ImgFadeDirective, VerifiedBadgeComponent],
  templateUrl: './business-card.component.html',
  styleUrl: './business-card.component.css'
})
export class BusinessCardComponent implements OnInit {
  private readonly previews = inject(BusinessPreviewService);
  private readonly session = inject(SessionService);
  private readonly bipsy = inject(BipsyService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  @Input() business!: BusinessResponse;

  /** En la fila horizontal. Hoy solo condiciona el ancho, que pone el padre. */
  @Input() compact = false;

  /** Ya has reservado aquí: sale el reloj y el botón de repetir. */
  @Input() previouslyBooked = false;

  /** Negocio recién abierto. Puede salir a la vez que el reloj. */
  @Input() isNew = false;

  /** Kilómetros hasta el negocio. Solo llega en la fila ordenada por distancia. */
  @Input() distanceKm: number | null = null;

  /** Sin corazón: en sitios donde guardar no tiene sentido. */
  @Input() showFavorite = true;

  /** Volver a reservar lo mismo. El padre decide a dónde lleva. */
  @Output() rebook = new EventEmitter<BusinessResponse>();

  isFavorite = false;
  favoriteBusy = false;

  ngOnInit(): void {
    // La ficha arranca desde aquí: lo que ya se ve en la tarjeta no se espera.
    this.previews.remember(this.business);
    this.session.favoriteBusinessIds$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(ids => (this.isFavorite = !!this.business && ids.includes(this.business.id)));
  }

  /** Null sin foto: la plantilla pinta el hueco de marca, como la app. */
  get imageUrl(): string | null {
    return fixImageUrl(this.business?.coverImageUrl || this.business?.profileImageUrl);
  }

  /** `/negocio/barberia-el-maestro-3`: el id al final y el nombre delante. */
  get link(): string[] {
    return businessPath(this.business);
  }

  get locationDisplay(): string {
    return businessLocationDisplay(this.business);
  }

  get hasRating(): boolean {
    return typeof this.business?.averageRating === 'number' &&
           this.business.averageRating > 0;
  }

  get ratingDisplay(): string {
    return (this.business?.averageRating ?? 0).toFixed(1).replace('.', ',');
  }

  get reviewCount(): number {
    return this.business?.reviewCount ?? 0;
  }

  /** Un decimal y coma, como `GipsiFormat.distanceKm`. */
  get distanceDisplay(): string | null {
    if (this.distanceKm === null || this.distanceKm === undefined) {
      return null;
    }
    return `${this.distanceKm.toFixed(1).replace('.', ',')} km`;
  }

  /**
   * Con ratón o teclado, pide la ficha por adelantado. Con el dedo no: en el
   * móvil un roce al deslizar la fila no es intención de abrir nada.
   */
  warm(event?: PointerEvent): void {
    if (event && event.pointerType !== 'mouse') return;
    if (this.business?.id != null) this.previews.prefetch(this.business.id);
  }

  onRebookClick(event: MouseEvent): void {
    // La tarjeta entera es un enlace a la ficha: sin esto, repetir la cita
    // navegaría también al negocio y el flujo de reserva se abriría encima.
    event.preventDefault();
    event.stopPropagation();
    this.rebook.emit(this.business);
  }

  async onFavoriteClick(event: MouseEvent): Promise<void> {
    event.preventDefault();
    event.stopPropagation();
    if (this.favoriteBusy) {
      return;
    }
    if (!this.session.isAuthenticated) {
      this.router.navigate(['/acceder'], { queryParams: { returnTo: this.router.url } });
      return;
    }
    this.favoriteBusy = true;
    // Optimista: el corazón cambia al tocarlo y se deshace si el servidor falla.
    const before = this.isFavorite;
    this.isFavorite = !before;
    try {
      this.isFavorite = await this.bipsy.toggleFavorite(this.business.id);
    } catch {
      this.isFavorite = before;
    } finally {
      this.favoriteBusy = false;
    }
  }
}
