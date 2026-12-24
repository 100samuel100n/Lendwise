import test from 'node:test';
import assert from 'node:assert/strict';
import { validateIdentifier, maskIdentifier } from '../src/identifiers';

const ok = (k: any, v: string) => assert.equal(validateIdentifier(k, v).valid, true, `${k} ${v} should be valid`);
const bad = (k: any, v: string) => assert.equal(validateIdentifier(k, v).valid, false, `${k} ${v} should be invalid`);

test('checksum-validated identifiers', () => {
  ok('IT_CF', 'RSSMRA85T10A562S');
  bad('IT_CF', 'RSSMRA85T10A562X');
  ok('ES_DNI_NIE', '12345678Z');
  bad('ES_DNI_NIE', '12345678A');
  ok('ES_DNI_NIE', 'X1234567L');
  ok('CA_SIN', '123 456 782');
  bad('CA_SIN', '046 454 286');
  bad('CA_SIN', '123 456 783');
  ok('NL_BSN', '111222333');
  bad('NL_BSN', '111222334');
  ok('NZ_IRD', '49-091-850');
  ok('AU_TFN', '123 456 782');
  bad('AU_TFN', '123 456 783');
  ok('PT_NIF', '123456789');
  ok('SE_PERSONNUMMER', '811228-9874');
  bad('SE_PERSONNUMMER', '811228-9875');
  ok('CH_AHV', '756.9217.0769.85');
  ok('FI_HETU', '131052-308T');
  bad('FI_HETU', '131052-308U');
  ok('BE_RRN', '85.07.30-033.28');
  ok('DE_STEUER_ID', '65929970489');
});

test('format-level identifiers', () => {
  ok('US_SSN', '123-45-6789');
  bad('US_SSN', '000-12-3456');
  bad('US_SSN', '666-12-3456');
  bad('US_SSN', '912-34-5678');
  ok('GB_NINO', 'AB 12 34 56 C');
  bad('GB_NINO', 'QQ 12 34 56 C');
  bad('GB_NINO', 'BG123456A');
  assert.equal(validateIdentifier('US_SSN', '123-45-6789').checksumVerified, false);
  assert.equal(validateIdentifier('CA_SIN', '123456782').checksumVerified, true);
});

test('masking never reveals more than the last four', () => {
  assert.equal(maskIdentifier('123456789'), '•••••6789');
});
