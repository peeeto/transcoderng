import { Snapshot, UndoHistory } from './undo-history';

const s = (value: string, selectionStart = value.length, selectionEnd = selectionStart): Snapshot => ({
  value,
  selectionStart,
  selectionEnd,
});

describe('UndoHistory', () => {
  it('starts empty', () => {
    const h = new UndoHistory();
    expect(h.canUndo).toBe(false);
    expect(h.canRedo).toBe(false);
    expect(h.undo(s('x'))).toBeNull();
    expect(h.redo(s('x'))).toBeNull();
  });

  it('undoes and redoes discrete changes in order', () => {
    const h = new UndoHistory();
    h.record(s('a')); // a -> b
    h.record(s('b')); // b -> c
    expect(h.undo(s('c'))?.value).toBe('b');
    expect(h.undo(s('b'))?.value).toBe('a');
    expect(h.canUndo).toBe(false);
    expect(h.redo(s('a'))?.value).toBe('b');
    expect(h.redo(s('b'))?.value).toBe('c');
    expect(h.canRedo).toBe(false);
  });

  it('keeps the selection of each snapshot', () => {
    const h = new UndoHistory();
    h.record(s('hello world', 6, 11));
    expect(h.undo(s('hello WORLD'))).toEqual(s('hello world', 6, 11));
  });

  it('a new change clears the redo stack', () => {
    const h = new UndoHistory();
    h.record(s('a'));
    h.undo(s('b'));
    expect(h.canRedo).toBe(true);
    h.record(s('a'));
    expect(h.canRedo).toBe(false);
  });

  it('groups consecutive typing into one undo step', () => {
    const h = new UndoHistory();
    h.recordTyping(s(''));
    h.recordTyping(s('a'));
    h.recordTyping(s('ab'));
    expect(h.undo(s('abc'))?.value).toBe('');
    expect(h.canUndo).toBe(false);
  });

  it('starts a new typing group after closeTypingGroup()', () => {
    const h = new UndoHistory();
    h.recordTyping(s(''));
    h.recordTyping(s('a'));
    h.closeTypingGroup();
    h.recordTyping(s('ab'));
    expect(h.undo(s('abc'))?.value).toBe('ab');
    expect(h.undo(s('ab'))?.value).toBe('');
  });

  it('a discrete change ends the typing group', () => {
    const h = new UndoHistory();
    h.recordTyping(s(''));
    h.record(s('typed')); // e.g. "To Upper"
    h.recordTyping(s('TYPED'));
    expect(h.undo(s('TYPED!'))?.value).toBe('TYPED');
    expect(h.undo(s('TYPED'))?.value).toBe('typed');
    expect(h.undo(s('typed'))?.value).toBe('');
  });

  it('skips duplicate snapshots', () => {
    const h = new UndoHistory();
    h.record(s('a'));
    h.record(s('a'));
    h.undo(s('b'));
    expect(h.canUndo).toBe(false);
  });

  it('drops the oldest entries beyond the limit', () => {
    const h = new UndoHistory(3);
    ['0', '1', '2', '3', '4'].forEach((v) => h.record(s(v)));
    expect(h.undo(s('5'))?.value).toBe('4');
    expect(h.undo(s('4'))?.value).toBe('3');
    expect(h.undo(s('3'))?.value).toBe('2');
    expect(h.undo(s('2'))).toBeNull();
  });
});
