import assert from 'node:assert/strict';
import test from 'node:test';
import { createCanvas } from '@napi-rs/canvas';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import { hasSufficientNativeText, preparePdfInputs } from '../src/document-preprocessor.js';
import { extractCtpsFormatFromStandardOutput, extractLabeledRgFromStandardOutput, extractPisFromStandardOutput, extractResidenceFromStandardOutput, isCnisOrPisStatementFromStandardOutput, mergePisOcrFallback } from '../src/bda-standard-output.js';
import { bdaResidencePostalCode, mapBdaResult, mergeExtractedDocuments } from '../src/result-mapper.js';

const noSpecificDocumentData = {
  marriage: null,
  voter: null,
  military: null,
  residence: null,
  crm: null,
  citizenCard: null,
  workCard: null,
  pis: null,
};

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
    ...noSpecificDocumentData,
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
    ...noSpecificDocumentData,
  });
});

test('reads a structured residence postal code even when the page type is blank', () => {
  assert.equal(bdaResidencePostalCode({ inference_result: { documentType: '', residencePostalCode: '05586-000' } }), '05586000');
});

test('uses a labelled RG in standard BDA OCR output to reject auxiliary numbers', () => {
  assert.equal(extractLabeledRgFromStandardOutput({ image: { text_lines: [
    { text: 'NUMERO AUXILIAR 12345678' },
    { text: 'REGISTRO GERAL 123.456.789-0' },
  ] } }), '123.456.789-0');
  assert.equal(extractLabeledRgFromStandardOutput({ image: { text_lines: [{ text: 'NUMERO AUXILIAR 12345678' }] } }), null);
  assert.equal(extractLabeledRgFromStandardOutput({ document: { representation: { text: 'REGISTRO 123.456.789-0 GERAL' } } }), '123.456.789-0');
  assert.equal(extractLabeledRgFromStandardOutput({}), undefined);

  const rejected = mapBdaResult({ inference_result: { documentType: 'RG', rg: '12345678' } }, { rgOverride: null });
  assert.equal(rejected.rg, null);
});

test('uses an explicit CTPS heading in standard BDA OCR output as a safe fallback', () => {
  assert.equal(extractCtpsFormatFromStandardOutput({ document: { representation: { text: 'CARTEIRA DE TRABALHO E PREVIDÊNCIA SOCIAL' } } }), 'FISICA');
  assert.equal(extractCtpsFormatFromStandardOutput({ document: { representation: { text: 'CARTEIRA DE TRABALHO DIGITAL' } } }), 'DIGITAL');
  assert.equal(extractCtpsFormatFromStandardOutput({ document: { representation: { text: 'CONTRATO DE TRABALHO' } } }), null);

  const workCard = mapBdaResult({ inference_result: { documentType: 'DESCONHECIDO', rg: '41625', state: 'SP' } }, { workCardFormatOverride: 'FISICA' });
  assert.equal(workCard.documentType, 'CTPS');
  assert.equal(workCard.rg, null);
  assert.equal(workCard.state, null);
  assert.equal(workCard.workCard?.format, 'FISICA');
});

test('does not classify a CNIS/PIS statement as CTPS only because it lists CTPS data', () => {
  const standardOutput = { document: { representation: { text: [
    'INSS - CNIS DADOS CADASTRAIS',
    'ADMINISTRADOR DO NIT: PIS',
    'DOCUMENTOS: CTPS 92077 SERIE 309 SP',
  ].join('\n') } } };
  assert.equal(extractCtpsFormatFromStandardOutput(standardOutput), null);
  assert.equal(isCnisOrPisStatementFromStandardOutput(standardOutput), true);

  const result = mapBdaResult({ inference_result: {
    documentType: 'CTPS', workCardFormat: 'FISICA', workCardNumber: '92077', workCardSeries: '309', workCardState: 'SP',
  } }, { suppressWorkCardClassification: true });
  assert.equal(result.documentType, 'DESCONHECIDO');
  assert.equal(result.workCard, null);
});

