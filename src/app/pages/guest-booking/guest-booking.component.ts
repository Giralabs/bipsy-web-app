import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute } from '@angular/router';
import { ApiError } from '../../core/api-error';
import { GuestBookingRepository } from '../../repositories/guest-booking.repository';
import { DialogService } from '../../core/dialog.service';
import { GuestBookingResponse } from '../../models/bipsy.models';
import { ButtonComponent } from '../../components/button/button.component';
import { ChangeProposalComponent } from '../../components/change-proposal/change-proposal.component';
import { MonthCalendarComponent } from '../../components/booking-steps/month-calendar.component';
import { SlotGridComponent } from '../../components/booking-steps/slot-grid.component';
import { AvailabilitySlot } from '../../models/bipsy.models';
import { euros, isoDate, isoLocalDateTime, longDate } from '../../shared/dates';
import { bookingPriceLabel } from '../../shared/prices';

/**
 * La cita de quien ha reservado SIN cuenta, por el token de su enlace.
 *
 * Es el destino del correo y lo único que esta persona tiene: no hay «Mis
 * citas» donde buscarla, ni sesión que recuperar. Por eso la página se basta
 * sola —negocio, servicio, día, hora, precio y dirección vienen en la misma
 * respuesta— y por eso el enlace no caduca mientras la cita esté viva.
 *
 * Esto lo servía el backend como HTML escrito a mano en Java. Se trajo aquí para
 * que se parezca al resto del sitio, y de paso para poder limitar la ruta por
 * IP: con HTML, el 429 del limitador le habría soltado un volcado JSON en el
 * navegador.
 *
 * No hay «sí, iré»: la cita ya está reservada y lo único que puede hacer falta
 * es avisar de que no. Hubo ese botón hasta el 3/11/2026 y se quitó porque al
 * negocio le enseñaba como pendiente una cita que no lo estaba.
 *
 * ⚠️ Cancelar es un POST, no un enlace. Gmail y Outlook **pre-cargan** los
 * enlaces de un correo para la vista previa, así que con un GET la cita se
 * cancelaría sola con solo abrirlo.
 */
