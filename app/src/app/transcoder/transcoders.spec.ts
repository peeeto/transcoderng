/** Port of the legacy QUnit suite (assets/js/test.js). Expected values are unchanged. */
import {
  base32Decode, base32Encode, base64Decode, base64Encode, base64ToHex, bcryptCheck, bcryptHash,
  cronDescribe, hash, HashAlgorithm, hexToBase64, hmac, HmacAlgorithm, htmlEntityDecode,
  htmlEntityEncode, jsonFormat, jwtSign, millisToString, propertiesToYaml, scryptCheck, scryptHash,
  stringToMillis, toLowerCase, toUpperCase, urlDecode, urlEncode, uuid, xmlFormat, yamlToProperties,
} from './transcoders';

const INPUTS = ['', 'admin', ' admin ', '✓ à la mode'];

const HEX: Record<HashAlgorithm, string[]> = {
  MD5: ['d41d8cd98f00b204e9800998ecf8427e', '21232f297a57a5a743894a0e4a801fc3', '94e29491ed800dba5927e35a9272b138', '060ee7b9651684cf44b4d4c67ae96231'],
  SHA1: ['da39a3ee5e6b4b0d3255bfef95601890afd80709', 'd033e22ae348aeb5660fc2140aec35850c4da997', '2c1719fa1481aa04599db3fc786d3bbdaad1aa53', '8dee91e1a13f7797b9183f79aeca7b94865d501b'],
  SHA256: ['e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855', '8c6976e5b5410415bde908bd4dee15dfb167a9c873fc4bb8a81f6f2ab448a918', 'dd4d593d726dc2ce9becdf82c9d28eda488339e03c9262b4df54eb73590d445f', '7df11e628347633af3d92d3f1c704d09998b876421df4772847f5b02081f7cd0'],
  SHA384: ['38b060a751ac96384cd9327eb1b1e36a21fdb71114be07434c0cc7bf63f6e1da274edebfe76f65fbd51ad2f14898b95b', '9ca694a90285c034432c9550421b7b9dbd5c0f4b6673f05f6dbce58052ba20e4248041956ee8c9a2ec9f10290cdc0782', '59f7475a062f596ad377bf4cb8a266273ec552bca778791a4209f2ca9c46ce291a2b16d05c11107979ad4d86289602fc', '6f5cc485fffac51d380fe86c149138180b35a5944cddd1a16dbaece8e4bda13e616b1719cffb0b4bd5f6ae2e7844a850'],
  SHA512: ['cf83e1357eefb8bdf1542850d66d8007d620e4050b5715dc83f4a921d36ce9ce47d0d13c5d85f2b0ff8318d2877eec2f63b931bd47417a81a538327af927da3e', 'c7ad44cbad762a5da0a452f9e854fdc1e0e7a52a38015f23f3eab1d80b931dd472634dfac71cd34ebc35d16ab7fb8a90c81f975113d6c7538dc69dd8de9077ec', '5466895dd67f51cd95214ad8c156d0be31071631105123e50cd121ce26d36adb53fc770965623f09a1f1858493876a912ff096791a73ddcbca368d8175e5e2b4', '6fcbeb42366f872b918d1868480691a997238ec30dd0de34e1b7e0b0ff5512252c16b9e6519b2a3f51ac88fa827af725886134a08f36a67fd271d0350d793074'],
  RIPEMD160: ['9c1185a5c5e9fc54612808977ee8f548b2258d31', '7dd12f3a9afa0282a575b8ef99dea2a0c1becb51', '1b19e8c7215d137acc9cfe053521be6aab2bd3b3', '9310208ebfd0765427a69737dbbd460797d0463c'],
};

