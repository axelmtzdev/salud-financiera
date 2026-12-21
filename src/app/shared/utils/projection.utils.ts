import { Goal, GoalContribution, Movement, RecurringPayment } from '../models/finance.models';
import { lastMonthKeys, monthKey, monthLabel, monthRange, shiftMonthKey } from './date.utils';
import { round2 } from './format.utils';
import { goalProgress } from './goals.utils';
import { amountFor, dueDatesBetween, isDuePaid, matchesPayment } from './recurring.utils';

/** Meses cerrados con los que se estima el ingreso y el gasto variable. */
export const PROJECTION_BASIS_MONTHS = 3;

export interface ProjectionMonth {
  key: string;
  label: string;
  income: number;
  /** Gasto del día a día (sin pagos registrados en Pagos) */
  variable: number;
  /** Pagos que se repiten: fijos, créditos a plazos y variables */
  recurring: number;
  /** Pagos únicos */
  planned: number;
  /** Lo que habría que apartar para las metas con fecha */
  goals: number;
  net: number;
  /** Saldo libre al cierre del mes */
  balance: number;
}

export interface ProjectionBasis {
  avgIncome: number;
  avgVariable: number;
  /** Meses cerrados con movimientos que se promediaron */
  months: string[];
}

export interface Projection {
  basis: ProjectionBasis;
  start: number;
  months: ProjectionMonth[];
  /** Primer mes que cerraría en negativo */
  firstNegative: ProjectionMonth | null;
  lowest: ProjectionMonth | null;
}

export interface ProjectionInput {
  today: string;
  /** Saldo libre de hoy (disponible − apartado para metas) */
  start: number;
  /** Meses a proyectar, empezando por el actual */
  horizon: number;
  movements: readonly Movement[];
  /** Todos los pagos de la sección Pagos (incluidos los únicos) */
  recurring: readonly RecurringPayment[];
  goals: readonly Goal[];
  contributions: readonly GoalContribution[];
}

const isRecurring = (m: Movement, recurring: readonly RecurringPayment[]) => recurring.some((r) => matchesPayment(r, m));

/**
 * Promedio mensual de ingresos y de gasto variable en los últimos meses cerrados con movimientos.
 * Los movimientos que corresponden a un pago o a un ingreso programado se excluyen: esos se
 * proyectan por su fecha.
 */
export function projectionBasis(movements: readonly Movement[], recurring: readonly RecurringPayment[], today: string): ProjectionBasis {
  const candidates = lastMonthKeys(shiftMonthKey(monthKey(today), -1), PROJECTION_BASIS_MONTHS);
  const months = candidates.filter((key) => movements.some((m) => monthKey(m.date) === key));
  let income = 0;
  let variable = 0;
  for (const m of movements) {
    if (!months.includes(monthKey(m.date))) continue;
    if (isRecurring(m, recurring)) continue;
    if (m.type === 'ingreso') income += m.amount;
    else variable += m.amount;
  }
  const n = months.length || 1;
  return { avgIncome: round2(income / n), avgVariable: round2(variable / n), months };
}

/**
 * Saldo libre al cierre de cada mes: ingresos y gasto variable promedio, los pagos de la sección
 * Pagos en su fecha (con el monto de ese mes) y lo que conviene apartar para las metas. Del mes en
 * curso solo cuenta lo que falta: el promedio menos lo que ya pasó y los pagos que siguen pendientes.
 */
