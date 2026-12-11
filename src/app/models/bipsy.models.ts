/**
 * Contrato con la API de Bipsy.
 *
 * Espejo de `bipsy-mobile-app/packages/gipsi_api/lib/src/models/*.dart`.
 * Cambiar un DTO del backend obliga a actualizar los dos ficheros.
 */

// ----- CATEGORIES --------------------

export interface CategoryResponse {
  id: number;
  code: string;
  name: string;
  description?: string;
  active: boolean;
}

// ----- BRANDING (PLAN QUALITY) --------------------

/**
 * Personalización visible de un negocio (plan Quality).
 *
 * La filtra el servidor por plan: lo que no cubre la suscripción no llega, así
 * que si el objeto está presente se pinta sin comprobar nada más. Ausente =
 * aspecto normal de Bipsy.
 *
 * Los códigos son los enums del backend (AvatarFrame, CoverEffect,
 * CardEffect, NameEffect, ShowcaseSection). Se tipan como string y no como
 * unión cerrada a propósito: la web no dibuja los efectos —hoy son solo de las
 * apps— y una unión obligaría a tocar este fichero cada vez que se añade uno.
 */
export interface BusinessBranding {
  accentColor?: string;
  animatedProfileUrl?: string;
  animatedCoverUrl?: string;
  avatarFrame: string;
  coverEffect: string;
  cardEffect: string;
  nameEffect: string;
  sectionOrder: string[];
}

// ----- BUSINESSES --------------------

export interface BusinessCategoryRef {
  id: number;
  code: string;
  name: string;
  primary: boolean;
}

/**
 * Por qué un negocio aparece donde aparece en Explorar.
 *
 * **Solo viaja en las filas de Explorar.** En el resto de respuestas es
 * `undefined`, que no significa "no destacado" sino "no preguntado".
 */
export interface BusinessDiscovery {
  featured: boolean;
  /** `QUALITY_PLAN` o `MERIT`. */
  featuredReason?: string;
  recentlyOpened: boolean;
  distanceKm?: number;
  /** El cliente ya ha reservado aquí. Solo en favoritos y habituales. */
  previouslyBooked?: boolean;
  /** Última cita aquí, para que "volver a reservar" entre con todo puesto. */
  lastServiceId?: number;
  lastWorkerId?: number;
}

export interface BusinessResponse {
  id: number;
  name: string;
  /** Su subdominio, <subdomain>.bipsy.es (backend V131): lo que se comparte. Redirige a su ficha. */
  subdomain?: string | null;
  email?: string;
  username?: string;
  phone?: string;
  cif?: string;
  /** Opcional: un negocio a domicilio no tiene local y no guarda dirección. */
  address?: string;
  city?: string;
  province?: string;
  /** Va a donde esté el cliente: no tiene calle propia que enseñar. */
  worksAtHome?: boolean;
  latitude?: number;
  longitude?: number;
  description?: string;
  profileImageUrl?: string;
  coverImageUrl?: string;
  autonomous: boolean;
  autoAccept?: boolean;
  setupComplete?: boolean;
  availabilityHorizonDays?: number;
  /** Tope de citas pendientes por cliente. Viaja en la respuesta pública. */
  bookingLimitEnabled?: boolean;
  bookingLimitPerCustomer?: number;
  waitlistEnabled?: boolean;
  chatEnabled?: boolean;
  averageRating?: number;
  reviewCount?: number;
  /** La principal siempre la primera. */
  categories?: BusinessCategoryRef[];
  /** Exige tarjeta guardada para poder reservar. */
  requiresCard?: boolean;
  cancellationFeePercent?: number;
  cancellationWindowHours?: number;
  branding?: BusinessBranding;
  discovery?: BusinessDiscovery;
  /**
   * Sello «Verificado por Bipsy» (backend V123): concedido y con los cobros
   * activos. Viaja en todas las respuestas públicas; si es true, el nombre
   * lleva el tick.
   */
  verified?: boolean;
  /**
   * Si el cliente en sesión tiene bloqueado a este negocio. Solo llega en la
   * ficha (`GET /businesses/{id}`) y con sesión de cliente; decide si la
   * bandera ofrece «Bloquear» o «Desbloquear».
   */
  blockedByMe?: boolean;
}