@Component({
  selector: 'app-guest-booking',
  standalone: true,
  imports: [CommonModule, ButtonComponent, ChangeProposalComponent, MonthCalendarComponent, SlotGridComponent],
  templateUrl: './guest-booking.component.html',
  styleUrl: './guest-booking.component.css',
})
export class GuestBookingComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly guest = inject(GuestBookingRepository);
  private readonly dialog = inject(DialogService);

  booking?: GuestBookingResponse;
  loading = true;
  busy = false;
  error: string | null = null;

  /** El enlace no vale: ni se dice si existió alguna vez. */
  invalidLink = false;

  /** Acaba de cancelarla en esta pantalla. Cambia lo que se le cuenta. */
  justCanceled = false;

  private token = '';

  async ngOnInit(): Promise<void> {
    this.token = this.route.snapshot.paramMap.get('token') ?? '';
    if (!this.token) {
      this.invalidLink = true;
      this.loading = false;
      return;
    }
    await this.load();
  }

  private async load(): Promise<void> {
    this.loading = true;
    try {
      this.booking = await this.guest.byToken(this.token);
    } catch (raw) {
      const error = ApiError.from(raw);
      // 404 es «este enlace no vale», y se dice igual tanto si el token no
      // existió nunca como si la cita se borró: distinguirlo convertiría la
      // página en un oráculo con el que ir probando tokens.
      this.invalidLink = error.isNotFound;
      this.error = this.invalidLink ? null : error.message;
    } finally {
      this.loading = false;
    }
  }

  /**
   * Avisa de que no puede ir.
   *
   * Se confirma antes de hacerlo: el hueco se pierde y, si el negocio cobra por
   * cancelar tarde, puede haber un cargo. Las dos cosas se dicen en la pregunta,
   * no después.
   */
  async cancel(): Promise<void> {
    if (this.busy || !this.booking) return;

    const ok = await this.dialog.confirm({
      title: '¿Avisar de que no puedes ir?',
      message: this.lateFeeWarning ?? 'La cita se anula y el hueco queda libre para otra persona.',
      confirmLabel: 'No puedo ir',
      destructive: true,
    });
    if (!ok) return;

    this.busy = true;
    this.error = null;
    try {
      this.booking = await this.guest.cancel(this.token);
      this.justCanceled = true;
    } catch (raw) {
      this.error = ApiError.from(raw).message;
    } finally {
      this.busy = false;
    }
  }

  // ----- VISTA --------------------

  get canceled(): boolean {
    return this.booking?.status === 'CANCELED';
  }

  get pending(): boolean {
    return this.booking?.status === 'PENDING';
  }

  /** Lo que se le cobró al cancelar, si se le cobró algo. */
  get feeCharged(): string | null {
    const cents = this.booking?.feeChargedCents ?? 0;
    return cents > 0 ? euros(cents / 100) : null;
  }

  /**
   * El aviso de que cancelar ahora puede costar dinero.
   *
   * Sale de la política que viaja con la cita, que es la que aceptó al reservar,
   * y no de la configuración de hoy del negocio: lo que se le puede cobrar es lo
   * que se le anunció.
   */
  get lateFeeWarning(): string | null {
    return this.booking?.policyText ?? null;
  }

  get dayLabel(): string {
    return this.booking ? longDate(new Date(this.booking.startDateTime)) : '';
  }

  get timeLabel(): string {
    // La hora viene en ISO local sin zona: se corta en vez de pasarla por Date,
    // que la interpretaría en la zona del navegador y la movería.
    return this.booking?.startDateTime.slice(11, 16) ?? '';
  }

  get priceLabel(): string {
    // Con rango (V137), «20–35 € · precio a confirmar» hasta que lo pone. Y si
    // no llega precio, nada: antes se pintaba «NaN €».
    return this.booking ? (bookingPriceLabel(this.booking) ?? '') : '';
  }

  // ----- CAMBIO DE HORA QUE PIDE EL NEGOCIO (V135) --------------------
  //
  // El invitado no tiene «Mis citas» ni pantalla de cambiar la hora: contesta
  // aquí, y si le piden que elija, elige aquí también, con los huecos de SU
  // servicio y SU profesional (`/citas/{token}/huecos`).

  acceptingChange = false;
  rejectingChange = false;
  /** Lo que acaba de contestar en esta pantalla: cambia lo que se le cuenta. */
  answered: 'accepted' | 'rejected' | 'picked' | null = null;

  /** Eligiendo hora, cuando se lo han pedido. */
  picking = false;
  pickDay?: Date;
  pickTime?: string;
  slots: AvailabilitySlot[] = [];
  slotsLoading = false;
  slotsError: string | null = null;
  pickSaving = false;
  private slotsSeq = 0;

  /** Desde mañana: el servidor no deja mover a menos de 24 h. */
  readonly firstPickDay = addDays(startOfToday(), 1);
  readonly lastPickDay = addDays(startOfToday(), 90);

  get showProposal(): boolean {
    const b = this.booking;
    return !!b?.changeProposal && !b.past && !this.canceled;
  }

  async acceptChange(): Promise<void> {
    if (this.acceptingChange) return;
    this.acceptingChange = true;
    this.error = null;
    try {
      this.booking = await this.guest.acceptChange(this.token);
      this.answered = 'accepted';
    } catch (raw) {
      this.error = ApiError.from(raw).message;
    } finally {
      this.acceptingChange = false;
    }
  }

  async rejectChange(): Promise<void> {
    if (this.rejectingChange) return;
    this.rejectingChange = true;
    this.error = null;
    try {
      this.booking = await this.guest.rejectChange(this.token);
      this.answered = 'rejected';
      this.picking = false;
    } catch (raw) {
      this.error = ApiError.from(raw).message;
    } finally {
      this.rejectingChange = false;
    }
  }

  startPicking(): void {
    this.picking = true;
    this.error = null;
    this.pickDay = new Date(this.firstPickDay);
    void this.loadSlots();
  }

  choosePickDay(day: Date): void {
    this.pickDay = day;
    this.pickTime = undefined;
    void this.loadSlots();
  }

  choosePickSlot(slot: AvailabilitySlot): void {
    this.pickTime = slot.start;
  }

  async loadSlots(): Promise<void> {
    if (!this.pickDay) return;
    const seq = ++this.slotsSeq;
    this.slotsLoading = true;
    this.slotsError = null;
    this.slots = [];
    try {
      const res = await this.guest.slots(this.token, isoDate(this.pickDay));
      if (seq !== this.slotsSeq) return;
      this.slots = res.slots ?? [];
    } catch (raw) {
      if (seq !== this.slotsSeq) return;
      this.slotsError = ApiError.from(raw).message;
    } finally {
      if (seq === this.slotsSeq) this.slotsLoading = false;
    }
  }

  async confirmPick(): Promise<void> {
    if (!this.pickDay || !this.pickTime || this.pickSaving) return;
    this.pickSaving = true;
    this.error = null;
    try {
      this.booking = await this.guest.pick(this.token, isoLocalDateTime(this.pickDay, this.pickTime));
      this.answered = 'picked';
      this.picking = false;
    } catch (raw) {
      this.error = ApiError.from(raw).message;
    } finally {
      this.pickSaving = false;
    }
  }

  get pickLabel(): string {
    return this.pickDay && this.pickTime ? `Cambiar al ${longDate(this.pickDay)} · ${this.pickTime}` : 'Elige una hora';
  }
}

function startOfToday(): Date {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

function addDays(d: Date, days: number): Date {
  const r = new Date(d);
  r.setDate(r.getDate() + days);
  return r;
}
