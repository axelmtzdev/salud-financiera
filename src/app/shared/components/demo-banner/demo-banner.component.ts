import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { LucideDynamicIcon } from '@lucide/angular';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';

/** Aviso permanente de que se está viendo la demo, con salida a crear una cuenta. */
@Component({
  selector: 'app-demo-banner',
  imports: [LucideDynamicIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <aside class="demo" aria-label="Modo demo">
      <svg lucideIcon="sparkles" [size]="16" aria-hidden="true"></svg>
      <p><strong>Estás en la demo.</strong> Los datos son ficticios: prueba lo que quieras, tus cambios se quedan en esta pestaña.</p>
      <div class="demo__acciones">
        <button type="button" (click)="restart()">Reiniciar</button>
        <a href="https://github.com/axelmtzdev/salud-financiera" target="_blank" rel="noopener">Ver código</a>
        <button type="button" (click)="register()">Crear mi cuenta</button>
      </div>
    </aside>
  `,
  styles: `
    .demo {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 6px 10px;
      margin-bottom: 16px;
      padding: 10px 14px;
      border-radius: var(--radius);
      background: var(--accent);
      color: var(--texto-activo);
      font-size: 13px;
      line-height: 1.45;
    }
    svg { flex-shrink: 0; }
    p { flex: 1 1 240px; margin: 0; }
    .demo__acciones { display: flex; flex-wrap: wrap; gap: 4px 16px; }
    .demo__acciones > * {
      padding: 4px 0;
      border: 0;
      background: none;
      font: inherit;
      font-weight: 600;
      color: inherit;
      text-decoration: none;
      cursor: pointer;
    }
    .demo__acciones > :hover { text-decoration: underline; text-underline-offset: 4px; }
  `,
})
export class DemoBannerComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  protected async restart(): Promise<void> {
    const { createDemoData } = await import('../../utils/demo-data');
    this.auth.startDemo(createDemoData());
    await this.router.navigate(['/movimientos']);
    this.toast.success('La demo volvió a sus datos iniciales');
  }

  protected register(): void {
    this.auth.logout();
    this.router.navigate(['/registro']);
  }
}