/** Un negocio bloqueado, de `GET /customers/me/blocked-businesses`. */
export interface BlockedBusiness {
  id: number;
  name: string;
  profileImageUrl?: string;
}

/** Categoría principal, o la primera si ninguna viene marcada. */
export function primaryCategory(business: BusinessResponse): BusinessCategoryRef | undefined {
  const list = business.categories ?? [];
  return list.find(c => c.primary) ?? list[0];
}

/** Cancelar tarde tiene coste. Sin tarjeta no hay con qué cobrar. */
export function chargesCancellation(business: BusinessResponse): boolean {
  return !!business.requiresCard && (business.cancellationFeePercent ?? 0) > 0;
}

/**
 * Lo que se enseña donde va la ubicación de un negocio.
 *
 * Port de `BusinessLocationLabel` (gipsi_api). Existe porque `address` no está
 * normalizada: los negocios dados de alta antes de la V33 guardaron la
 * dirección completa de Google ("C. Sierpes, 1, Casco Antiguo, 41004 Sevilla,
 * España"), y añadirle la ciudad al lado producía "…Sevilla, España, Sevilla".
 */
export function businessLocationDisplay(business: BusinessResponse): string {
  if (business.worksAtHome) {
    return 'A domicilio';
  }

  const street = (business.address ?? '').trim();
  const town = (business.city ?? business.province ?? '').trim();

  if (street.length === 0) {
    return town;
  }

  const cleaned = trimCountry(street);
  if (town.length === 0 || cleaned.toLowerCase().includes(town.toLowerCase())) {
    return cleaned;
  }
  return `${cleaned}, ${town}`;
}

/** Quita el ", España" del final: alarga la línea hasta cortarla y no aporta. */
function trimCountry(value: string): string {
  const trimmed = value.trim();
  const suffix = ', españa';
  if (trimmed.toLowerCase().endsWith(suffix)) {
    return trimmed.slice(0, trimmed.length - suffix.length).trim();
  }
  return trimmed;
}

// ----- SERVICES --------------------

export interface ServiceResponse {
  id: number;
  businessId: number;
  businessName?: string;
  name: string;
  description?: string;
  price: number;
  duration: number;
  active: boolean;
  imageUrl?: string;
  workerIds?: number[];
  averageRating?: number;
  reviewCount?: number;
  /** Dónde se presta EN VIGOR (ya con lo que manda el negocio). No mirar `serviceModeIntent`. */
  serviceMode?: 'AT_BUSINESS' | 'AT_CUSTOMER' | 'BOTH';
  /** Recargo por ir a casa del cliente, en céntimos. Viene a 0 si no se desplaza. */
  homeSurchargeCents?: number;
  /**
   * Precio variable (V137): con `VARIABLE`, `price` es el mínimo y `priceMax`
   * el máximo. Un servidor anterior no manda nada y todo es precio fijo.
   */
  priceType?: 'FIXED' | 'VARIABLE';
  priceMax?: number | null;
  variablePriceMoment?: VariablePriceMoment | null;
  /**
   * Precios por temporada (V147), por fecha de inicio. Pueden venir ya
   * terminados: el servidor no filtra por fecha. Un servidor anterior no los
   * manda.
   */
  specialPrices?: SpecialPrice[];
}

/**
 * Un precio especial: para las citas entre `startDate` y `endDate` (los dos
 * incluidos, «2026-12-01») el servicio cuesta `price`, sin el recargo a
 * domicilio, que va encima. Manda la fecha de la CITA.
 */
export interface SpecialPrice {
  startDate: string;
  endDate: string;
  price: number;
}

export type VariablePriceMoment = 'ON_ACCEPT' | 'ON_ARRIVAL';

/** El máximo de un servicio de precio variable, o null si es fijo. */
export function servicePriceMax(service: ServiceResponse): number | null {
  return service.priceType === 'VARIABLE' && typeof service.priceMax === 'number'
    ? service.priceMax
    : null;
}

/** El rango de una cita de precio variable (V137), tal como lo congeló. */
export interface VariablePriceView {
  minCents: number;
  maxCents: number;
  /** El negocio todavía no ha puesto el precio final. */
  pending: boolean;
  moment?: VariablePriceMoment | null;
}

