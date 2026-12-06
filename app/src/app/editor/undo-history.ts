/** Editor contents plus the selection to restore when the snapshot is brought back. */
export interface Snapshot {
  value: string;
  selectionStart: number;
  selectionEnd: number;
}

/**
 * Linear undo/redo history (framework-free, so it is easy to unit test).
 *
 * - `record(previous)` saves the state *before* a change and clears the redo stack.
 * - Consecutive typing is grouped: while a typing group is open, further keystrokes do not add
 *   snapshots, so one undo removes a whole burst of typing instead of one character.
 * - The history is capped (oldest entries are dropped) to bound memory with large documents.
 */
export class UndoHistory {
  private undoStack: Snapshot[] = [];
  private redoStack: Snapshot[] = [];
  private typingGroupOpen = false;

  constructor(private readonly limit = 200) {}

  get canUndo(): boolean {
    return this.undoStack.length > 0;
  }

  get canRedo(): boolean {
    return this.redoStack.length > 0;
  }

  /** Record a discrete change (e.g. a transform action). Always creates its own undo step. */
  record(previous: Snapshot): void {
    this.typingGroupOpen = false;
    this.push(previous);
  }

  /** Record a keystroke. Only the first keystroke of a typing burst creates an undo step. */
  recordTyping(previous: Snapshot): void {
    if (!this.typingGroupOpen) {
      this.push(previous);
      this.typingGroupOpen = true;
    }
  }

  /** End the current typing burst (after a pause, caret jump, blur, undo/redo, …). */
  closeTypingGroup(): void {
    this.typingGroupOpen = false;
  }

  /** Returns the snapshot to restore, or `null` if there is nothing to undo. */
  undo(current: Snapshot): Snapshot | null {
    const previous = this.undoStack.pop();
    if (!previous) return null;
    this.typingGroupOpen = false;
    this.redoStack.push(current);
    return previous;
  }

  /** Returns the snapshot to restore, or `null` if there is nothing to redo. */
  redo(current: Snapshot): Snapshot | null {
    const next = this.redoStack.pop();
    if (!next) return null;
    this.typingGroupOpen = false;
    this.undoStack.push(current);
    return next;
  }

  private push(previous: Snapshot): void {
    const last = this.undoStack.at(-1);
    if (last?.value === previous.value) return; // no-op change, nothing to undo
    this.undoStack.push(previous);
    if (this.undoStack.length > this.limit) this.undoStack.shift();
    this.redoStack = [];
  }
}
