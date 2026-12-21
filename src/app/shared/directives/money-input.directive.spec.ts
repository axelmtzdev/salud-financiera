import { Component, provideZonelessChangeDetection, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MoneyInputDirective, formatMoney } from './money-input.directive';

@Component({
  imports: [ReactiveFormsModule, MoneyInputDirective],
  template: `
    <input id="form" appMoneyInput [formControl]="control" />
    <input id="text" appMoneyInput [value]="text()" (input)="text.set($any($event.target).value)" />
  `,
})
class HostComponent {
  readonly control = new FormControl<number | null>(null);
  readonly text = signal('');
}

function type(input: HTMLInputElement, inputType: string, data: string | null = null): void {
  const event = new InputEvent('beforeinput', { inputType, data, cancelable: true, bubbles: true });
  input.dispatchEvent(event);
  // Si la directiva no la cancela, el navegador escribiría el carácter
  if (!event.defaultPrevented && data) {
    input.value += data;
    input.dispatchEvent(new Event('input'));
  }
}

function typeDigits(input: HTMLInputElement, digits: string): void {
  for (const d of digits) type(input, 'insertText', d);
}

describe('MoneyInputDirective', () => {
  let host: HostComponent;
  let form: HTMLInputElement;
  let text: HTMLInputElement;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    host = fixture.componentInstance;
    form = fixture.nativeElement.querySelector('#form');
    text = fixture.nativeElement.querySelector('#text');
  });

  it('llena primero los centavos y va recorriendo los dígitos', () => {
    type(form, 'insertText', '1');
    expect(form.value).toBe('0.01');
    type(form, 'insertText', '2');
    expect(form.value).toBe('0.12');
    typeDigits(form, '3456');
    expect(form.value).toBe('1,234.56');
    expect(host.control.value).toBe(1234.56);
  });

  it('borrar quita el último dígito y vaciarlo deja el monto en null', () => {
    typeDigits(form, '1250');
    type(form, 'deleteContentBackward');
    expect(form.value).toBe('1.25');
    expect(host.control.value).toBe(1.25);
    typeDigits(form, '');
    for (let i = 0; i < 3; i++) type(form, 'deleteContentBackward');
    expect(form.value).toBe('');
    expect(host.control.value).toBeNull();
  });

  it('ignora lo que no es dígito y respeta el máximo', () => {
    type(form, 'insertText', 'a');
    type(form, 'insertText', '.');
    expect(form.value).toBe('');
    typeDigits(form, '99999999999');
    typeDigits(form, '9');
    expect(form.value).toBe('999,999,999.99');
  });

  it('permite un monto de cero escribiendo 0', () => {
    type(form, 'insertText', '0');
    expect(form.value).toBe('0.00');
    expect(host.control.value).toBe(0);
  });

  it('al pegar toma el texto como monto', () => {
    const event = new InputEvent('beforeinput', { inputType: 'insertFromPaste', data: '$1,500.5', cancelable: true });
    form.dispatchEvent(event);
    expect(form.value).toBe('1,500.50');
    expect(host.control.value).toBe(1500.5);
  });

  it('muestra con formato el valor que llega del formulario y sigue desde ahí', () => {
    host.control.setValue(3000);
    expect(form.value).toBe('3,000.00');
    type(form, 'insertText', '5');
    expect(host.control.value).toBe(30000.05);
  });

  it('con todo seleccionado, escribir reemplaza el monto', () => {
    host.control.setValue(80);
    form.setSelectionRange(0, form.value.length);
    type(form, 'insertText', '7');
    expect(form.value).toBe('0.07');
  });

  it('sin formulario deja el texto formateado para (input)', () => {
    typeDigits(text, '150000');
    expect(host.text()).toBe('1,500.00');
  });

  it('formatMoney da el texto del campo', () => {
    expect(formatMoney(1234.5)).toBe('1,234.50');
    expect(formatMoney(null)).toBe('');
  });
});