// ----- WORKERS --------------------

export interface WorkerResponse {
  id: number;
  name: string;
  email?: string;
  username?: string;
  phone?: string;
  businessId?: number;
  available: boolean;
  autoAccept?: boolean;
  allowOvertime?: boolean;
  profileImageUrl?: string;
}

// ----- AVAILABILITY --------------------

export type SlotUnavailableReason =
  | 'BOOKED'
  | 'OUT_OF_SCHEDULE'
  | 'TIME_OFF'
  | 'OVERTIME_NOT_ALLOWED'
  | 'WORKER_UNAVAILABLE';

export interface AvailabilitySlot {
  /** "HH:mm". El backend manda "HH:mm:ss"; el repositorio recorta. */
  start: string;
  end: string;
  available: boolean;
  reason?: SlotUnavailableReason;
  availableWorkerIds?: number[];
}

export interface AvailabilityResponse {
  serviceId: number;
  workerId?: number;
  date: string;
  slotMinutes: number;
  serviceDuration: number;
  slots: AvailabilitySlot[];
}

// ----- SCHEDULE --------------------

/**
 * Un tramo de horario.
 *
 * ⚠️ **`dayOfWeek` llega por NOMBRE** (`"MONDAY"`), no como número, y **un día
 * puede tener varios tramos** (mañana y tarde son dos filas). Un día sin
 * ninguno está cerrado: no hay campo `active` que mirar.
 */
export interface ScheduleDayResponse {
  id?: number;
  actorId?: number;
  dayOfWeek: string;
  startTime?: string;
  endTime?: string;
}

/**
 * Un horario especial del negocio (V146): unas fechas con otro horario.
 * Rango inclusivo (`YYYY-MM-DD`). Un día de la semana sin tramos en `slots`
 * es un día cerrado dentro del periodo. Llegan el actual y los próximos.
 */
export interface SpecialHoursResponse {
  startDate: string;
  endDate: string;
  note?: string | null;
  slots: ScheduleDayResponse[];
}

// ----- POLICIES --------------------

export interface BusinessPolicy {
  id: number;
  text: string;
  templateId?: number;
  custom: boolean;
  displayOrder: number;
}

export interface BusinessPolicyGroup {
  categoryId: number;
  code?: string;
  name: string;
  icon?: string;
  custom: boolean;
  displayOrder: number;
  policies: BusinessPolicy[];
}

// ----- PORTFOLIO --------------------

export interface PortfolioItem {
  id: number;
  /** El campo se llama `url`, no `imageUrl`. Llega relativa a la API. */
  url: string;
  caption?: string;
  serviceId?: number;
  serviceName?: string;
  displayOrder: number;
}

// ----- BOOKINGS --------------------

export type BookingStatus = 'PENDING' | 'CONFIRMED' | 'CANCELED' | 'NO_SHOW';

export interface BookingResponse {
  id: number;
  businessId: number;
  businessName?: string;
  customerId: number;
  serviceId: number;
  serviceName: string;
  serviceImageUrl?: string;
  /** Si desde esta cita se puede valorar ahora mismo. Lo decide el servidor. */
  canReview?: boolean;
  workerId?: number;
  workerName?: string;
  /** ISO-8601 local, sin zona. */
  startDateTime: string;
  endDateTime: string;
  price?: number;
  priceCents?: number | null;
  /** El rango si es de precio variable (V137). Con `pending`, `priceCents` es el mínimo. */
  variablePrice?: VariablePriceView | null;
  status: BookingStatus;
  notes?: string;
  cancelReason?: string;
  /** Si el negocio acepta mensajes: con false el hilo responde 403. */
  businessChatEnabled?: boolean;
  /** Dónde se presta: en el local o en casa del cliente. */
  servicePlace?: 'AT_BUSINESS' | 'AT_CUSTOMER';
  /**
   * A dónde ir, o null. Null vale para las dos cosas a propósito: la cita es
   * en el local, o es a domicilio y no hay dirección guardada (las de antes de
   * la V94). Que sea a domicilio lo dice `servicePlace`.
   */
  address?: BookingResponseAddress | null;
  /** Quien se presenta, si no es el titular. Null = viene quien reservó. */
  attendeeName?: string | null;
  /** El cambio de hora que pide el negocio y espera respuesta, o null (V135). */
  changeProposal?: ChangeProposalView | null;
}

