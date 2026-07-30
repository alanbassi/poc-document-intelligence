import assert from 'node:assert/strict';
import test from 'node:test';
import { mapBdaResult } from '../src/result-mapper.js';

test('maps BDA custom output to the public JSON contract', () => {
  const result = mapBdaResult({
    outputSegments: [{
      customOutput: {
        inference_result: {
          documentType: 'cnh',
          fullName: ' JOÃO DA SILVA ',
          cpf: '123.456.789-09',
          cnh: '123 456 789 00',
          birthDate: '20/05/1990',
          issuingAuthority: 'DETRAN',
          state: 'sp',
        },
      },
    }],
  });

  assert.deepEqual(result, {
    documentType: 'CNH',
    fullName: 'JOÃO DA SILVA',
    cpf: '12345678909',
    rg: null,
    cnh: '12345678900',
    passportNumber: null,
    birthDate: '1990-05-20',
    issuingAuthority: 'DETRAN',
    state: 'SP',
  });
});

test('maps the custom result.json format returned by a BDA project', () => {
  const result = mapBdaResult({
    matched_blueprint: { name: 'poc-identity-document' },
    inference_result: {
      documentType: 'RG',
      fullName: 'ANA EXEMPLO TESTE',
      cpf: '123.456.789-09',
      rg: '000.000.000',
      birthDate: '20/05/1990',
      issuingAuthority: 'SSP',
      state: 'SP',
    },
  });

  assert.deepEqual(result, {
    documentType: 'RG',
    fullName: 'ANA EXEMPLO TESTE',
    cpf: '12345678909',
    rg: '000000000',
    cnh: null,
    passportNumber: null,
    birthDate: '1990-05-20',
    issuingAuthority: 'SSP',
    state: 'SP',
  });
});

test('returns null for an invalid CPF instead of passing it through', () => {
  const result = mapBdaResult({ inference_result: { cpf: '000.000.000-00' } });
  assert.equal(result.cpf, null);
});