const B64: Record<HashAlgorithm, string[]> = {
  MD5: ['1B2M2Y8AsgTpgAmY7PhCfg==', 'ISMvKXpXpadDiUoOSoAfww==', 'lOKUke2ADbpZJ+NaknKxOA==', 'Bg7nuWUWhM9EtNTGeuliMQ=='],
  SHA1: ['2jmj7l5rSw0yVb/vlWAYkK/YBwk=', '0DPiKuNIrrVmD8IUCuw1hQxNqZc=', 'LBcZ+hSBqgRZnbP8eG07varRqlM=', 'je6R4aE/d5e5GD95rsp7lIZdUBs='],
  SHA256: ['47DEQpj8HBSa+/TImW+5JCeuQeRkm5NMpJWZG3hSuFU=', 'jGl25bVBBBW96Qi9Te4V37Fnqchz/Eu4qB9vKrRIqRg=', '3U1ZPXJtws6b7N+CydKO2kiDOeA8kmK031Trc1kNRF8=', 'ffEeYoNHYzrz2S0/HHBNCZmLh2Qh30dyhH9bAggffNA='],
  SHA384: ['OLBgp1GsljhM2TJ+sbHjaiH9txEUvgdDTAzHv2P24donTt6/529l+9Ua0vFImLlb', 'nKaUqQKFwDRDLJVQQht7nb1cD0tmc/BfbbzlgFK6IOQkgEGVbujJouyfECkM3AeC', 'WfdHWgYvWWrTd79MuKJmJz7FUryneHkaQgnyypxGzikaKxbQXBEQeXmtTYYolgL8', 'b1zEhf/6xR04D+hsFJE4GAs1pZRM3dGhbbrs6OS9oT5haxcZz/sLS9X2ri54RKhQ'],
  SHA512: ['z4PhNX7vuL3xVChQ1m2AB9Yg5AULVxXcg/SpIdNs6c5H0NE8XYXysP+DGNKHfuwvY7kxvUdBeoGlODJ6+SfaPg==', 'x61Ey612Kl2gpFL56FT9weDnpSo4AV8j8+qx2AuTHdRyY036xxzTTrw10Wq3+4qQyB+XURPWx1ONxp3Y3pB37A==', 'VGaJXdZ/Uc2VIUrYwVbQvjEHFjEQUSPlDNEhzibTattT/HcJZWI/CaHxhYSTh2qRL/CWeRpz3cvKNo2BdeXitA==', 'b8vrQjZvhyuRjRhoSAaRqZcjjsMN0N404bfgsP9VEiUsFrnmUZsqP1GsiPqCevcliGE0oI82pn/ScdA1DXkwdA=='],
  RIPEMD160: ['nBGFpcXp/FRhKAiXfuj1SLIljTE=', 'fdEvOpr6AoKldbjvmd6ioMG+y1E=', 'GxnoxyFdE3rMnP4FNSG+aqsr07M=', 'kxAgjr/QdlQnppc3271GB5fQRjw='],
};

describe('hashes', () => {
  for (const algo of Object.keys(HEX) as HashAlgorithm[]) {
    it(`${algo} hex + base64`, () => {
      INPUTS.forEach((input, i) => {
        expect(hash(algo, 'Hex', input)).toBe(HEX[algo][i]);
        expect(hash(algo, 'Base64', input)).toBe(B64[algo][i]);
      });
    });
  }
});

describe('hmac (secret = "secret")', () => {
  const cases: [HmacAlgorithm, string, string][] = [
    ['MD5', '4f967408b96fb0e40180074062022698', 'T5Z0CLlvsOQBgAdAYgImmA=='],
    ['SHA1', 'f75efc0f29bf50c23f99b30b86f7c78fdaf5f11d', '9178Dym/UMI/mbMLhvfHj9r18R0='],
    ['SHA256', 'b82fcb791acec57859b989b430a826488ce2e479fdf92326bd0a2e8375a42ba4', 'uC/LeRrOxXhZuYm0MKgmSIzi5Hn9+SMmvQoug3WkK6Q='],
    ['SHA384', 'b3ad9a65fe592cc4af8ed050a58e248896d8c52bbcc0b014a29d83f67a1de44aa077e9f2502123fa2683b95b88e20689', 's62aZf5ZLMSvjtBQpY4kiJbYxSu8wLAUop2D9nod5Eqgd+nyUCEj+iaDuVuI4gaJ'],
    ['SHA512', '291ddaaa23cafa3aaae1c9755391f4bef35bbdbcb92739a5618a5c896f6520d2b0d28d2d2987dac97479e31214a51d96cfceafa28e46a4f961b63c46352a189e', 'KR3aqiPK+jqq4cl1U5H0vvNbvby5JzmlYYpciW9lINKw0o0tKYfayXR54xIUpR2Wz86voo5GpPlhtjxGNSoYng=='],
  ];
  it.each(cases)('%s', (algo, hex, b64) => {
    expect(hmac(algo, 'Hex', 'payload', 'secret')).toBe(hex);
    expect(hmac(algo, 'Base64', 'payload', 'secret')).toBe(b64);
  });
  it('SHA256 with unicode payload', () => {
    expect(hmac('SHA256', 'Hex', '✓ à la mode', 'secret')).toBe('ec08046ca246bb30cf84c7869545a98a78c3f6032b8b6538d1fd62f2696aa22b');
  });
});