/**
 * Un cambio de hora que pide el negocio (V135). La cita NO cambia hasta que el
 * cliente contesta; si no contesta antes de `expiresAt`, se queda como está.
 */
export interface ChangeProposalView {
  /** NEW_TIME: una hora concreta. PICK_NEW_TIME: que la elija el cliente. */
  kind: 'NEW_TIME' | 'PICK_NEW_TIME';
  /** ISO local sin zona. Null en PICK_NEW_TIME. */
  proposedStart?: string | null;
  proposedEnd?: string | null;
  proposedWorkerId?: number | null;
  proposedWorkerName?: string | null;
  /** Instant con Z. */
  expiresAt: string;
  message?: string | null;
}

/** `AddressDto` tal como viaja en la cita. `oneLine` lo compone el servidor. */
export interface BookingResponseAddress {
  address?: string;
  details?: string;
  city?: string;
  province?: string;
  postalCode?: string;
  latitude?: number;
  longitude?: number;
  placeId?: string;
  oneLine?: string;
}

export interface CreateBookingRequest {
  serviceId: number;
  workerId?: number;
  /** ISO-8601 **sin zona**: en UTC la cita se desplazaría en la agenda. */
  startDateTime: string;
  notes?: string;
  /**
   * El cliente ha aceptado la política de cancelación del negocio.
   *
   * El servidor solo lo exige cuando ese negocio cobra por cancelar, y lo
   * guarda junto con la fecha y la IP: es la prueba con la que se contesta si
   * el cliente reclama después ese cobro a su banco.
   */
  acceptedPolicy: boolean;
  /**
   * Que esta web ya enseña el precio de cada día (V147). Sin él, el servidor
   * no deja reservar un día con precio especial más caro que el normal.
   */
  knowsSpecialPrices?: boolean;
}

export interface RescheduleBookingRequest {
  startDateTime: string;
  workerId?: number;
}

export interface CancellationFee {
  willCharge: boolean;
  amountCents: number;
  currency: string;
  feePercent: number;
  windowHours: number;
  hoursBeforeStart: number;
  /**
   * Lo que cobraría la política en cuanto se entre en la ventana. Aparte de
   * `feePercent`/`amountCents`, que son lo que cuesta AHORA, para poder avisar
   * antes de que sea tarde. A 0 si este negocio no cobra.
   */
  policyFeePercent?: number;
  policyAmountCents?: number;
  /** Hasta cuándo se cancela gratis. `LocalDateTime` sin zona; null sin política. */
  freeUntil?: string | null;
}

/**
 * Precio de la cita en euros, o null. El servidor lo manda como `priceCents`;
 * `price` queda por compatibilidad con respuestas antiguas.
 */
export function bookingPrice(booking: BookingResponse): number | null {
  if (typeof booking.priceCents === 'number') return booking.priceCents / 100;
  return typeof booking.price === 'number' ? booking.price : null;
}


/** Una cita está viva mientras no se haya cancelado ni marcado como no-show. */
export function isBookingActive(booking: BookingResponse): boolean {
  return booking.status === 'PENDING' || booking.status === 'CONFIRMED';
}

// ----- REVIEWS --------------------

/**
 * ⚠️ El autor llega como `customerName` y su foto como
 * `customerProfileImageUrl` (ReviewDtos.java). La web leía `authorName` y
 * todas las reseñas salían firmadas por «Cliente».
 */
export interface ReviewResponse {
  id: number;
  businessId: number;
  bookingId?: number;
  customerId?: number;
  customerName?: string;
  customerProfileImageUrl?: string;
  serviceId?: number;
  rating: number;
  comment?: string;
  serviceName?: string;
  /** Instante UTC. */
  createdAt?: string;
  updatedAt?: string;
  reply?: string;
  repliedAt?: string;
  /** Solo en los datos de demostración antiguos. */
  authorName?: string;
}

