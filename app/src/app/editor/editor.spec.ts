import { Component, signal, viewChild } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Editor, TYPING_GROUP_TIMEOUT } from './editor';

@Component({
  imports: [Editor],
  template: `<app-editor [(value)]="value" />`,
})
class Host {
  readonly value = signal('hello world');
  readonly editor = viewChild.required(Editor);
}

describe('Editor undo/redo', () => {
  let fixture: ComponentFixture<Host>;
  let host: Host;
  let el: HTMLElement;

  const area = () => el.querySelector<HTMLTextAreaElement>('#panel')!;
  const button = (id: 'undo' | 'redo') => el.querySelector<HTMLButtonElement>(`#${id}`)!;
  const stable = () => fixture.whenStable();

  /** Simulates a keystroke: keydown (captures the pre-change state), DOM change, input event. */
  const typeChar = async (ch: string) => {
    const ta = area();
    ta.dispatchEvent(new KeyboardEvent('keydown', { key: ch, bubbles: true }));
    const pos = ta.selectionStart;
    ta.value = ta.value.slice(0, pos) + ch + ta.value.slice(ta.selectionEnd);
    ta.setSelectionRange(pos + 1, pos + 1);
    ta.dispatchEvent(new Event('input'));
    await stable();
  };
  const typeText = async (text: string) => {
    for (const ch of text) await typeChar(ch);
  };
  const shortcut = async (key: string, opts: KeyboardEventInit = {}) => {
    const ev = new KeyboardEvent('keydown', { key, ctrlKey: true, metaKey: true, bubbles: true, cancelable: true, ...opts });
    area().dispatchEvent(ev);
    await stable();
    return ev;
  };
  const replaceAll = async (text: string) => {
    host.editor().target(true).replace(text);
    await stable();
  };

  beforeEach(async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    await TestBed.configureTestingModule({ imports: [Host] }).compileComponents();
    fixture = TestBed.createComponent(Host);
    host = fixture.componentInstance;
    el = fixture.nativeElement as HTMLElement;
    await stable();
  });

  afterEach(() => vi.useRealTimers());

  it('buttons start disabled', () => {
    expect(button('undo').disabled).toBe(true);
    expect(button('redo').disabled).toBe(true);
  });

  it('undoes and redoes a transform action', async () => {
    await replaceAll('HELLO WORLD');
    expect(button('undo').disabled).toBe(false);

    button('undo').click();
    await stable();
    expect(host.value()).toBe('hello world');
    expect(area().value).toBe('hello world');
    expect(button('undo').disabled).toBe(true);
    expect(button('redo').disabled).toBe(false);

    button('redo').click();
    await stable();
    expect(host.value()).toBe('HELLO WORLD');
    expect(button('redo').disabled).toBe(true);
  });

  it('restores the selection that a selection-only transform replaced', async () => {
    area().setSelectionRange(6, 11);
    host.editor().target().replace('WORLD');
    await stable();
    expect(host.value()).toBe('hello WORLD');
    expect([area().selectionStart, area().selectionEnd]).toEqual([6, 11]);

    area().setSelectionRange(0, 0);
    button('undo').click();
    await stable();
    expect(host.value()).toBe('hello world');
    expect([area().selectionStart, area().selectionEnd]).toEqual([6, 11]);
  });

  it('groups a burst of typing into one undo step', async () => {
    area().setSelectionRange(11, 11);
    await typeText('!!!');
    expect(host.value()).toBe('hello world!!!');

    button('undo').click();
    await stable();
    expect(host.value()).toBe('hello world');
  });

  it('a pause in typing starts a new undo step', async () => {
    area().setSelectionRange(11, 11);
    await typeText(' foo');
    await vi.advanceTimersByTimeAsync(TYPING_GROUP_TIMEOUT + 10);
    await typeText(' bar');

    button('undo').click();
    await stable();
    expect(host.value()).toBe('hello world foo');
    button('undo').click();
    await stable();
    expect(host.value()).toBe('hello world');
  });

  it('typing and actions interleave as separate steps', async () => {
    area().setSelectionRange(11, 11);
    await typeText('!');
    await replaceAll('HELLO WORLD!');

    button('undo').click();
    await stable();
    expect(host.value()).toBe('hello world!');
    button('undo').click();
    await stable();
    expect(host.value()).toBe('hello world');
  });

  it('a new change after undo clears redo', async () => {
    await replaceAll('A');
    button('undo').click();
    await stable();
    expect(button('redo').disabled).toBe(false);
    await replaceAll('B');
    expect(button('redo').disabled).toBe(true);
  });

  it('a transform that changes nothing does not add an undo step', async () => {
    await replaceAll('hello world');
    expect(button('undo').disabled).toBe(true);
  });

  it('supports Ctrl/⌘+Z, Ctrl/⌘+Shift+Z and Ctrl+Y and blocks the native undo', async () => {
    await replaceAll('one');
    await replaceAll('two');

    const undo = await shortcut('z');
    expect(undo.defaultPrevented).toBe(true);
    expect(host.value()).toBe('one');

    await shortcut('Z', { shiftKey: true });
    expect(host.value()).toBe('two');

    await shortcut('z');
    await shortcut('z');
    expect(host.value()).toBe('hello world');

    const redo = await shortcut('y');
    expect(redo.defaultPrevented).toBe(true);
    expect(host.value()).toBe('one');
  });
});