export function projectBalance(input: ProjectionInput): Projection {
  const { today, movements, recurring } = input;
  const basis = projectionBasis(movements, recurring, today);
  const current = monthKey(today);
  const thisMonth = movements.filter((m) => monthKey(m.date) === current && m.date <= today);
  const incomeSoFar = thisMonth.filter((m) => m.type === 'ingreso' && !isRecurring(m, recurring)).reduce((s, m) => s + m.amount, 0);
  const variableSoFar = thisMonth.filter((m) => m.type === 'egreso' && !isRecurring(m, recurring)).reduce((s, m) => s + m.amount, 0);

  // El ahorro mensual de cada meta se fija hoy y se aparta hasta su mes objetivo
  const goalPlans = input.goals
    .map((g) => goalProgress(g, input.contributions, today))
    .filter((p) => p.monthly !== null && p.monthly > 0 && p.goal.targetDate)
    .map((p) => ({ monthly: p.monthly!, until: monthKey(p.goal.targetDate! < today ? today : p.goal.targetDate!) }));

  let balance = input.start;
  const months: ProjectionMonth[] = [];
  for (let i = 0; i < input.horizon; i++) {
    const key = shiftMonthKey(current, i);
    const { from, to } = monthRange(key);
    const isCurrent = i === 0;

    let income = isCurrent ? Math.max(0, basis.avgIncome - incomeSoFar) : basis.avgIncome;
    const variable = isCurrent ? Math.max(0, basis.avgVariable - variableSoFar) : basis.avgVariable;
    let recurringTotal = 0;
    let plannedTotal = 0;
    for (const rec of recurring) {
      for (const due of dueDatesBetween(rec, from, to)) {
        // Del mes en curso: lo que no se ha pagado (aunque ya haya vencido)
        if (isCurrent && isDuePaid(rec, due, movements)) continue;
        if (rec.type === 'ingreso') income += amountFor(rec, due);
        else if (rec.kind === 'unico') plannedTotal += amountFor(rec, due);
        else recurringTotal += amountFor(rec, due);
      }
    }
    const goals = goalPlans.filter((g) => key <= g.until).reduce((s, g) => s + g.monthly, 0);

    const net = round2(income - variable - recurringTotal - plannedTotal - goals);
    balance = round2(balance + net);
    months.push({
      key,
      label: monthLabel(key),
      income: round2(income),
      variable: round2(variable),
      recurring: round2(recurringTotal),
      planned: round2(plannedTotal),
      goals: round2(goals),
      net,
      balance,
    });
  }

  const lowest = months.reduce<ProjectionMonth | null>((low, m) => (!low || m.balance < low.balance ? m : low), null);
  return { basis, start: input.start, months, firstNegative: months.find((m) => m.balance < 0) ?? null, lowest };
}

export interface ScheduledItem {
  paymentId: string;
  name: string;
  category: string;
  type: RecurringPayment['type'];
  kind: RecurringPayment['kind'];
  date: string;
  amount: number;
  /** Ya pagado (o cobrado, si es ingreso) */
  done: boolean;
}

export interface ScheduledMonth {
  key: string;
  label: string;
  income: number;
  expense: number;
  /** Ingresos − pagos */
  net: number;
  /** Lo ya pagado o cobrado del mes, por tipo */
  doneIncome: number;
  doneExpense: number;
  /** Ingresos y pagos ordenados por fecha */
  items: ScheduledItem[];
}

/**
 * Ingresos programados contra pagos registrados en Pagos, mes por mes, empezando por el mes en
 * curso. Cada mes va completo: lo ya pagado o cobrado también cuenta y se marca como hecho.
 */
export function scheduledByMonth(
  recurring: readonly RecurringPayment[],
  movements: readonly Movement[],
  today: string,
  horizon: number,
): ScheduledMonth[] {
  const current = monthKey(today);
  const months: ScheduledMonth[] = [];
  for (let i = 0; i < horizon; i++) {
    const key = shiftMonthKey(current, i);
    const { from, to } = monthRange(key);
    const items: ScheduledItem[] = [];
    for (const rec of recurring) {
      for (const due of dueDatesBetween(rec, from, to)) {
        items.push({
          paymentId: rec.id,
          name: rec.name,
          category: rec.category,
          type: rec.type,
          kind: rec.kind,
          date: due,
          amount: amountFor(rec, due),
          done: isDuePaid(rec, due, movements),
        });
      }
    }
    // Por fecha; el mismo día, primero los ingresos
    items.sort((a, b) => a.date.localeCompare(b.date) || (a.type === b.type ? a.name.localeCompare(b.name) : a.type === 'ingreso' ? -1 : 1));
    const sum = (type: ScheduledItem['type'], onlyDone = false) =>
      round2(items.filter((it) => it.type === type && (!onlyDone || it.done)).reduce((s, it) => s + it.amount, 0));
    const income = sum('ingreso');
    const expense = sum('egreso');
    months.push({
      key,
      label: monthLabel(key),
      income,
      expense,
      net: round2(income - expense),
      doneIncome: sum('ingreso', true),
      doneExpense: sum('egreso', true),
      items,
    });
  }
  return months;
}