/** Nombre del autor de una reseña, con la reserva de siempre. */
export function reviewAuthor(review: ReviewResponse): string {
  return (review.customerName || review.authorName || 'Cliente').trim();
}

export interface CreateReviewRequest {
  bookingId: number;
  rating: number;
  comment?: string;
}

// ----- REPORTES --------------------

/** `ReportReason` del backend, sin `NO_SHOW`: ese lo usa el negocio. */
export type ReportReason = 'FAKE_REVIEW' | 'FRAUD' | 'INAPPROPRIATE_BEHAVIOR' | 'SPAM' | 'OTHER';

export interface CreateReportRequest {
  reportedId: number;
  targetType: 'BUSINESS' | 'CUSTOMER';
  reason: ReportReason;
  description?: string;
}

/** Los motivos en el orden y con el texto de `ReportBusinessSheet`. */
export const REPORT_REASONS: { code: ReportReason; label: string; icon: string }[] = [
  { code: 'FAKE_REVIEW', label: 'Reseña falsa', icon: 'rate_review' },
  { code: 'FRAUD', label: 'Fraude o estafa', icon: 'gpp_bad' },
  { code: 'INAPPROPRIATE_BEHAVIOR', label: 'Comportamiento inapropiado', icon: 'block' },
  { code: 'SPAM', label: 'Spam', icon: 'report' },
  { code: 'OTHER', label: 'Otro motivo', icon: 'more_horiz' },
];

// ----- PAGINACIÓN --------------------

export interface PageResponse<T> {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  first: boolean;
  last: boolean;
}

// ----- AUTH --------------------

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  tokenType: string;
  expiresInMs: number;
  username: string;
  role: string;
  actorId: number;
}

export interface LoginRequest {
  /** El servidor acepta correo o nombre de usuario en el mismo campo. */
  username: string;
  password: string;
}

/**
 * Último paso del alta: los datos, con el correo ya verificado.
 *
 * No lleva email. El correo va DENTRO de `signupToken`, que se obtiene
 * acertando el código enviado a esa dirección; si viajara aparte, bastaría con
 * cambiarlo para crear una cuenta con el correo de otro.
 */
export interface RegisterCustomerRequest {
  signupToken: string;
  name: string;
  password: string;
  /** Opcional desde el 3/11/2026. */
  phone?: string;
  referralCode?: string;
}

export interface SendCodeResult {
  /**
   * Segundos que faltan para poder pedir otro código.
   *
   * Lo dice el servidor y no se calcula aquí: si la web ofreciera reenviar
   * antes de tiempo, el usuario recibiría un error por pulsar justo lo que se
   * le estaba ofreciendo.
   */
  resendInSeconds: number;
}

export interface VerifyCodeResult {
  signupToken: string;
}

// ----- ME / PERFIL --------------------

/** Perfil del cliente: `GET /customers/me`. Trae también sus favoritos. */
export interface CustomerProfile {
  id: number;
  name: string;
  email: string;
  username: string;
  /** Null si no lo dio: es opcional. */
  phone?: string | null;
  profileImageUrl?: string;
  city?: string;
  province?: string;
  favoriteBusinessIds?: number[];
  favoriteServiceIds?: number[];
}

/** Respuesta polimórfica de `GET /me`. `profile` depende del rol. */
export interface MeResponse {
  id: number;
  username: string;
  email: string;
  name: string;
  /** Null en un cliente que no lo dio. */
  phone?: string | null;
  role: string;
  emailVerified?: boolean;
  /** Cómo se creó la cuenta: `LOCAL` (correo + contraseña) o `GOOGLE`. */
  authProvider?: 'LOCAL' | 'GOOGLE';
  googleLinked?: boolean;
  /**
   * Entra con Apple. Si es su ÚNICA forma de entrar (sin contraseña ni
   * Google), no se le ofrece crear contraseña: el servidor no lo admite.
   */
  appleLinked?: boolean;
  /**
   * Si la cuenta tiene contraseña propia, y por tanto puede cambiarla en vez
   * de crearla. Lo dice el servidor: no se deduce del proveedor, porque quien
   * entró con Google puede haberse creado una después.
   */
  hasPassword?: boolean;
  profile?: Record<string, unknown>;
}