test('maps a CNIS statement administered by PIS to the dedicated PIS contract', () => {
  const standardOutput = { document: { representation: { text: [
    'INSS - INSTITUTO NACIONAL DO SEGURO SOCIAL',
    'CNIS - Cadastro Nacional de Informações Sociais',
    'Dados Cadastrais do CNIS',
    'CPF 380.691.098-74 CTPS Número: 92077, Série: 309, UF: SP',
    '200.88742.74-6NIT Fonte do NIT CADSUS',
    'Administrador do NIT PIS Fonte Cadastramento MTE',
    'Data de Cadastramento 24/11/2002',
  ].join('\n') } } };
  const pisOverride = extractPisFromStandardOutput(standardOutput);
  assert.deepEqual(pisOverride, { nit: '20088742746', administrator: 'PIS', registrationDate: '24/11/2002' });
  assert.deepEqual(extractPisFromStandardOutput({ document: { representation: { text: [
    'CNIS - Cadastro Nacional de Informações Sociais',
    'NIT 200.88742.74-6 Fonte do NIT CADSUS',
    'Administrador do NIT PIS',
  ].join('\n') } } }), { nit: '20088742746', administrator: 'PIS', registrationDate: null });
  assert.deepEqual(mergePisOcrFallback(
    { nit: null, administrator: 'PIS', registrationDate: '24/11/2002' },
    { nit: '20088742746', administrator: null, registrationDate: null },
  ), { nit: '20088742746', administrator: 'PIS', registrationDate: '24/11/2002' });

  const result = mapBdaResult({ inference_result: {
    documentType: 'CTPS', fullName: 'RENAN TESTE', cpf: '380.691.098-74', birthDate: '23/04/1988', issuingAuthority: 'SSP', state: 'SP',
  } }, { documentTypeOverride: 'PIS', pisOverride: pisOverride! });
  assert.equal(result.documentType, 'PIS');
  assert.equal(result.cpf, '38069109874');
  assert.equal(result.issuingAuthority, null);
  assert.equal(result.state, null);
  assert.deepEqual(result.pis, { nit: '20088742746', administrator: 'PIS', registrationDate: '2002-11-24' });
});

test('uses generic bill evidence and a complete address as a conservative residence fallback', () => {
  const fallback = extractResidenceFromStandardOutput({ document: { representation: { text: [
    'EMPRESA DE ENERGIA CONTA DE SERVICO', 'ANA TESTE R. TESTE 100 VILA EXEMPLO CEP 01000-000 SAO PAULO / SP',
    'MES REFERENCIA: 07/2025', 'DATA DE EMISSAO: 27/07/2025', 'VENCIMENTO: 10/08/2025',
  ].join('\n') } } });
  assert.deepEqual(fallback, { issuer: null, issueDate: '27/07/2025', dueDate: '10/08/2025', referenceMonth: '07/2025', street: 'R. TESTE', number: '100', neighborhood: 'VILA EXEMPLO', city: 'SAO PAULO', state: 'SP', postalCode: '01000000' });
  assert.equal(extractResidenceFromStandardOutput({ document: { representation: { text: 'DECLARACAO RUA TESTE 100 01000-000 SAO PAULO - SP' } } }), null);

  const result = mapBdaResult({ inference_result: { documentType: 'DESCONHECIDO', cpf: '123.456.789-09', rg: '123456789' } }, { residenceOverride: { ...fallback!, complement: null } });
  assert.equal(result.documentType, 'COMPROVANTE_DE_RESIDENCIA');
  assert.equal(result.cpf, null);
  assert.equal(result.rg, null);
  assert.equal(result.residence?.issuer, null);
  assert.equal(result.residence?.postalCode, '01000000');
});

