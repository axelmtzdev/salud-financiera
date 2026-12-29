import { Routes } from '@angular/router';
import { authGuard, demoGuard, guestGuard } from './core/guards/auth.guards';

export const routes: Routes = [
  {
    path: 'registro',
    title: 'Crear cuenta · Salud Financiera',
    canActivate: [guestGuard],
    loadComponent: () => import('./features/auth/register/register.component').then((m) => m.RegisterComponent),
  },
  { path: 'bienvenida', redirectTo: 'registro' },
  { path: 'demo', canActivate: [demoGuard], children: [] },
  {
    path: 'login',
    title: 'Iniciar sesión · Salud Financiera',
    canActivate: [guestGuard],
    loadComponent: () => import('./features/auth/login/login.component').then((m) => m.LoginComponent),
  },
  {
    // Sin guard: la abre el atajo del iPhone; si no hay sesión guarda el cargo y lo registra después del login
    path: 'registro-rapido',
    title: 'Registro rápido · Salud Financiera',
    loadComponent: () => import('./features/quick-add/quick-add.component').then((m) => m.QuickAddComponent),
  },
  {
    path: '',
    canActivate: [authGuard],
    canActivateChild: [authGuard],
    loadComponent: () => import('./core/layout/shell.component').then((m) => m.ShellComponent),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'movimientos' },
      {
        path: 'movimientos',
        title: 'Movimientos · Salud Financiera',
        loadComponent: () => import('./features/dashboard/dashboard.component').then((m) => m.DashboardComponent),
      },
      {
        path: 'movimientos/nuevo',
        title: 'Registrar movimiento · Salud Financiera',
        loadComponent: () =>
          import('./features/dashboard/movement-form/movement-form.component').then((m) => m.MovementFormComponent),
      },
      {
        path: 'movimientos/:id',
        title: 'Detalle de movimiento · Salud Financiera',
        loadComponent: () =>
          import('./features/dashboard/movement-detail/movement-detail.component').then(
            (m) => m.MovementDetailComponent,
          ),
      },
      {
        path: 'movimientos/:id/editar',
        title: 'Editar movimiento · Salud Financiera',
        loadComponent: () =>
          import('./features/dashboard/movement-form/movement-form.component').then((m) => m.MovementFormComponent),
      },
      {
        path: 'metas',
        title: 'Metas · Salud Financiera',
        loadComponent: () => import('./features/goals/goals.component').then((m) => m.GoalsComponent),
      },
      {
        path: 'proyeccion',
        title: 'Proyección · Salud Financiera',
        loadComponent: () => import('./features/projection/projection.component').then((m) => m.ProjectionComponent),
      },
      {
        path: 'cuentas',
        title: 'Cuentas · Salud Financiera',
        loadComponent: () => import('./features/accounts/accounts.component').then((m) => m.AccountsComponent),
      },
      {
        path: 'presupuestos',
        title: 'Presupuestos · Salud Financiera',
        loadComponent: () => import('./features/budgets/budgets.component').then((m) => m.BudgetsComponent),
      },
      {
        path: 'pagos',
        title: 'Pagos e ingresos · Salud Financiera',
        loadComponent: () => import('./features/recurring/recurring.component').then((m) => m.RecurringComponent),
      },
      {
        path: 'analisis',
        title: 'Análisis · Salud Financiera',
        loadComponent: () => import('./features/analytics/analytics.component').then((m) => m.AnalyticsComponent),
      },
      {
        path: 'preguntas',
        title: 'Preguntas · Salud Financiera',
        loadComponent: () =>
          import('./features/quick-questions/quick-questions.component').then((m) => m.QuickQuestionsComponent),
      },
      {
        path: 'ajustes',
        title: 'Ajustes · Salud Financiera',
        loadComponent: () => import('./features/settings/settings.component').then((m) => m.SettingsComponent),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