/** Vista de sesión que consume la UI. */
export interface UserProfileDto {
  id?: number;
  email?: string;
  name?: string;
  username?: string;
  role?: string;
  phone?: string;
  profileImageUrl?: string;
  city?: string;
  province?: string;
  initials?: string;
  /** Decide si "Cambiar contraseña" se ofrece o se esconde. */
  hasPassword?: boolean;
  authProvider?: string;
}

export interface PrivacySettings {
  newsletterBipsy: boolean;
  newsletterGiralabs: boolean;
}

// ----- CHAT --------------------

/** Lado de la conversación. Nunca se compara contra el rol del usuario. */
export type ChatSide = 'CUSTOMER' | 'BUSINESS' | 'SYSTEM';

/** SERVICE y BOOKING_PROPOSAL los manda el negocio desde el hilo (V136). */
export type ChatMessageKind = 'TEXT' | 'IMAGE' | 'FILE' | 'SYSTEM' | 'SERVICE' | 'BOOKING_PROPOSAL';

/**
 * Archivo de un mensaje.
 *
 * `url` apunta a un endpoint **autenticado**: estos archivos viven en el
 * almacén privado y exigen cabecera `Authorization`, así que NO se pueden
 * pintar con `<img src>`. Hay que bajarlos con el cliente y hacer un
 * `URL.createObjectURL`.
 */
export interface ChatAttachmentView {
  filename: string;
  contentType: string;
  sizeBytes: number;
  url: string;
}

/** Cita citada en un mensaje, ya resuelta por el backend. */
export interface BookingContextView {
  id: number;
  serviceName: string;
  startDateTime: string;
  status: string;
  /** Hasta cuándo puede aceptarla, si espera al cliente (V136). Instant con Z. */
  confirmExpiresAt?: string | null;
}

/** El servicio que recomienda el negocio en el hilo (V136). */
export interface ServiceContextView {
  id: number;
  name: string;
  priceCents?: number | null;
  /** Máximo si es de precio variable (V137); `priceCents` es entonces el mínimo. */
  priceMaxCents?: number | null;
  durationMinutes?: number | null;
  imageUrl?: string | null;
  active: boolean;
}

export interface ChatMessageResponse {
  id: number;
  side: ChatSide;
  kind: ChatMessageKind;
  body?: string;
  /**
   * Quien firma. Al cliente le llega SOLO en los mensajes de un trabajador,
   * para ponerle cara a quien atiende; los del dueño llegan sin firma, porque
   * como cuenta se llama igual que su negocio y su foto ya es la del hilo.
   */
  senderId?: number;
  senderName?: string;
  senderImageUrl?: string;
  attachment?: ChatAttachmentView;
  booking?: BookingContextView;
  /** El servicio recomendado, en un mensaje SERVICE (V136). */
  service?: ServiceContextView | null;
  clientMessageId?: string;
  createdAt: string;
  /** Solo local: burbuja optimista que aún no ha confirmado el servidor. */
  pending?: boolean;
  /** Solo local: el envío falló y se ofrece reintentar. */
  failed?: boolean;
}

export interface ConversationResponse {
  id: number;
  businessId: number;
  customerId: number;
  /** La otra parte vista desde quien pregunta. Lo resuelve el backend. */
  otherPartyName: string;
  otherPartyImageUrl?: string;
  lastMessagePreview?: string;
  lastMessageSide?: ChatSide;
  lastMessageAt?: string;
  unread: number;
  otherLastReadAt?: string;
  otherLastDeliveredAt?: string;
  /**
   * Si se puede escribir AHORA en este hilo.
   *
   * El derecho caduca: sin cita viva ni visita dentro de la ventana, el hilo
   * queda de solo lectura. Lo decide el servidor; la web solo pinta el campo
   * bloqueado en vez de dejar escribir algo que va a rebotar.
   */
  canWrite?: boolean;
  /**
   * Solo para el cliente: el hilo está cerrado porque él ha bloqueado al
   * negocio, no porque falte una cita. Separa los dos avisos.
   */
  blockedByMe?: boolean;
  createdAt: string;
  /**
   * El trabajador que contestó el último, para ponerle cara en el hilo y en
   * la bandeja. Ausente si fue el dueño o aún no ha contestado nadie: entonces
   * atiende «el negocio».
   */
  handlerName?: string;
  handlerImageUrl?: string;
}

