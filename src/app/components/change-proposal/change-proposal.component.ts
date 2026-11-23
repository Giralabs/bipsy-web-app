import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ButtonComponent } from '../button/button.component';
import { ChangeProposalView } from '../../models/bipsy.models';
import { longDate, parseLocal, time } from '../../shared/dates';

/**
 * El cambio de hora que pide el negocio (V135), con lo que se puede contestar.
 *
 * Lo usan el detalle de la cita del cliente con cuenta y la página del
 * invitado: pinta lo mismo y deja a cada uno decidir qué hace «Elegir otra
 * hora» —el primero va a la pantalla de cambiar la hora; el invitado, que no
 * tiene esa pantalla, elige en la suya—.
 *
 * Siempre dice qué pasa si no contesta: su cita se queda como está. Es lo que
 * evita que lo lea como que le han quitado la cita.
 */
@Component({
  selector: 'app-change-proposal',
  standalone: true,
  imports: [CommonModule, ButtonComponent],
  template: `
    <section class="cp" aria-live="polite">
      <h2 class="cp__title">
        <span class="material-symbols-rounded" aria-hidden="true">schedule_send</span>
        {{ isNewTime ? 'Te proponen otra hora' : 'Te piden cambiar la hora' }}
      </h2>

      @if (isNewTime && proposal.proposedStart) {
        <dl class="cp__rows">
          <div class="cp__row"><dt>Ahora</dt><dd>{{ when(currentStart) }}</dd></div>
          <div class="cp__row cp__row--new"><dt>Propuesta</dt><dd>{{ when(proposal.proposedStart) }}</dd></div>
          @if (otherProfessional) {
            <div class="cp__row"><dt>Con</dt><dd>{{ proposal.proposedWorkerName }}</dd></div>
          }
        </dl>
      } @else {
        <p class="cp__body">
          El negocio necesita cambiar tu cita. Elige otra hora libre: no se te cobra nada por cambiarla.
        </p>
      }

      @if (proposal.message?.trim()) {
        <p class="cp__message">«{{ proposal.message!.trim() }}»</p>
      }

      <p class="cp__deadline">Contesta antes del {{ deadline }}. Si no, tu cita se queda como está.</p>

      <div class="cp__actions">
        @if (isNewTime) {
          <app-button variant="primary" size="large" [fullWidth]="true" icon="check"
                      [loading]="accepting" [disabled]="busy" (onClick)="accept.emit()">
            Aceptar la nueva hora
          </app-button>
        } @else {
          <app-button variant="primary" size="large" [fullWidth]="true" icon="edit_calendar"
                      [disabled]="busy" (onClick)="pick.emit()">
            Elegir otra hora
          </app-button>
        }
        <app-button variant="secondary" size="large" [fullWidth]="true"
                    [loading]="rejecting" [disabled]="busy" (onClick)="reject.emit()">
          Me quedo con mi hora
        </app-button>
      </div>
    </section>
  `,
  styles: [`
    .cp {
      margin: 0 0 24px;
      padding: 18px;
      border-radius: var(--r-md);
      background: var(--clr-field);
      text-align: left;
    }
    .cp__title {
      display: flex;
      align-items: center;
      gap: 8px;
      margin: 0 0 12px;
      font-size: 1rem;
      font-weight: 700;
      color: var(--clr-text);
    }
    .cp__title .material-symbols-rounded { color: var(--clr-mint); }
    .cp__rows { margin: 0 0 12px; display: grid; gap: 6px; }
    .cp__row { display: flex; gap: 8px; font-size: 0.9375rem; }
    .cp__row dt { min-width: 5.5em; color: var(--clr-text-2); }
    .cp__row dd { margin: 0; color: var(--clr-text); }
    .cp__row--new dd { font-weight: 700; }
    .cp__body { margin: 0 0 12px; color: var(--clr-text-2); font-size: 0.9375rem; line-height: 1.55; }
    .cp__message { margin: 0 0 12px; color: var(--clr-text); font-style: italic; }
    .cp__deadline { margin: 0 0 16px; color: var(--clr-text-3); font-size: 0.8125rem; line-height: 1.5; }
    .cp__actions { display: grid; gap: 10px; }
  `],
})
export class ChangeProposalComponent {
  @Input({ required: true }) proposal!: ChangeProposalView;
  /** La hora de la cita AHORA, en ISO local. */
  @Input({ required: true }) currentStart!: string;
  /** Quien la atiende ahora: solo se dice «Con» si la propuesta cambia de persona. */
  @Input() currentWorkerName?: string | null;
  @Input() accepting = false;
  @Input() rejecting = false;

  @Output() accept = new EventEmitter<void>();
  @Output() reject = new EventEmitter<void>();
  @Output() pick = new EventEmitter<void>();

  get isNewTime(): boolean {
    return this.proposal.kind === 'NEW_TIME';
  }

  get busy(): boolean {
    return this.accepting || this.rejecting;
  }

  get otherProfessional(): boolean {
    const name = this.proposal.proposedWorkerName;
    return !!name && name !== this.currentWorkerName;
  }

  /** "Viernes, 4 de diciembre · 12:00". Sin pasar por la zona del navegador. */
  when(iso: string): string {
    const d = parseLocal(iso);
    return `${longDate(d)} · ${time(d)}`;
  }

  /** El plazo viene como instante (con Z): ese sí se pinta en la hora del navegador. */
  get deadline(): string {
    const d = new Date(this.proposal.expiresAt);
    return `${longDate(d)} a las ${time(d)}`;
  }
}
