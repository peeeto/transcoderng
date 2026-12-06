import { ChangeDetectionStrategy, Component, signal, viewChild } from '@angular/core';
import { ActionGroup } from './action-group/action-group';
import { Editor } from './editor/editor';
import { Action, ACTION_GROUPS } from './transcoder/actions';
import { createOptionsForm } from './transcoder/options-form';

export type Status = { kind: 'ok' | 'error' | 'info'; message: string } | null;

const SAMPLE = `a:
  ab:
    c: C
    d: D
b:
  bc:
    d: D
    e: E
  ab: AB`;

@Component({
  selector: 'app-root',
  imports: [ActionGroup, Editor],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App {
  protected readonly groups = ACTION_GROUPS;
  protected readonly form = createOptionsForm();
  protected readonly value = signal(SAMPLE);
  protected readonly busy = signal(false);
  protected readonly status = signal<Status>(null);

  private readonly editor = viewChild.required(Editor);

  async run(action: Action): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.status.set({ kind: 'error', message: 'Please fix the highlighted options.' });
      return;
    }
    const target = this.editor().target(action.replacesAll);
    this.busy.set(true);
    this.status.set(null);
    try {
      const result = await action.run(target.text, this.form.getRawValue());
      if (typeof result === 'string') {
        target.replace(result);
      } else {
        this.status.set({
          kind: result.verdict ? 'ok' : 'error',
          message: `${result.label}: password and hash ${result.verdict ? 'match' : 'do NOT match'}`,
        });
      }
    } catch (err) {
      this.status.set({ kind: 'error', message: `${action.label}: ${err instanceof Error ? err.message : String(err)}` });
    } finally {
      this.busy.set(false);
    }
  }
}
