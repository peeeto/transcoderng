import * as t from './transcoders';

/** Parameters collected by the typed options form (see `options-form.ts`). */
export interface ActionParams {
  hmacSecret: string;
  bcryptRounds: number;
  bcryptPassword: string;
  scryptPassword: string;
  scryptSalt: string;
  scryptN: number;
  scryptR: number;
  scryptP: number;
  scryptKeyLength: number;
  jwtHeader: string;
  jwtPayload: string;
  jwtSecret: string;
  cronExpression: string;
}

/**
 * An action either returns a new value for the editor, or a `verdict`
 * (bcrypt/scrypt checks) that is shown as a status message instead of `alert()`.
 */
export type ActionResult = string | { verdict: boolean; label: string };

export interface Action {
  id: string;
  label: string;
  title?: string;
  /** `true` when the action ignores the editor contents (UUID, JWT, cron). */
  replacesAll?: boolean;
  run(input: string, params: ActionParams): ActionResult | Promise<ActionResult>;
}

export interface ActionGroup {
  title: string;
  link?: string;
  /** Option fields (by `ActionParams` key) rendered next to this group. */
  options?: readonly (keyof ActionParams)[];
  actions: readonly Action[];
}

const HASHES: readonly t.HashAlgorithm[] = ['MD5', 'SHA1', 'SHA256', 'SHA384', 'SHA512', 'RIPEMD160'];
const HMACS: readonly t.HmacAlgorithm[] = ['MD5', 'SHA1', 'SHA256', 'SHA512'];

const hashActions = (encoding: t.Encoding): Action[] =>
  HASHES.map((algo) => ({
    id: `${algo.toLowerCase()}${encoding}`,
    label: `${algo.toLowerCase()}${encoding}`,
    run: (input) => t.hash(algo, encoding, input),
  }));

const hmacActions: Action[] = (['Hex', 'Base64'] as const).flatMap((encoding) =>
  HMACS.map((algo) => ({
    id: `Hmac${algo}${encoding}`,
    label: `Hmac${algo[0]}${algo.slice(1).toLowerCase()}${encoding}`,
    run: (input: string, p: ActionParams) => t.hmac(algo, encoding, input, p.hmacSecret),
  })),
);

const entityVariants = [
  { suffix: 'HEX NAME', opts: { named: true } },
  { suffix: 'DEC NAME', opts: { named: true, decimal: true } },
  { suffix: 'HEX', opts: {} },
  { suffix: 'DEC', opts: { decimal: true } },
  { suffix: 'HEX ALL', opts: { everything: true } },
  { suffix: 'DEC ALL', opts: { everything: true, decimal: true } },
] as const;

export const ACTION_GROUPS: readonly ActionGroup[] = [
  { title: 'Hash Hex', actions: hashActions('Hex') },
  { title: 'Hash Base64', actions: hashActions('Base64') },
  {
    title: 'Encode / Decode',
    actions: [
      { id: 'urlEncode', label: 'urlEncode', run: t.urlEncode },
      { id: 'urlDecode', label: 'urlDecode', run: t.urlDecode },
      { id: 'base64Encode', label: 'base64Encode', run: t.base64Encode },
      { id: 'base64Decode', label: 'base64Decode', run: t.base64Decode },
      { id: 'base32Encode', label: 'base32Encode', run: t.base32Encode },
      { id: 'base32Decode', label: 'base32Decode', run: t.base32Decode },
      { id: 'hexToBase64', label: 'hexToBase64', run: t.hexToBase64 },
      { id: 'base64ToHex', label: 'base64ToHex', run: t.base64ToHex },
    ],
  },
  {
    title: 'UUID / time',
    actions: [
      { id: 'uuid', label: 'UUID', replacesAll: true, run: () => t.uuid() },
      { id: 'momentToLong', label: '2020-02-06T20:00:39+00:00 → 1581019239000', run: t.stringToMillis },
      { id: 'longToMoment', label: '1581019239000 → 2020-02-06T20:00:39+00:00', run: t.millisToString },
    ],
  },
  {
    title: 'Format',
    actions: [
      { id: 'jsonFormat', label: 'JSON Format', run: t.jsonFormat },
      { id: 'xmlFormat', label: 'XML Format', run: t.xmlFormat },
      { id: 'yamlToProperties', label: 'YAML → Properties', run: t.yamlToProperties },
      { id: 'propertiesToYaml', label: 'Properties → YAML', run: t.propertiesToYaml },
      { id: 'toUpper', label: 'To Upper', run: t.toUpperCase },
      { id: 'toLower', label: 'To Lower', run: t.toLowerCase },
    ],
  },
  {
    title: 'bcrypt',
    options: ['bcryptRounds', 'bcryptPassword'],
    actions: [
      { id: 'bcrypt', label: 'bcrypt hash', run: (input, p) => t.bcryptHash(input, p.bcryptRounds) },
      {
        id: 'bcryptCheck',
        label: 'bcrypt check',
        title: 'Checks the plaintext password against the bcrypt hash in the editor',
        run: async (input, p) => ({ verdict: await t.bcryptCheck(p.bcryptPassword, input.trim()), label: 'bcrypt' }),
      },
    ],
  },
  {
    title: 'scrypt',
    options: ['scryptSalt', 'scryptN', 'scryptR', 'scryptP', 'scryptKeyLength', 'scryptPassword'],
    actions: [
      {
        id: 'scrypt',
        label: 'scrypt hash',
        run: (input, p) =>
          t.scryptHash(input, { salt: p.scryptSalt, N: p.scryptN, r: p.scryptR, p: p.scryptP, keyLength: p.scryptKeyLength }),
      },
      {
        id: 'scryptCheck',
        label: 'scrypt check',
        title: 'Checks the plaintext password against the $params$salt$key hash in the editor',
        run: async (input, p) => ({ verdict: await t.scryptCheck(p.scryptPassword, input), label: 'scrypt' }),
      },
    ],
  },
  { title: 'HMAC', options: ['hmacSecret'], actions: hmacActions },
  {
    title: 'HTML entity encode',
    link: 'https://html.spec.whatwg.org/multipage/named-characters.html',
    actions: entityVariants.map(({ suffix, opts }) => ({
      id: `htmlEntityEncode ${suffix}`,
      label: `encode ${suffix}`,
      run: (input: string) => t.htmlEntityEncode(input, opts),
    })),
  },
  {
    title: 'HTML entity decode',
    actions: [{ id: 'htmlEntityDecode', label: 'decode', run: t.htmlEntityDecode }],
  },
  {
    title: 'JWT',
    link: 'https://jwt.io/',
    options: ['jwtHeader', 'jwtPayload', 'jwtSecret'],
    actions: [
      { id: 'jwtEncode', label: 'JWT (HS256)', replacesAll: true, run: (_, p) => t.jwtSign(p.jwtHeader, p.jwtPayload, p.jwtSecret) },
    ],
  },
  {
    title: 'Cron',
    link: 'https://github.com/bradymholt/cRonstrue',
    options: ['cronExpression'],
    actions: [
      { id: 'cronExpressionDecode', label: 'Describe cron expression', replacesAll: true, run: (_, p) => t.cronDescribe(p.cronExpression) },
    ],
  },
];
