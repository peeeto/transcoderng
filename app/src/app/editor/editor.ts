import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  inject,
  Injector,
  model,
  signal,
  viewChild,
} from '@angular/core';
import { Snapshot, UndoHistory } from './undo-history';

/** What an action should operate on: the current selection, or the whole text if nothing is selected. */
export interface EditorTarget {
  text: string;
  replace(result: string): void;
}

/** A pause this long (ms) ends a typing burst, so the next keystroke starts a new undo step. */
export const TYPING_GROUP_TIMEOUT = 1000;

const isMac = typeof navigator !== 'undefined' && /Mac|iP(hone|ad|od)/.test(navigator.platform);

/**
 * Plain-textarea replacement for the legacy Ace editor. Keeps the legacy behaviour:
 * transforms apply to the selection when there is one, otherwise to the whole text.
 *
 * Undo/redo is handled here rather than by the browser: once the value is set from code (every
 * transform action does that), the textarea's native undo stack is lost or inconsistent across
 * browsers. Both typing and actions go through one `UndoHistory`.
 */
@Component({
  selector: 'app-editor',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="toolbar">
      <label for="panel" class="label">Value</label>
      <span class="spacer"></span>
      <button
        type="button"
        class="tool"
        id="undo"
        [disabled]="!canUndo()"
        [title]="'Undo (' + shortcuts.undo + ')'"
        [attr.aria-keyshortcuts]="ariaShortcuts.undo"
        (click)="undo()"
      >
        ↶ Undo
      </button>
      <button
        type="button"
        class="tool"
        id="redo"
        [disabled]="!canRedo()"
        [title]="'Redo (' + shortcuts.redo + ')'"
        [attr.aria-keyshortcuts]="ariaShortcuts.redo"
        (click)="redo()"
      >
        ↷ Redo
      </button>
    </div>
    <textarea
      #area
      id="panel"
      spellcheck="false"
      [value]="value()"
      (input)="onInput(area.value)"
      (keydown)="onKeydown($event)"
      (blur)="closeTypingGroup()"
    ></textarea>
  `,
  styleUrl: './editor.css',
})
export class Editor {
  readonly value = model.required<string>();

  protected readonly canUndo = signal(false);
  protected readonly canRedo = signal(false);
  protected readonly shortcuts = isMac
    ? { undo: '⌘Z', redo: '⇧⌘Z' }
    : { undo: 'Ctrl+Z', redo: 'Ctrl+Y / Ctrl+Shift+Z' };
  protected readonly ariaShortcuts = isMac
    ? { undo: 'Meta+Z', redo: 'Meta+Shift+Z' }
    : { undo: 'Control+Z', redo: 'Control+Y Control+Shift+Z' };

  private readonly area = viewChild.required<ElementRef<HTMLTextAreaElement>>('area');
  private readonly injector = inject(Injector);
  private readonly history = new UndoHistory();
  /** State before the most recent keystroke; `input` fires after the DOM has changed. */
  private beforeInput: Snapshot | null = null;
  private typingTimer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.typingTimer));
  }

  target(wholeText = false): EditorTarget {
    const el = this.area().nativeElement;
    const all = this.value();
    const { selectionStart: start, selectionEnd: end } = el;
    if (wholeText || start === end) {
      return { text: all, replace: (r) => this.commit(r, r.length, r.length) };
    }
    return {
      text: all.slice(start, end),
      // Re-select the inserted result, like the legacy Ace `findPrevious` call did.
      replace: (r) => this.commit(all.slice(0, start) + r + all.slice(end), start, start + r.length),
    };
  }

  undo(): void {
    this.restore(this.history.undo(this.snapshot()));
  }

  redo(): void {
    this.restore(this.history.redo(this.snapshot()));
  }

  protected onInput(next: string): void {
    // `beforeInput` was captured on keydown; fall back to the last known model value
    // for input that arrives without a keydown (paste from a context menu, drag & drop, IME…).
    const previous = this.beforeInput ?? { ...this.snapshot(), value: this.value() };
    this.beforeInput = null;
    this.history.recordTyping(previous);
    this.value.set(next);
    this.syncFlags();
    clearTimeout(this.typingTimer);
    this.typingTimer = setTimeout(() => this.closeTypingGroup(), TYPING_GROUP_TIMEOUT);
  }

  protected onKeydown(event: KeyboardEvent): void {
    const mod = isMac ? event.metaKey : event.ctrlKey;
    const key = event.key.toLowerCase();
    if (mod && !event.altKey && key === 'z') {
      event.preventDefault(); // the native stack is out of sync with ours, never let it run
      if (event.shiftKey) this.redo();
      else this.undo();
      return;
    }
    if (mod && !event.altKey && !event.shiftKey && key === 'y') {
      event.preventDefault();
      this.redo();
      return;
    }
    // Moving the caret or starting a new line ends the current typing burst,
    // like most editors do.
    if (event.key === 'Enter' || event.key.startsWith('Arrow') || event.key === 'Home' || event.key === 'End') {
      this.closeTypingGroup();
    }
    this.beforeInput = this.snapshot();
  }

  protected closeTypingGroup(): void {
    clearTimeout(this.typingTimer);
    this.history.closeTypingGroup();
  }

  /** Apply a programmatic change as its own undo step. */
  private commit(value: string, selectionStart: number, selectionEnd: number): void {
    if (value === this.value()) return; // nothing changed, don't add an empty undo step
    clearTimeout(this.typingTimer);
    this.history.record(this.snapshot());
    this.apply({ value, selectionStart, selectionEnd });
  }

  private restore(snapshot: Snapshot | null): void {
    if (snapshot) this.apply(snapshot);
  }

  private apply({ value, selectionStart, selectionEnd }: Snapshot): void {
    this.beforeInput = null;
    this.value.set(value);
    this.syncFlags();
    // Restore the selection once the new value has been rendered into the textarea.
    afterNextRender(
      {
        write: () => {
          const el = this.area().nativeElement;
          el.setSelectionRange(selectionStart, selectionEnd);
          el.focus();
        },
      },
      { injector: this.injector },
    );
  }

  private snapshot(): Snapshot {
    const el = this.area().nativeElement;
    return { value: el.value, selectionStart: el.selectionStart, selectionEnd: el.selectionEnd };
  }

  private syncFlags(): void {
    this.canUndo.set(this.history.canUndo);
    this.canRedo.set(this.history.canRedo);
  }
}
