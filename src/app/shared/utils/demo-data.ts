import { AccountKind, AppData, Movement, RecurringPayment, createEmptyData } from '../models/finance.models';
import { addDays, daysInMonth, monthKey, monthRange, shiftMonthKey, todayIso } from './date.utils';
import { round2 } from './format.utils';
import { normalizeText } from './text.utils';

/** Meses de historial de la demo, contando el mes en curso. */
export const DEMO_MONTHS = 12;

type RecurringSeed = Pick<RecurringPayment, 'name' | 'category' | 'amount' | 'day'> & Partial<RecurringPayment>;

/**
 * Datos ficticios para la demo pública: una persona con nómina quincenal, renta, suscripciones, un
 * crédito a plazos y dos metas. Todo se calcula a partir de `today`, así la demo siempre se ve actual,
 * y sin azar, para que dos visitas del mismo día vean lo mismo.
 */
export function createDemoData(today = todayIso()): AppData {
  const current = monthKey(today);
  const firstMonth = shiftMonthKey(current, 1 - DEMO_MONTHS);
  const data = createEmptyData();
  let sequence = 0;
  const id = (kind: string) => `demo-${kind}-${++sequence}`;
  const stamp = (date: string) => `${date}T12:00:00.000Z`;
  const wobble = (seed: number, spread: number) => Math.round(((Math.sin(seed * 12.9898) + 1) / 2) * spread);

  data.opening = { date: `${firstMonth}-01`, efectivo: 1200, banco: 18500 };
  data.categories = { ingreso: [], egreso: ['Mascotas'] };

  for (let i = 0; i < DEMO_MONTHS; i++) {
    const month = shiftMonthKey(firstMonth, i);
    const dateOf = (day: number) => `${month}-${String(Math.min(day, daysInMonth(month))).padStart(2, '0')}`;
    const add = (type: Movement['type'], day: number, category: string, amount: number, description: string, account: AccountKind = 'banco') => {
      const date = dateOf(day);
      if (date > today) return;
      data.movements.push({ id: id('mov'), type, category, amount: round2(amount), date, description, account, createdAt: stamp(date) });
    };
    const spend = (day: number, category: string, amount: number, description: string, account?: AccountKind) =>
      add('egreso', day, category, amount, description, account);

    add('ingreso', 1, 'Salario', 15000, 'Nómina quincenal');
    add('ingreso', 15, 'Salario', 15000, 'Nómina quincenal');
    if (i % 3 === 1) add('ingreso', 19, 'Freelance/Honorarios', 4500 + wobble(i, 3000), 'Diseño de sitio web');

    // Pagos registrados en la sección Pagos: se reconocen por su descripción
    spend(2, 'Vivienda', 9500, 'Renta del departamento');
    spend(5, 'Salud', 549, 'Gimnasio');
    spend(6, 'Entretenimiento', 139, 'Spotify');
    spend(8, 'Servicios', 599, 'Internet y teléfono');
    // Subió de precio hace poco: la app avisa del cambio
    spend(11, 'Entretenimiento', i >= DEMO_MONTHS - 2 ? 249 : 219, 'Netflix');
    spend(12, 'Servicios', 620 + wobble(i + 3, 330), 'Luz y agua');
    if (i >= DEMO_MONTHS - 7) spend(20, 'Deudas', 1450, 'Crédito laptop');
    spend(22, 'Deudas', 2600 + wobble(i + 5, 1300), 'Pago tarjeta de crédito');
    // Sin registrar a propósito: la app lo detecta y sugiere agregarlo
    spend(9, 'Seguros', 320, 'Seguro dental');

    // Día a día
    spend(1, 'Alimentación', 780 + wobble(i + 11, 320), 'Súper de la semana');
    spend(3, 'Transporte', 620 + wobble(i + 12, 180), 'Gasolina');
    spend(4, 'Alimentación', 240 + wobble(i + 13, 140), 'Mercado', 'efectivo');
    spend(7, 'Entretenimiento', 380 + wobble(i + 14, 420), 'Cena con amigos');
    spend(8, 'Alimentación', 820 + wobble(i + 15, 360), 'Súper de la semana');
    spend(13, 'Alimentación', 65 + wobble(i + 16, 60), 'Café', 'efectivo');
    spend(15, 'Alimentación', 790 + wobble(i + 17, 380), 'Súper de la semana');
    spend(16, 'Transporte', 600 + wobble(i + 18, 220), 'Gasolina');
    spend(17, 'Mascotas', 540 + wobble(i + 19, 180), 'Croquetas');
    spend(18, 'Alimentación', 230 + wobble(i + 20, 150), 'Mercado', 'efectivo');
    spend(21, 'Entretenimiento', 260 + wobble(i + 21, 380), 'Cine');
    spend(23, 'Alimentación', 810 + wobble(i + 22, 340), 'Súper de la semana');
    spend(25, 'Miscelánea', 180 + wobble(i + 23, 220), 'Papelería', 'efectivo');
    if (i % 2 === 0) spend(24, 'Ropa/Personal', 650 + wobble(i + 24, 900), 'Ropa');
    if (i % 4 === 2) spend(14, 'Salud', 700 + wobble(i + 25, 500), 'Consulta médica');

    const withdrawal = dateOf(3);
    if (withdrawal <= today) {
      data.transfers.push({ id: id('tra'), from: 'banco', to: 'efectivo', amount: 1000, date: withdrawal, description: 'Retiro de cajero', createdAt: stamp(withdrawal) });
    }
  }

  const started = stamp(`${firstMonth}-01`);
  const recurring = (seed: RecurringSeed): RecurringPayment => ({
    id: id('pago'),
    frequency: 'mensual',
    month: null,
    match: normalizeText(seed.name),
    subscription: false,
    createdAt: started,
    kind: 'fijo',
    installments: null,
    startMonth: null,
    date: null,
    amounts: {},
    paidDues: [],
    type: 'egreso',
    secondDay: null,
    ...seed,
  });
  const trip = monthRange(shiftMonthKey(current, 2)).from.slice(0, 8) + '18';
  data.recurring = [
    recurring({ name: 'Nómina', category: 'Salario', amount: 15000, day: 1, secondDay: 15, type: 'ingreso' }),
    recurring({ name: 'Renta', category: 'Vivienda', amount: 9500, day: 2 }),
    recurring({ name: 'Gimnasio', category: 'Salud', amount: 549, day: 5, subscription: true }),
    recurring({ name: 'Spotify', category: 'Entretenimiento', amount: 139, day: 6, subscription: true }),
    recurring({ name: 'Internet y teléfono', category: 'Servicios', amount: 599, day: 8 }),
    recurring({ name: 'Netflix', category: 'Entretenimiento', amount: 219, day: 11, subscription: true }),
    recurring({ name: 'Luz y agua', category: 'Servicios', amount: 800, day: 12, kind: 'variable' }),
    recurring({ name: 'Crédito laptop', category: 'Deudas', amount: 1450, day: 20, kind: 'plazos', installments: 12, startMonth: shiftMonthKey(current, -6) }),
    recurring({ name: 'Tarjeta de crédito', category: 'Deudas', amount: 3200, day: 22, kind: 'variable' }),
    recurring({ name: 'Seguro de auto', category: 'Seguros', amount: 7800, day: 10, frequency: 'anual', month: Number(shiftMonthKey(current, 3).slice(5)) }),
    recurring({ name: 'Vacaciones en Oaxaca', category: 'Entretenimiento', amount: 8500, day: 18, kind: 'unico', date: trip }),
  ];

  data.budgets = [
    { category: 'Alimentación', amount: 5000 },
    { category: 'Transporte', amount: 1600 },
    { category: 'Entretenimiento', amount: 1300 },
    { category: 'Servicios', amount: 1500 },
    { category: 'Ropa/Personal', amount: 1000 },
    { category: 'Mascotas', amount: 800 },
  ];

  const emergency = id('meta');
  const japan = id('meta');
  data.goals = [
    { id: japan, name: 'Viaje a Japón', target: 45000, targetDate: monthRange(shiftMonthKey(current, 10)).to, createdAt: started, completedAt: null },
    { id: emergency, name: 'Fondo de emergencia', target: 30000, targetDate: null, createdAt: started, completedAt: null },
  ];
  for (let back = DEMO_MONTHS - 2; back >= 1; back--) {
    const date = `${shiftMonthKey(current, -back)}-16`;
    const save = (goalId: string, amount: number) =>
      data.contributions.push({ id: id('abono'), goalId, account: 'banco', amount, date, createdAt: stamp(date) });
    save(emergency, 1500);
    if (back <= 7) save(japan, 2000);
  }

  // Bandeja del registro rápido: cargos que llegaron del celular y faltan de confirmar
  const yesterday = addDays(today, -1);
  data.pending = [
    { id: id('cargo'), type: 'egreso', amount: 134.5, merchant: 'UBER TRIP', card: 'Débito', date: today, receivedAt: stamp(today) },
    { id: id('cargo'), type: 'egreso', amount: 86, merchant: 'CAFETERIA CENTRO', card: 'Débito', date: yesterday, receivedAt: stamp(yesterday) },
  ];
  data.rules = [{ pattern: 'uber', label: 'Uber', type: 'egreso', category: 'Transporte' }];

  return data;
}
