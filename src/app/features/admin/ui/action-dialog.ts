import { ChangeDetectionStrategy, Component, ElementRef, signal, viewChild } from '@angular/core';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { MAX_REASON_LENGTH } from '../domain/admin';

/** Texts and options of a confirmation. */
export interface ActionRequest {
  readonly title: string;
  readonly message: string;
  readonly confirmLabel: string;
  /** Red confirm button, for actions that remove access. */
  readonly danger?: boolean;
  /** Also asks for a reason, which is then mandatory. */
  readonly askReason?: boolean;
}

/** Answer of a confirmed action; the reason is empty when it was not requested. */
export interface ActionAnswer {
  readonly reason: string;
}

/** Confirmation dialog, optionally with a mandatory reason. */
@Component({
  selector: 'app-action-dialog',
  imports: [ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dialog
      #dialog
      class="modal modal--sm"
      aria-labelledby="action-dialog-title"
      (close)="finish(null)"
    >
      @if (request(); as r) {
        <form (submit)="confirm($event)" novalidate>
          <div class="modal__header">
            <h2 id="action-dialog-title">{{ r.title }}</h2>
          </div>
          <div class="modal__body">
            <p class="message">{{ r.message }}</p>
            @if (r.askReason) {
              <label class="field">
                <span>Motivo</span>
                <textarea
                  class="input"
                  rows="3"
                  [attr.maxlength]="maxLength"
                  [formControl]="reason"
                ></textarea>
                @if (reason.touched && reason.invalid) {
                  <small class="field__error">Escribe el motivo.</small>
                }
              </label>
            }
          </div>
          <div class="modal__footer">
            <button type="button" class="btn btn--secondary" (click)="finish(null)">
              Cancelar
            </button>
            <button
              type="submit"
              class="btn"
              [class.btn--danger]="r.danger"
              [class.btn--primary]="!r.danger"
            >
              {{ r.confirmLabel }}
            </button>
          </div>
        </form>
      }
    </dialog>
  `,
  styles: `
    .message {
      margin: 0;
      overflow-wrap: anywhere;
    }
    .message + .field {
      margin-top: 16px;
    }
    textarea {
      resize: vertical;
    }
  `,
})
export class ActionDialog {
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  protected readonly request = signal<ActionRequest | null>(null);
  protected readonly maxLength = MAX_REASON_LENGTH;
  protected readonly reason = new FormControl('', {
    nonNullable: true,
    validators: [
      Validators.required,
      Validators.pattern(/\S/),
      Validators.maxLength(MAX_REASON_LENGTH),
    ],
  });
  private resolve: ((answer: ActionAnswer | null) => void) | null = null;

  /** Opens the dialog and waits for the answer: null when it is cancelled. */
  ask(request: ActionRequest): Promise<ActionAnswer | null> {
    this.finish(null);
    this.reason.reset();
    this.request.set(request);
    this.dialog().nativeElement.showModal();
    return new Promise((resolve) => (this.resolve = resolve));
  }

  protected confirm(event: Event): void {
    event.preventDefault();
    if (this.request()?.askReason && this.reason.invalid) {
      this.reason.markAsTouched();
      return;
    }
    this.finish({ reason: this.reason.value.trim() });
  }

  protected finish(answer: ActionAnswer | null): void {
    const resolve = this.resolve;
    this.resolve = null;
    const dialog = this.dialog().nativeElement;
    if (dialog.open) dialog.close();
    resolve?.(answer);
  }
}