/** Quien atiende un hilo ahora: el trabajador que contestó el último. */
export interface ChatHandler {
  name: string;
  imageUrl?: string;
}

/**
 * Quien atiende, a partir de lo que hay en pantalla. Port de
 * `currentChatHandler` (apps/gipsi, chat_providers.dart).
 *
 * Manda el último mensaje del negocio que se tiene: si lo firma un
 * trabajador, es él; si llega sin firma, lo escribió el dueño y atiende «el
 * negocio» (null). Sin ningún mensaje del negocio cargado se usa lo que trajo
 * la conversación, que el servidor calcula sobre el historial entero.
 *
 * [messages] va del más viejo al más nuevo, como los pinta el hilo.
 */
export function currentChatHandler(
  messages: ChatMessageResponse[],
  conversation?: ConversationResponse | null,
): ChatHandler | null {
  for (let i = messages.length - 1; i >= 0; i--) {
    const m = messages[i];
    if (m.side !== 'BUSINESS') continue;
    return m.senderName ? { name: m.senderName, imageUrl: m.senderImageUrl } : null;
  }
  return conversation?.handlerName
    ? { name: conversation.handlerName, imageUrl: conversation.handlerImageUrl }
    : null;
}

// ----- LISTA DE ESPERA --------------------

/** El cliente solo llega a ver `WAITING` y `OFFERED`; el resto son finales. */
export type WaitlistStatus = 'WAITING' | 'OFFERED' | 'BOOKED' | 'CANCELED' | 'EXPIRED';

/**
 * En qué punto está un aviso de hueco libre.
 *
 * `LOST` es "se lo quedó otro antes de que respondieras": el hueco nunca se
 * bloquea mientras el aviso está vivo. No cuenta como fallo del cliente.
 */
export type WaitlistOfferStatus = 'PENDING' | 'ACCEPTED' | 'DECLINED' | 'EXPIRED' | 'LOST';

/**
 * Franja del día que le vale al cliente.
 *
 * Los cortes son los mismos con los que el paso de hora agrupa los huecos
 * (mañana < 14:00, tarde < 20:00, noche): lo que se elige aquí es exactamente
 * lo que se ve al reservar.
 */
export type TimeBand = 'MORNING' | 'AFTERNOON' | 'EVENING';

export interface JoinWaitlistRequest {
  serviceId: number;
  /** Ausente = le vale cualquier profesional. Es lo que más huecos casa. */
  workerId?: number;
  /** `yyyy-MM-dd`. */
  dateFrom: string;
  dateTo: string;
  /** Vacío = cualquier hora. */
  timeBands?: TimeBand[];
  notes?: string;
}

/**
 * Una espera, vista por el cliente que la pidió.
 *
 * **No trae su posición en la lista.** El orden existe y el negocio lo maneja,
 * pero al cliente solo le serviría para desanimarse o para discutir un puesto
 * que no controla.
 */
export interface WaitlistEntry {
  id: number;
  businessId: number;
  businessName: string;
  businessImageUrl?: string;
  serviceId: number;
  serviceName: string;
  serviceDuration: number;
  workerId?: number;
  workerName?: string;
  dateFrom: string;
  dateTo: string;
  timeBands?: TimeBand[];
  notes?: string;
  status: WaitlistStatus;
  resultingBookingId?: number;
}

export interface WaitlistOffer {
  id: number;
  entryId: number;
  businessId: number;
  businessName: string;
  serviceId: number;
  serviceName: string;
  workerId?: number;
  workerName?: string;
  slotStart: string;
  slotEnd: string;
  status: WaitlistOfferStatus;
  /** Instante en UTC. Nunca pasa de la hora de la cita. */
  expiresAt: string;
  priceCents?: number;
  /** Máximo si el servicio es de precio variable (V137). */
  priceMaxCents?: number | null;
  /** Si hay que aceptar la política de cancelación para quedarse el hueco. */
  requiresPolicyConsent: boolean;
  policyText?: string;
  bookingId?: number;
}

