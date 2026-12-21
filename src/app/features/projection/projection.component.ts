import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideDynamicIcon } from '@lucide/angular';
import { ProjectionService } from '../../core/services/projection.service';
import { CardComponent } from '../../shared/components/card/card.component';
import { StatTileComponent } from '../../shared/components/stat-tile/stat-tile.component';
import { MonthlyPoint } from '../../shared/models/finance.models';
import { CurrencyFormatPipe } from '../../shared/pipes/currency-format.pipe';
import { monthLabel, parseIsoDate } from '../../shared/utils/date.utils';
import { formatCurrency, joinSpanish } from '../../shared/utils/format.utils';
import { LineChartComponent } from '../analytics/charts/line-chart.component';

const HORIZONS = [3, 6, 12] as const;
const DAY_MONTH = new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'short' });

/** Saldo libre proyectado mes a mes. */
@Component({
  selector: 'app-projection',
  imports: [RouterLink, LucideDynamicIcon, CardComponent, StatTileComponent, LineChartComponent, CurrencyFormatPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './projection.component.html',
  styleUrl: './projection.component.scss',
})
export class ProjectionComponent {
  protected readonly projection = inject(ProjectionService);

  protected readonly horizons = HORIZONS;
  protected readonly horizon = signal<number>(6);

  protected readonly result = computed(() => this.projection.project(this.horizon()));
  protected readonly last = computed(() => this.result().months.at(-1)!);

  /** Ingresos programados contra pagos registrados, mes por mes. */
  protected readonly scheduled = computed(() => this.projection.scheduled(this.horizon()));
  protected readonly scheduledTotals = computed(() => {
    const months = this.scheduled();
    const income = months.reduce((s, m) => s + m.income, 0);
    const expense = months.reduce((s, m) => s + m.expense, 0);
    return { income, expense, net: income - expense, empty: months.every((m) => !m.items.length) };
  });

  /** Qué parte de los ingresos del mes se va en pagos (para la barra). */
  protected usage(m: { income: number; expense: number }): number {
    if (!m.income) return m.expense ? 100 : 0;
    return Math.min(100, (m.expense / m.income) * 100);
  }

  /** Puntos para la gráfica: la línea es el saldo libre al cierre de cada mes. */
  protected readonly chartPoints = computed<MonthlyPoint[]>(() =>
    this.result().months.map((m) => ({
      key: m.key,
      label: m.label,
      income: m.income,
      expense: m.variable + m.recurring + m.planned + m.goals,
      net: m.balance,
    })),
  );

  protected readonly basisText = computed(() => {
    const { basis } = this.result();
    if (!basis.months.length) return null;
    return joinSpanish(basis.months.map((key) => monthLabel(key, true).split(' de ')[0]));
  });

  protected fmt(value: number): string {
    return formatCurrency(value);
  }

  /** "+$1,200.00" o "−$800.00" */
  protected signed(value: number): string {
    return (value < 0 ? '−' : '+') + formatCurrency(Math.abs(value));
  }

  /** "Ya cobraste $16,000.00 y pagaste $8,500.00 de este mes" (sin las partes en cero). */
  protected doneText(m: { doneIncome: number; doneExpense: number }): string {
    const parts = [
      m.doneIncome ? 'cobraste ' + formatCurrency(m.doneIncome) : '',
      m.doneExpense ? 'pagaste ' + formatCurrency(m.doneExpense) : '',
    ].filter(Boolean);
    return 'Ya ' + parts.join(' y ') + ' de este mes.';
  }

  /** "15 dic" */
  protected dayMonth(date: string): string {
    return DAY_MONTH.format(parseIsoDate(date)).replace('.', '');
  }

  protected monthName(key: string): string {
    return monthLabel(key, true);
  }
}