describe('encode / decode', () => {
  it('urlEncode / urlDecode', () => {
    const pairs = [['', ''], [' a a ', '%20a%20a%20'], ['a a', 'a%20a'], ['http://google.com', 'http%3A%2F%2Fgoogle.com']];
    for (const [plain, encoded] of pairs) {
      expect(urlEncode(plain)).toBe(encoded);
      expect(urlDecode(encoded)).toBe(plain);
    }
  });
  it('base64', () => {
    const enc = ['', 'YWRtaW4=', 'IGFkbWluIA==', '4pyTIMOgIGxhIG1vZGU='];
    INPUTS.forEach((plain, i) => {
      expect(base64Encode(plain)).toBe(enc[i]);
      expect(base64Decode(enc[i])).toBe(plain);
    });
  });
  it('base32', () => {
    const enc = ['', 'MFSG22LO', 'EBQWI3LJNYQA====', '4KOJGIGDUAQGYYJANVXWIZI='];
    INPUTS.forEach((plain, i) => {
      expect(base32Encode(plain)).toBe(enc[i]);
      expect(base32Decode(enc[i])).toBe(plain);
    });
  });
  it('hex <-> base64', () => {
    expect(base64ToHex('ISMvKXpXpadDiUoOSoAfww==')).toBe('21232f297a57a5a743894a0e4a801fc3');
    expect(hexToBase64('21232f297a57a5a743894a0e4a801fc3')).toBe('ISMvKXpXpadDiUoOSoAfww==');
  });
  it('upper / lower', () => {
    expect(toUpperCase('')).toBe('');
    expect(toUpperCase('až')).toBe('AŽ');
    expect(toLowerCase('AŽ')).toBe('až');
  });
  it('html entities', () => {
    expect(htmlEntityEncode('<a & ©>', { named: true })).toBe('&lt;a &amp; &copy;&gt;');
    expect(htmlEntityEncode('<©>', { decimal: true })).toBe('&#60;&#169;&#62;');
    expect(htmlEntityEncode('a', { everything: true })).toBe('&#x61;');
    expect(htmlEntityDecode('&lt;a &amp; &copy;&gt;')).toBe('<a & ©>');
  });
});

describe('time / uuid', () => {
  it('stringToMillis', () => {
    expect(stringToMillis('2015-11-08T21:05:34.670+00:00')).toBe('1447016734670');
    expect(stringToMillis('2015-11-08T21:06:25.711+00:00')).toBe('1447016785711');
  });
  it('millisToString', () => {
    expect(millisToString('1447016734670')).toBe('2015-11-08T21:05:34.670+00:00');
    expect(millisToString('1447016785711')).toBe('2015-11-08T21:06:25.711+00:00');
  });
  it('uuid v4', () => {
    expect(uuid()).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  });
});