test('returns a due date only when standard OCR ties it to the Vencimento label', () => {
  const fallback = extractResidenceFromStandardOutput({ document: { representation: { text: [
    'CONTA DE ENERGIA',
    'R IQUIRIRIM 265 VILA INDIANA CEP 05586-000 SAO PAULO / SP',
    'PAGO 03/12/2025',
    'VENCIMENTO 01/12/2025',
    'ESSA CONTA E DE: NOVEMBRO 2025',
  ].join('\n') } } });
  assert.equal(fallback?.dueDate, '01/12/2025');
  assert.equal(fallback?.referenceMonth, '11/2025');

  const verified = mapBdaResult({ inference_result: {
    documentType: 'COMPROVANTE_DE_RESIDENCIA', residenceDueDate: '03/12/2025', residenceReferenceMonth: '11/2025',
  } }, { residenceOverride: fallback! });
  assert.equal(verified.residence?.dueDate, '2025-12-01');
  assert.equal(verified.residence?.referenceMonth, '11/2025');

  const unverified = mapBdaResult({ inference_result: {
    documentType: 'COMPROVANTE_DE_RESIDENCIA', residenceDueDate: '03/12/2025',
  } });
  assert.equal(unverified.residence?.dueDate, null);

  const namedMonth = mapBdaResult({ inference_result: {
    documentType: 'COMPROVANTE_DE_RESIDENCIA', residenceReferenceMonth: 'NOVEMBRO 2025',
  } });
  assert.equal(namedMonth.residence?.referenceMonth, '11/2025');
});

test('uses the recipient address instead of a corporate header when a bill has two addresses', () => {
  const fallback = extractResidenceFromStandardOutput({ document: { representation: { text: [
    'NEOENERGIA ELEKTRO CONTA DE ENERGIA',
    'RUA ANTENOR DE SOUZA, 321 CEP 13053-024 CAMPINAS - SP',
    'ENDERECO R. DOS CRAVOS, 185 - CASA 02 - VILA ESPANHOLA - FRANCISCO MORATO - SP CEP 07990-050',
  ].join('\n') } } });
  assert.equal(fallback?.street, 'R. DOS CRAVOS');
  assert.equal(fallback?.number, '185');
  assert.equal(fallback?.postalCode, '07990050');

  const result = mapBdaResult({ inference_result: {
    documentType: 'COMPROVANTE_DE_RESIDENCIA',
    residenceStreet: 'NEOENERGIA ELEKTRO RUA ANTENOR DE SOUZA 321 CEP 13053-024 CAMPINAS SP',
    residenceCity: 'FRANCISCO MORATO', residenceState: 'SP', residencePostalCode: '07990-050',
  } }, { residenceOverride: fallback });
  assert.equal(result.residence?.street, 'R. DOS CRAVOS');
  assert.equal(result.residence?.number, '185');
  assert.equal(result.residence?.city, 'FRANCISCO MORATO');
});

test('does not mistake Regime for the R abbreviation of a residence street', () => {
  const fallback = extractResidenceFromStandardOutput({ document: { representation: { text: [
    'CONTA DE ENERGIA REGIME ESPECIAL PROC. 100',
    'R IQUIRIRIM 265 VILA INDIANA CEP 05586-000 SAO PAULO / SP',
  ].join('\n') } } });
  assert.equal(fallback?.street, 'R IQUIRIRIM');
  assert.equal(fallback?.number, '265');
  assert.equal(fallback?.postalCode, '05586000');
});

test('uses the structured postal code to select the recipient address among multiple addresses', () => {
  const fallback = extractResidenceFromStandardOutput({ document: { representation: { text: [
    'ELETROPAULO NOTA FISCAL CNPJ 00.000.000/0001-00',
    'R IQUIRIRIM 265 VILA INDIANA CEP 05586-000 SAO PAULO / SP',
    'AV. DAS NACOES UNIDAS 14401 CEP 04794-000 SAO PAULO / SP',
  ].join('\n') } } }, '05586000');
  assert.equal(fallback?.recipientStreet, true);
  assert.equal(fallback?.street, 'R IQUIRIRIM');
  assert.equal(fallback?.postalCode, '05586000');
});

test('accepts an OCR postal code separated with a space', () => {
  const fallback = extractResidenceFromStandardOutput({ document: { representation: { text: [
    'ELETROPAULO NOTA FISCAL CNPJ 00.000.000/0001-00',
    'R IQUIRIRIM 265 VILA INDIANA CEP 05586 000 SAO PAULO / SP',
  ].join('\n') } } }, '05586000');
  assert.equal(fallback?.recipientStreet, true);
  assert.equal(fallback?.street, 'R IQUIRIRIM');
});

