import { ChangeDetectionStrategy, Component, Input } from '@angular/core';

/**
 * El sello «Verificado por Bipsy», al lado del nombre de un negocio. Port de
 * `GipsiVerifiedBadge` (gipsi_shared_ui).
 *
 * Solo el icono: va pegado a un nombre que ya ocupa la fila. Lo que dice lo
 * lleva `aria-label`.
 *
 * Lleva los colores del logo y no el acento, para que se lea como de Bipsy en
 * cualquier ficha: en claro el sello es grafito con el tick menta; en oscuro el
 * sello es menta y el tick deja ver el fondo. `onDark` fuerza lo segundo encima
 * de una foto o de un bloque oscuro; `onLight`, lo primero encima del menta.
 *
 * No decide si se enseña: eso es `verified` del negocio, que ya trae
 * descontado que los cobros estén activos.
 */
@Component({
  selector: 'app-verified-badge',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span class="seal" role="img" [class.seal--on-dark]="onDark" [class.seal--on-light]="onLight"
          [style.font-size]="size ? size + 'px' : '0.62em'" [attr.aria-label]="label" [attr.title]="label">
      <span class="seal__tick"></span>
      <span class="material-symbols-rounded fill seal__icon" aria-hidden="true">verified</span>
    </span>
  `,
  styles: [
    `
      :host { display: inline-flex; flex: none; vertical-align: -0.12em; }

      .seal {
        --seal: #2E343B;
        --tick: #C0EED3;
        position: relative;
        display: inline-grid;
        place-items: center;
        width: 1em;
        height: 1em;
        line-height: 1;
      }
      @media (prefers-color-scheme: dark) {
        .seal { --seal: #C0EED3; --tick: transparent; }
      }
      .seal--on-dark,
      .seal--on-dark.seal { --seal: #C0EED3; --tick: transparent; }
      .seal--on-light,
      .seal--on-light.seal { --seal: #2E343B; --tick: #C0EED3; }

      /* El tick del glifo es un hueco: lo que haya detrás es lo que se ve. */
      .seal__tick {
        position: absolute;
        width: 0.5em;
        height: 0.5em;
        border-radius: 50%;
        background: var(--tick);
      }
      .seal__icon {
        position: relative;
        font-size: 1em;
        color: var(--seal);
        font-variation-settings: 'FILL' 1, 'wght' 500, 'opsz' 24;
      }
    `,
  ],
})
export class VerifiedBadgeComponent {
  /** Alto en px. Con `null` va con el texto al que acompaña (0,62 em). */
  @Input() size: number | null = 18;
  @Input() onDark = false;
  @Input() onLight = false;
  @Input() label = 'Verificado por Bipsy';
}