describe('formatting', () => {
  it('jsonFormat (double and single quotes)', () => {
    const expected = '{\n    "GlossDef": {\n        "para": "A meta-mar",\n        "GlossSeeAlso": [\n            "GML",\n            "XML"\n        ]\n    },\n    "GlossSee": true\n}';
    expect(jsonFormat('{"GlossDef": {"para": "A meta-mar","GlossSeeAlso": ["GML", "XML"]},"GlossSee": true}')).toBe(expected);
    expect(jsonFormat("{'GlossDef': {'para': 'A meta-mar','GlossSeeAlso': ['GML', 'XML']},'GlossSee': true}")).toBe(expected.replace(/"/g, "'"));
  });
  it('xmlFormat', () => {
    expect(xmlFormat('<xml><a>val</a></xml>')).toBe('<xml>\n    <a>val</a>\n</xml>');
  });
  it('yamlToProperties', () => {
    expect(yamlToProperties("a:\n  ab:\n    c: \"C\"\n    d: 'D'\nb:\n  bc:\n    d: D\n    e: null\n  ab:"))
      .toBe('a.ab.c=C\na.ab.d=D\nb.bc.d=D\nb.bc.e=null\nb.ab=null');
  });
  it('propertiesToYaml (was an unfinished TODO in the legacy app)', () => {
    expect(propertiesToYaml('a.ab.c=C\na.ab.d=D\nb.bc.d=D\nb.bc.e=null\nb.ab=null'))
      .toBe('a:\n  ab:\n    c: C\n    d: D\nb:\n  bc:\n    d: D\n    e: null\n  ab: null');
    // 'y' is a YAML 1.1 boolean, so it must be quoted
    expect(propertiesToYaml('list.0=x\nlist.1=y')).toBe("list:\n  - x\n  - 'y'");
  });
  it('yaml <-> properties round trip', () => {
    const props = 'a.ab.c=C\na.ab.d=D\nb.bc.d=D';
    expect(yamlToProperties(propertiesToYaml(props))).toBe(props);
  });
});

describe('jwt / cron', () => {
  it('jwtSign', () => {
    expect(jwtSign('{"alg":"HS256"}', '{"admin":"✓ à la mode"}', 'secret'))
      .toBe('eyJhbGciOiJIUzI1NiJ9.eyJhZG1pbiI6IuKckyDDoCBsYSBtb2RlIn0.i2bi-GmfP056nIdkrp4AzRs3scrjeOwFEwJH_qz2nRI');
  });
  it('cronDescribe', () => {
    expect(cronDescribe('* * * ? * 2-6/2')).toBe('Every second, every 2 days of the week, Tuesday through Saturday');
  });
});

describe('bcrypt', () => {
  const salt = '$2a$10$Wkpvzr6i/iIthnPpArcm/.';
  it('hash with fixed salt', async () => {
    expect(await bcryptHash('', salt)).toBe('$2a$10$Wkpvzr6i/iIthnPpArcm/.WhjZxqD80S9cx5MTo7DNCqSGZHCwFJW');
    expect(await bcryptHash('password', salt)).toBe('$2a$10$Wkpvzr6i/iIthnPpArcm/.3ErjyGsO6B6nJ8kZDMa7177wSGxSnkO');
  });
  it('hash with rounds + check', async () => {
    const hashed = await bcryptHash('password', 4);
    expect(await bcryptCheck('password', hashed)).toBe(true);
    expect(await bcryptCheck('wrong', hashed)).toBe(false);
  });
});

describe('scrypt', () => {
  const cases: [string, string, number, number, number, number, string][] = [
    ['password', 'randomSalt', 1024, 8, 1, 32, '$a0801$cmFuZG9tU2FsdA==$4BgX8flnz7UGOZ30L5nB7Y1aMJl2pg8JSpRxMhjwxrs='],
    ['password', 'randomSalt', 1024, 8, 1, 64, '$a0801$cmFuZG9tU2FsdA==$4BgX8flnz7UGOZ30L5nB7Y1aMJl2pg8JSpRxMhjwxrs0K3Vw9vnvbtDyFKSg1SoWwj5JsKNq0rBWNX3Eamhfqg=='],
    ['a', 'randomSalt', 1024, 8, 1, 32, '$a0801$cmFuZG9tU2FsdA==$NmXr19xOOkw4RHDXJ1QsiYmwClLpdnCWEeHEVAbT10o='],
    ['', 'randomSalt', 1024, 8, 1, 32, '$a0801$cmFuZG9tU2FsdA==$lKzthd2QyCK41w5ErdR1XkDDW1r69gganjHLADgw2Ec='],
    ['64d04051-e48a-00fd-d996-82b9fd5a9ca2', '64d04051', 1024, 8, 1, 32, '$a0801$NjRkMDQwNTE=$OpPyz5onfpBVczPbmHbQvKMtTbiH9+U+CQrHwpIUHWY='],
    ['64d04051-e48a-00fd-d996-82b9fd5a9ca2', '64d04051', 2048, 16, 2, 32, '$b1002$NjRkMDQwNTE=$ckWl5OWrgTlwwR6dhEbs0OZff8FnsUPnS9SL4xCF3Xs='],
    ['64d04051-e48a-00fd-d996-82b9fd5a9ca2', '64d04051', 16384, 8, 1, 32, '$e0801$NjRkMDQwNTE=$8qxGC2GXz0AAKcHhnzSLuAY2sDr1RYakoCxFGi99MN0='],
  ];
  it.each(cases)('scrypt(%j, salt=%s, N=%i, r=%i, p=%i, len=%i)', async (pw, salt, N, r, p, keyLength, expected) => {
    expect(await scryptHash(pw, { salt, N, r, p, keyLength })).toBe(expected);
  });
  it('check', async () => {
    const h = '$a0801$cmFuZG9tU2FsdA==$4BgX8flnz7UGOZ30L5nB7Y1aMJl2pg8JSpRxMhjwxrs=';
    expect(await scryptCheck('password', h)).toBe(true);
    expect(await scryptCheck('nope', h)).toBe(false);
  });
});
