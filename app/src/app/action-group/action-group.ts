import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { Action, ActionGroup as Group } from '../transcoder/actions';
import { FIELD_META, OptionsForm } from '../transcoder/options-form';

@Component({
  selector: 'app-action-group',
  imports: [ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './action-group.html',
  styleUrl: './action-group.css',
})
export class ActionGroup {
  readonly group = input.required<Group>();
  readonly form = input.required<OptionsForm>();
  readonly busy = input(false);
  readonly run = output<Action>();

  protected readonly meta = FIELD_META;
}
