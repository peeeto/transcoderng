import { inject } from '@angular/core';
import {
  AbstractControl, FormControl, FormGroup, NonNullableFormBuilder, ValidationErrors, Validators,
} from '@angular/forms';
import { ActionParams } from './actions';

/** Strongly typed form: one non-nullable control per `ActionParams` key. */
export type OptionsForm = FormGroup<{ [K in keyof ActionParams]: FormControl<ActionParams[K]> }>;

const isPowerOfTwo = (c: AbstractControl<number>): ValidationErrors | null =>
  Number.isInteger(Math.log2(c.value)) && c.value > 1 ? null : { powerOfTwo: true };

/** Must be called in an injection context (field initializer / constructor). */
export function createOptionsForm(): OptionsForm {
  const fb = inject(NonNullableFormBuilder);
  return fb.group({
    hmacSecret: fb.control(''),
    bcryptRounds: fb.control(12, [Validators.required, Validators.min(4), Validators.max(31)]),
    bcryptPassword: fb.control(''),
    scryptPassword: fb.control(''),
    scryptSalt: fb.control('randomSalt', Validators.required),
    scryptN: fb.control(16384, [Validators.required, isPowerOfTwo]),
    scryptR: fb.control(8, [Validators.required, Validators.min(1), Validators.max(255)]),
    scryptP: fb.control(1, [Validators.required, Validators.min(1), Validators.max(255)]),
    scryptKeyLength: fb.control(32, [Validators.required, Validators.min(1), Validators.max(1024)]),
    jwtHeader: fb.control('{"alg":"HS256"}'),
    jwtPayload: fb.control(
      '{"sub":"token","iss":"www.chocholacek.com","tenantID":1,"exp":1478649977,"applicationID":1,"userID":2}',
    ),
    jwtSecret: fb.control('secret'),
    cronExpression: fb.control('* * * ? * 2-6/2'),
  });
}

export interface FieldMeta {
  label: string;
  type: 'text' | 'number' | 'textarea' | 'select';
  hint?: string;
  choices?: readonly number[];
}

export const FIELD_META: Record<keyof ActionParams, FieldMeta> = {
  hmacSecret: { label: 'HMAC secret', type: 'text' },
  bcryptRounds: { label: 'rounds', type: 'select', choices: Array.from({ length: 28 }, (_, i) => i + 4) },
  bcryptPassword: { label: 'plaintext password (for check)', type: 'text' },
  scryptPassword: { label: 'plaintext password (for check)', type: 'text' },
  scryptSalt: { label: 'salt', type: 'text' },
  scryptN: { label: 'N', type: 'number', hint: 'CPU/memory cost, a power of two (2^14 = 16384)' },
  scryptR: { label: 'r', type: 'number', hint: 'block size, 8 is common' },
  scryptP: { label: 'p', type: 'number', hint: 'parallelisation' },
  scryptKeyLength: { label: 'key length', type: 'number' },
  jwtHeader: { label: 'header', type: 'text' },
  jwtPayload: { label: 'payload', type: 'textarea' },
  jwtSecret: { label: 'secret', type: 'text' },
  cronExpression: { label: 'cron expression', type: 'text' },
};