test('prefers a recipient OCR street when it agrees with the structured postal code', () => {
  const result = mapBdaResult({ inference_result: {
    documentType: 'COMPROVANTE_DE_RESIDENCIA',
    residenceStreet: 'Av. das Nacoes Unidas', residencePostalCode: '05586-000',
  } }, { residenceOverride: { street: 'R IQUIRIRIM', postalCode: '05586000', recipientStreet: true } });

  assert.equal(result.residence?.street, 'R IQUIRIRIM');
});

test('keeps the BDA street when the recipient OCR postal code does not match', () => {
  const result = mapBdaResult({ inference_result: {
    documentType: 'COMPROVANTE_DE_RESIDENCIA',
    residenceStreet: 'RUA EXEMPLO', residencePostalCode: '01000-000',
  } }, { residenceOverride: { street: 'RUA OUTRA', postalCode: '02000000', recipientStreet: true } });

  assert.equal(result.residence?.street, 'RUA EXEMPLO');
});

test('repairs common OCR character swaps in a city name', () => {
  const result = mapBdaResult({ inference_result: {
    documentType: 'COMPROVANTE_DE_RESIDENCIA', residenceCity: 'SAO PAUL 0', residenceState: 'SP',
  } });
  assert.equal(result.residence?.city, 'SAO PAULO');
});

test('uses OCR for a broken neighborhood but keeps a valid BDA value on an ordinary conflict', () => {
  const fallback = { neighborhood: 'VILA INDIANA' };
  const repaired = mapBdaResult({ inference_result: {
    documentType: 'COMPROVANTE_DE_RESIDENCIA', residenceNeighborhood: 'VII A INDIANA',
  } }, { residenceOverride: fallback });
  assert.equal(repaired.residence?.neighborhood, 'VILA INDIANA');

  const bdaWins = mapBdaResult({ inference_result: {
    documentType: 'COMPROVANTE_DE_RESIDENCIA', residenceNeighborhood: 'BAIRRO ALFA',
  } }, { residenceOverride: { neighborhood: 'BAIRRO BETA' } });
  assert.equal(bdaWins.residence?.neighborhood, 'BAIRRO ALFA');
});

test('normalizes the known OCR split of VILA in a residence neighborhood', () => {
  const result = mapBdaResult({ inference_result: {
    documentType: 'COMPROVANTE_DE_RESIDENCIA', residenceNeighborhood: 'VII A INDIANA',
  } });

  assert.equal(result.residence?.neighborhood, 'VILA INDIANA');
});

test('does not expose identity numbers when the document remains unknown', () => {
  const result = mapBdaResult({ inference_result: { documentType: 'DESCONHECIDO', cpf: '123.456.789-09', rg: '123456789' } });
  assert.equal(result.cpf, null);
  assert.equal(result.rg, null);
});

test('returns null for an invalid CPF instead of passing it through', () => {
  const result = mapBdaResult({ inference_result: { cpf: '000.000.000-00' } });
  assert.equal(result.cpf, null);
});

test('normalizes legacy English document types to the Portuguese public contract', () => {
  assert.equal(mapBdaResult({ inference_result: { documentType: 'PASSPORT' } }).documentType, 'PASSAPORTE');
  assert.equal(mapBdaResult({ inference_result: { documentType: 'UNKNOWN' } }).documentType, 'DESCONHECIDO');
});

test('removes a trailing field label accidentally included in a holder name', () => {
  const result = mapBdaResult({ inference_result: { fullName: 'DIEGO TESTE NOME' } });
  assert.equal(result.fullName, 'DIEGO TESTE');
});