/** Cuánto queda del plazo, en milisegundos. Cero o menos = ya vencido. */
export function offerTimeLeftMs(offer: WaitlistOffer): number {
  return new Date(offer.expiresAt).getTime() - Date.now();
}

export function isOfferOpen(offer: WaitlistOffer): boolean {
  return offer.status === 'PENDING' && offerTimeLeftMs(offer) > 0;
}

// ----- PAGOS --------------------

/**
 * Configuración de pagos del cliente.
 *
 * Sin `STRIPE_SECRET_KEY` en el backend responde `enabled: false` y **la web
 * esconde toda la sección** en vez de fallar — mismo criterio que con Firebase,
 * Resend y Google Maps.
 */
export interface PaymentConfig {
  enabled: boolean;
  publishableKey?: string;
}

export interface PaymentMethodResponse {
  id: number;
  brand?: string;
  last4?: string;
  expMonth?: number;
  expYear?: number;
  isDefault: boolean;
  /**
   * Si se queda guardada para próximas reservas.
   *
   * En false la tarjeta sigue valiendo para la cita que se está reservando —es
   * la garantía con la que el negocio cobra una cancelación tardía— y se
   * retira sola cuando ninguna cita del cliente pueda ya generar un cargo.
   */
  keepSaved?: boolean;
}

/** "VISA •••• 4242" */
export function cardLabel(method: PaymentMethodResponse): string {
  const brand = (method.brand ?? 'Tarjeta').toUpperCase();
  return method.last4 ? `${brand} •••• ${method.last4}` : brand;
}

export type PaymentStatus = 'PENDING' | 'SUCCEEDED' | 'FAILED' | 'REQUIRES_ACTION' | 'REFUNDED';

export interface PaymentResponse {
  id: number;
  /** `CANCELLATION_FEE`, `RESCHEDULE_FEE` o `NO_SHOW_FEE`. */
  kind: string;
  status: PaymentStatus;
  amountCents: number;
  currency: string;
  description?: string;
  businessId?: number;
  businessName?: string;
  bookingId?: number;
  failureReason?: string;
  /** ⚠️ Es un `Instant`, o sea **UTC** (`…Z`). Hay que pasarlo a hora local. */
  createdAt: string;
}

// ----- MANTENIMIENTO --------------------

/** Respuesta de `GET /maintenance/status`. */
export interface MaintenanceStatus {
  site: string;
  maintenance: boolean;
  /** El mantenimiento está puesto, pero el pase enviado deja entrar. */
  bypass: boolean;
  /** Lo que el equipo quiera contar mientras dura. */
  message: string | null;
}

/** Respuesta de `POST /maintenance/unlock`: el pase del equipo. */
export interface MaintenanceUnlock {
  token: string;
  expiresAt: string;
}

// ============================================================
// LA CITA DE QUIEN NO TIENE CUENTA (V107)
// ============================================================
//
// Reservar sin cuenta NO existe: la reserva desde la web exige entrar. Esto es
// la cita que el negocio teclea en su agenda para alguien que no se baja apps,
// y que esa persona gestiona desde el enlace de su correo.

/**
 * Una cita de invitado, entera.
 *
 * Viene completa a proposito: la pinta una pagina sin sesion, que no puede
 * pedir el negocio ni el servicio aparte.
 */
export interface GuestBookingResponse {
  bookingId: number;
  /** Solo al crearla. Al leerla ya lo tiene quien pregunta. */
  token?: string;
  status: BookingStatus;
  businessName: string;
  businessId: number;
  serviceName: string;
  workerName?: string;
  holderName: string;
  startDateTime: string;
  endDateTime: string;
  priceCents: number;
  /** El rango si es de precio variable (V137). Con `pending`, `priceCents` es el mínimo. */
  variablePrice?: VariablePriceView | null;
  servicePlace?: string;
  address?: string;
  cancelReason?: string;
  /** Lo decide el servidor: el navegador puede estar en otra zona horaria. */
  past: boolean;
  cancellable: boolean;
  policyText?: string;
  /** Lo cobrado por cancelar tarde, en centimos. 0 casi siempre. */
  feeChargedCents: number;
  /** El cambio de hora que le pide el negocio, o null (V135). */
  changeProposal?: ChangeProposalView | null;
}
