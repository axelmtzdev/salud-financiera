import { Directive, ElementRef, forwardRef, inject } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';

/** Hasta 999,999,999.99: 11 dígitos contando los centavos. */
const MAX_DIGITS = 11;

const FORMAT = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** 123456 centavos → "1,234.56". */
export function formatCents(cents: number): string {
  return FORMAT.format(cents / 100);
}

/** Monto → texto del campo ("" si no hay monto). */
export function formatMoney(value: number | null | undefined): string {
  return value === null || value === undefined || !Number.isFinite(value) ? '' : formatCents(Math.round(Math.abs(value) * 100));
}

/**
 * Campo de dinero al estilo de los bancos: cada dígito entra por los centavos y
 * recorre los anteriores (1 → 0.01, 12 → 0.12, 1250 → 12.50). Borrar quita el último dígito.
 *
 * Con formularios reactivos entrega un número (o null si está vacío). Sin formulario
 * deja el texto formateado en el campo y dispara `input`, así que `(input)` lee "1,234.56".
 */
@Directive({
  selector: 'input[appMoneyInput]',
  host: {
    type: 'text',
    inputmode: 'numeric',
    autocomplete: 'off',
    '(beforeinput)': 'onBeforeInput($event)',
    '(input)': 'onInput()',
    '(blur)': 'onTouched()',
    '(focus)': 'moveCaretToEnd()',
    '(click)': 'moveCaretToEnd()',
  },
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => MoneyInputDirective), multi: true }],
})
export class MoneyInputDirective implements ControlValueAccessor {
  private readonly input = inject<ElementRef<HTMLInputElement>>(ElementRef).nativeElement;
  /** Dígitos capturados, sin ceros a la izquierda salvo que el usuario haya escrito solo ceros. */
  private digits = '';
  private onChange: (value: number | null) => void = () => {};
  protected onTouched: () => void = () => {};

  writeValue(value: number | null): void {
    this.digits = value === null || value === undefined || !Number.isFinite(value) ? '' : String(Math.round(Math.abs(value) * 100));
    this.input.value = this.text();
  }

  registerOnChange(fn: (value: number | null) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(disabled: boolean): void {
    this.input.disabled = disabled;
  }

  protected onBeforeInput(event: InputEvent): void {
    const kind = event.inputType;
    const replacesAll = this.allSelected();
    let digits = replacesAll ? '' : this.currentDigits();

    if (kind.startsWith('insert')) {
      const text = event.data ?? event.dataTransfer?.getData('text/plain') ?? '';
      if (kind === 'insertFromPaste' || kind === 'insertFromDrop') {
        // Lo pegado se toma como monto: "1,500" son 1,500 pesos, no 15.00
        const pasted = pastedCents(text);
        if (pasted === null) return event.preventDefault();
        digits = pasted;
      } else {
        digits += text.replace(/\D/g, '');
      }
    } else if (kind.startsWith('delete')) {
      // Borrar una palabra o con todo seleccionado limpia el campo
      digits = replacesAll || kind.includes('Word') || kind.includes('Line') ? '' : digits.slice(0, -1);
    } else if (kind === 'historyUndo' || kind === 'historyRedo') {
      return; // el `input` que sigue vuelve a ordenar el texto
    } else {
      return event.preventDefault();
    }

    event.preventDefault();
    this.apply(digits);
  }

  /** Respaldo si el navegador no permitió cancelar la escritura (dictado, autocompletar, deshacer). */
  protected onInput(): void {
    const digits = this.input.value.replace(/\D/g, '');
    if (this.input.value !== this.text(digits)) this.apply(digits);
  }

  protected moveCaretToEnd(): void {
    const end = this.input.value.length;
    // Cuando el usuario seleccionó todo (doble clic, Ctrl+A) se respeta para poder reemplazarlo
    if (this.allSelected()) return;
    this.input.setSelectionRange(end, end);
  }

  private apply(raw: string): void {
    const trimmed = raw.replace(/^0+(?=\d)/, '');
    if (trimmed.length > MAX_DIGITS) return;
    this.digits = trimmed;
    const text = this.text();
    const changed = this.input.value !== text;
    this.input.value = text;
    this.moveCaretToEnd();
    this.onChange(this.digits ? Number(this.digits) / 100 : null);
    if (changed) this.input.dispatchEvent(new Event('input', { bubbles: true }));
  }

  private currentDigits(): string {
    // Si el valor se puso desde fuera ([value]="..."), se toma lo que se ve en el campo
    const shown = this.input.value.replace(/\D/g, '');
    if (shown !== this.text().replace(/\D/g, '')) this.digits = this.input.value ? (pastedCents(this.input.value) ?? shown) : '';
    return this.digits;
  }

  private text(digits = this.digits): string {
    return digits ? formatCents(Number(digits)) : '';
  }

  private allSelected(): boolean {
    const { selectionStart, selectionEnd, value } = this.input;
    return value.length > 0 && selectionStart === 0 && selectionEnd === value.length;
  }
}

/** "$1,500.5" → "150050"; null si no parece un monto. */
function pastedCents(text: string): string | null {
  const clean = text.replace(/[^\d.]/g, '');
  if (!/\d/.test(clean) || (clean.match(/\./g) ?? []).length > 1) return null;
  const cents = Math.round(Number(clean) * 100);
  return Number.isFinite(cents) ? String(cents) : null;
}