test('maps the specific fields of the planned document types', () => {
  const marriage = mapBdaResult({ inference_result: {
    documentType: 'CERTIDAO_DE_CASAMENTO', marriageSpouse1FullName: 'ANA TESTE', marriageSpouse2FullName: 'BRUNO TESTE',
    marriageDate: '20/05/2020', marriageRegistryOffice: '1º OFÍCIO', marriageRegistrationNumber: '123', marriageBook: 'A', marriageSheet: '10', marriageTerm: '20',
  } });
  assert.deepEqual(marriage.marriage, {
    spouse1FullName: 'ANA TESTE', spouse2FullName: 'BRUNO TESTE', marriageDate: '2020-05-20', registryOffice: '1º OFÍCIO',
    registrationNumber: '123', book: 'A', sheet: '10', term: '20',
  });

  const marriageWithAmbiguousTopLevelFields = mapBdaResult({ inference_result: {
    documentType: 'CERTIDAO_DE_CASAMENTO', fullName: 'ANA TESTE', cpf: '123.456.789-09', state: 'São Paulo',
    marriageSpouse1FullName: 'ANA TESTE', marriageSpouse2FullName: 'BRUNO TESTE', marriageRegistrationNumber: '123',
  } });
  assert.equal(marriageWithAmbiguousTopLevelFields.fullName, null);
  assert.equal(marriageWithAmbiguousTopLevelFields.cpf, null);
  assert.equal(marriageWithAmbiguousTopLevelFields.state, null);
  assert.equal(marriageWithAmbiguousTopLevelFields.marriage?.spouse1FullName, 'ANA TESTE');

  const identityWithFullStateName = mapBdaResult({ inference_result: { documentType: 'RG', state: 'São Paulo' } });
  assert.equal(identityWithFullStateName.state, 'SP');

  const residence = mapBdaResult({ inference_result: {
    documentType: 'COMPROVANTE_DE_RESIDENCIA', residenceStreet: 'RUA TESTE', residenceNumber: '100', residenceCity: 'SÃO PAULO', residenceState: 'sp', residencePostalCode: '01000-000',
  } });
  assert.deepEqual(residence.residence, {
    issuer: null, issueDate: null, dueDate: null, referenceMonth: null,
    street: 'RUA TESTE', number: '100', complement: null, neighborhood: null, city: 'SÃO PAULO', state: 'SP', postalCode: '01000000',
  });

  const voter = mapBdaResult({ inference_result: {
    documentType: 'TITULO_DE_ELEITOR', voterRegistrationNumber: '1234 5678 9012', voterZone: '10', voterSection: '20', voterMunicipality: 'SAO PAULO', voterIssueDate: '09/02/2009',
  } });
  assert.deepEqual(voter.voter, { registrationNumber: '123456789012', zone: '10', section: '20', municipality: 'SAO PAULO', issueDate: '2009-02-09' });

  const military = mapBdaResult({ inference_result: { documentType: 'ALISTAMENTO_MILITAR', militaryRegistrationNumber: '123 456 789' } });
  assert.deepEqual(military.military, { registrationNumber: '123456789' });

  const crm = mapBdaResult({ inference_result: { documentType: 'CRM', crmRegistrationNumber: '12345-MG', crmState: 'mg' } });
  assert.deepEqual(crm.crm, { registrationNumber: '12345', state: 'MG' });

  const citizenCard = mapBdaResult({ inference_result: {
    documentType: 'CARTAO_DO_CIDADAO', fullName: 'GABRIELA TESTE', rg: '02',
    citizenCardNumber: '1234 5678 901', citizenCardIssueNumber: '02', citizenCardIssueDate: '09/02/2009', citizenCardIssuer: 'CAIXA',
  } });
  assert.equal(citizenCard.fullName, 'GABRIELA TESTE');
  assert.equal(citizenCard.rg, null);
  assert.equal(citizenCard.issuingAuthority, null);
  assert.deepEqual(citizenCard.citizenCard, { cardNumber: '12345678901', cardIssueNumber: '02', issueDate: '2009-02-09', issuer: 'CAIXA' });

  const physicalWorkCard = mapBdaResult({ inference_result: {
    documentType: '', fullName: 'GABRIELA TESTE', workCardFormat: 'fisica', workCardNumber: '012345', workCardSeries: '00012', workCardState: 'sp', workCardIssueDate: '12/03/2003',
  } });
  assert.deepEqual(physicalWorkCard.workCard, { format: 'FISICA', number: '012345', series: '00012', state: 'SP', issueDate: '2003-03-12' });

  const digitalWorkCard = mapBdaResult({ inference_result: { documentType: 'CTPS_DIGITAL', workCardFormat: 'DIGITAL' } });
  assert.deepEqual(digitalWorkCard.workCard, { format: 'DIGITAL', number: null, series: null, state: null, issueDate: null });
});

