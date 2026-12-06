import { ComponentFixture, TestBed } from '@angular/core/testing';
import { App } from './app';

describe('App', () => {
  let fixture: ComponentFixture<App>;
  let el: HTMLElement;

  const textarea = () => el.querySelector<HTMLTextAreaElement>('#panel')!;
  const click = async (id: string) => {
    el.querySelector<HTMLButtonElement>(`[id="${id}"]`)!.click();
    await new Promise((r) => setTimeout(r, 0));
    await fixture.whenStable();
  };
  const type = async (value: string) => {
    textarea().value = value;
    textarea().dispatchEvent(new Event('input'));
    await fixture.whenStable();
  };
  const setOption = async (id: string, value: string) => {
    const input = el.querySelector<HTMLInputElement>(`#${id}`)!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
    await fixture.whenStable();
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [App] }).compileComponents();
    fixture = TestBed.createComponent(App);
    el = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
  });

  it('renders every legacy action group and the sample YAML', () => {
    const titles = Array.from(el.querySelectorAll('h2'), (h) => h.textContent?.trim());
    expect(titles).toEqual([
      'Hash Hex', 'Hash Base64', 'Encode / Decode', 'UUID / time', 'Format', 'bcrypt', 'scrypt',
      'HMAC', 'HTML entity encode', 'HTML entity decode', 'JWT', 'Cron',
    ]);
    expect(textarea().value).toContain('ab: AB');
  });

  it('hashes the whole text when nothing is selected', async () => {
    await type('admin');
    await click('md5Hex');
    expect(textarea().value).toBe('21232f297a57a5a743894a0e4a801fc3');
  });

  it('transforms only the selection when there is one', async () => {
    await type('keep admin keep');
    textarea().setSelectionRange(5, 10);
    await click('toUpper');
    expect(textarea().value).toBe('keep ADMIN keep');
  });

  it('uses the HMAC secret from the typed form', async () => {
    await setOption('hmacSecret', 'secret');
    await type('payload');
    await click('HmacSHA256Hex');
    expect(textarea().value).toBe('b82fcb791acec57859b989b430a826488ce2e479fdf92326bd0a2e8375a42ba4');
  });

  it('YAML → properties on the sample', async () => {
    await click('yamlToProperties');
    expect(textarea().value).toBe('a.ab.c=C\na.ab.d=D\nb.bc.d=D\nb.bc.e=E\nb.ab=AB');
  });

  it('shows errors as a status message instead of alert()', async () => {
    await type('{not json');
    await click('jsonFormat');
    expect(el.querySelector('.status.error')?.textContent).toContain('JSON Format');
    expect(textarea().value).toBe('{not json');
  });

  it('scrypt hash + check reports a verdict', async () => {
    await setOption('scryptN', '1024');
    await type('password');
    await click('scrypt');
    await vi.waitFor(() => expect(textarea().value).toBe('$a0801$cmFuZG9tU2FsdA==$4BgX8flnz7UGOZ30L5nB7Y1aMJl2pg8JSpRxMhjwxrs='));
    await setOption('scryptPassword', 'password');
    await click('scryptCheck');
    await vi.waitFor(() => expect(el.querySelector('.status.ok')?.textContent).toContain('match'));
  });

  it('blocks actions while the options form is invalid', async () => {
    await setOption('scryptN', '1000');
    await type('password');
    await click('scrypt');
    expect(el.querySelector('.status.error')?.textContent).toContain('options');
    expect(textarea().value).toBe('password');
  });
});
