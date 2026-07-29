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