test('uses the document flow only when every PDF page has enough native text', () => {
  assert.equal(hasSufficientNativeText(['A'.repeat(80), 'B'.repeat(80)]), true);
  assert.equal(hasSufficientNativeText(['A'.repeat(80), '']), false);
});

test('keeps a textual PDF in the document BDA flow', async () => {
  const pdf = await PDFDocument.create();
  const page = pdf.addPage([1000, 400]);
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  page.drawText('TEXTO NATIVO '.repeat(20), { x: 30, y: 300, size: 8, font });

  const inputs = await preparePdfInputs(await pdf.save());
  assert.deepEqual(inputs, [{ contentType: 'application/pdf' }]);
});

test('renders scanned PDF pages sequentially for the image BDA flow', async () => {
  const canvas = createCanvas(900, 500);
  const context = canvas.getContext('2d');
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, 900, 500);
  context.fillStyle = '#2d6a4f';
  context.fillRect(120, 180, 650, 180);
  context.fillStyle = '#000000';
  context.font = '32px sans-serif';
  context.fillText('DOCUMENTO FICTICIO', 180, 280);

  const pdf = await PDFDocument.create();
  const embedded = await pdf.embedPng(canvas.toBuffer('image/png'));
  for (let index = 0; index < 2; index += 1) {
    const page = pdf.addPage([600, 400]);
    page.drawImage(embedded, { x: 0, y: 0, width: 600, height: 400 });
  }

  const inputs = await preparePdfInputs(await pdf.save());
  assert.equal(inputs.length, 2);
  for (const input of inputs) {
    assert.equal(input.contentType, 'image/png');
    assert.ok(input.body && input.body.length > 500);
  }
});

test('merges matching values across pages and removes conflicts', () => {
  const result = mergeExtractedDocuments([
    { documentType: 'RG', fullName: 'PESSOA FICTICIA', cpf: '12345678909', rg: '123456789', cnh: null, passportNumber: null, birthDate: null, issuingAuthority: null, state: 'SP', ...noSpecificDocumentData },
    { documentType: 'DESCONHECIDO', fullName: 'PESSOA FICTICIA', cpf: '12345678909', rg: '987654321', cnh: null, passportNumber: null, birthDate: '1990-05-20', issuingAuthority: 'SSP', state: 'SP', ...noSpecificDocumentData },
  ]);

  assert.equal(result.documentType, 'RG');
  assert.equal(result.fullName, 'PESSOA FICTICIA');
  assert.equal(result.rg, null);
  assert.equal(result.birthDate, '1990-05-20');
});

test('keeps CTPS classification across pages when an internal page is mistaken for RG', () => {
  const result = mergeExtractedDocuments([
    { documentType: 'CTPS', fullName: 'PESSOA FICTICIA', cpf: null, rg: null, cnh: null, passportNumber: null, birthDate: null, issuingAuthority: null, state: null, marriage: null, voter: null, military: null, residence: null, crm: null, citizenCard: null, workCard: { format: 'FISICA', number: null, series: null, state: null, issueDate: null }, pis: null },
    { documentType: 'RG', fullName: null, cpf: null, rg: '41625', cnh: null, passportNumber: null, birthDate: null, issuingAuthority: null, state: 'SP', ...noSpecificDocumentData },
  ]);

  assert.equal(result.documentType, 'CTPS');
  assert.equal(result.workCard?.format, 'FISICA');
  assert.equal(result.rg, null);
  assert.equal(result.state, null);
});

test('keeps the RG from the back page when the front auxiliary number was rejected', () => {
  const result = mergeExtractedDocuments([
    { documentType: 'RG', fullName: null, cpf: null, rg: null, cnh: null, passportNumber: null, birthDate: null, issuingAuthority: null, state: null, ...noSpecificDocumentData },
    { documentType: 'RG', fullName: null, cpf: null, rg: '1234567890', cnh: null, passportNumber: null, birthDate: null, issuingAuthority: null, state: null, ...noSpecificDocumentData },
  ]);

  assert.equal(result.rg, '1234567890');
});
