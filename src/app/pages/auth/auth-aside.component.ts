import { Component, Input } from '@angular/core';

/**
 * La columna de la izquierda de Entrar, Crear cuenta y Recuperar, solo en
 * escritorio.
 *
 * En el móvil estas pantallas son las de la app: el formulario y nada más. En
 * un monitor eso dejaba una columna de 480 px perdida en el centro de la
 * pantalla; aquí se cuenta en cuatro líneas para qué sirve la cuenta, con Bip.
 *
 * Diseño 2 (diciembre de 2026): es un bloque menta de la marca, igual en los
 * dos temas, con Bip delante de su tienda abajo a la derecha. Las ventajas van
 * en una lista con filetes, sin iconos de relleno.
 */
@Component({
  selector: 'app-auth-aside',
  standalone: true,
  template: `
    <aside class="aa blk-mint" aria-label="Qué puedes hacer con tu cuenta">
      <div class="aa__text">
        <p class="aa__eyebrow">Tu cuenta de Bipsy</p>
        <h2 class="aa__title">{{ title }}</h2>
        <ul class="aa__list">
          <li><strong>Pide cita en segundos,</strong> sin llamar ni esperar respuesta.</li>
          <li><strong>Cambia o cancela</strong> desde Mis citas, con el plazo a la vista.</li>
          <li><strong>Escribe al negocio</strong> por el chat cuando te haga falta.</li>
          <li><strong>La misma cuenta</strong> en la web y en la app.</li>
        </ul>
      </div>
      <img class="aa__bip" src="assets_web/bip-shop-2026-12-520.webp" alt=""
           srcset="assets_web/bip-shop-2026-12-520.webp 520w, assets_web/bip-shop-2026-12-1040.webp 1040w" sizes="300px"
           width="520" height="564" loading="lazy" decoding="async" />
    </aside>
  `,
  styles: [`
    :host { display: contents; }
    .aa {
      position: relative;
      display: flex;
      flex-direction: column;
      padding: 52px 56px 0;
      border-radius: 44px;
      overflow: hidden;
    }
    .aa__text { position: relative; z-index: 1; max-width: 460px; }
    .aa__eyebrow {
      font-size: 0.8125rem;
      font-weight: 800;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: var(--brand-green);
    }
    .aa__title {
      margin-top: 14px;
      font-family: var(--ff-display);
      font-size: clamp(2.25rem, 3.4vw, 3rem);
      font-weight: 800;
      line-height: 0.98;
      letter-spacing: var(--track-tight);
      color: var(--brand-ink);
      text-wrap: balance;
    }
    .aa__list { margin: 32px 0 0; padding: 0; list-style: none; max-width: 400px; }
    .aa__list li {
      padding: 14px 0;
      box-shadow: inset 0 1px 0 rgba(26, 37, 41, 0.12);
      font-size: 1rem;
      font-weight: 500;
      line-height: 1.45;
      color: #33413B;
    }
    .aa__list strong { font-weight: 800; color: var(--brand-ink); }
    /* Bip delante de su tienda, apoyado en el borde de abajo del bloque. */
    .aa__bip {
      align-self: flex-end;
      margin: 8px -16px 0 auto;
      width: min(250px, 46%);
      height: auto;
      pointer-events: none;
      filter: drop-shadow(0 20px 26px rgba(26, 37, 41, 0.18));
    }
  `],
})
export class AuthAsideComponent {
  @Input() title = 'Tus citas, en un solo sitio';
}
