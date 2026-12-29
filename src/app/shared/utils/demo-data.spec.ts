import { accountBalances } from './accounts.utils';
import { sanitizeAppData } from './data-integrity.utils';
import { createDemoData } from './demo-data';
import { reservedByAccount } from './goals.utils';
import { currentOccurrence, detectRecurring, priceChange } from './recurring.utils';

/** Días que suelen romper cálculos: inicio y fin de mes, febrero, bisiesto y cambio de año. */
const DAYS = ['2027-01-01', '2027-02-28', '2028-02-29', '2027-03-31', '2027-07-15', '2026-12-29'];

describe('demo-data', () => {
  for (const today of DAYS) {
    describe(`vista el ${today}`, () => {
      const data = createDemoData(today);

      it('solo tiene registros válidos y ninguno en el futuro', () => {
        const clean = sanitizeAppData(data).data;
        for (const key of ['movements', 'recurring', 'transfers', 'goals', 'contributions', 'budgets', 'pending', 'rules'] as const) {
          expect(clean[key].length).withContext(key).toBe(data[key].length);
        }
        expect([...data.movements, ...data.transfers, ...data.contributions].every((m) => m.date <= today)).toBeTrue();
        const ids = [...data.movements, ...data.recurring, ...data.goals, ...data.contributions, ...data.transfers].map((x) => x.id);
        expect(new Set(ids).size).toBe(ids.length);
      });

      it('las cuentas quedan en positivo aun con lo apartado para metas', () => {
        const balances = accountBalances(data.opening, data.movements, data.transfers, today)!;
        const reserved = reservedByAccount(data.goals, data.contributions);
        expect(balances.efectivo.balance).toBeGreaterThan(reserved.efectivo);
        expect(balances.banco.balance).toBeGreaterThan(reserved.banco);
      });

      it('ningún pago aparece vencido', () => {
        const late = data.recurring.filter((r) => currentOccurrence(r, data.movements, today)?.status === 'vencido');
        expect(late.map((r) => r.name)).toEqual([]);
      });
    });
  }

  it('deja a la vista un pago detectado y un cambio de precio', () => {
    const today = '2027-07-15';
    const data = createDemoData(today);
    expect(detectRecurring(data.movements, data.recurring, [], today).map((d) => d.name)).toContain('Seguro dental');
    expect(data.recurring.filter((r) => priceChange(r, data.movements, today)).map((r) => r.name)).toEqual(['Netflix']);
  });
});
