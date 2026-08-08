import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { PDFDocument, rgb, StandardFonts } from 'pdf-lib';
import sharp from 'sharp';

type ExpectedDocument = {
  documentType:
    | 'RG' | 'CIN' | 'CPF' | 'CNH' | 'PASSAPORTE' | 'DESCONHECIDO'
    | 'CERTIDAO_DE_CASAMENTO' | 'TITULO_DE_ELEITOR' | 'ALISTAMENTO_MILITAR'
    | 'COMPROVANTE_DE_RESIDENCIA' | 'CRM' | 'CARTAO_DO_CIDADAO' | 'CTPS';
  fullName: string | null;
  cpf: string | null;
  rg: string | null;
  cnh: string | null;
  passportNumber: string | null;
  birthDate: string | null;
  issuingAuthority: string | null;
  state: string | null;
  marriage?: Record<string, string | null> | null;
  voter?: Record<string, string | null> | null;
  military?: Record<string, string | null> | null;
  residence?: Record<string, string | null> | null;
  crm?: Record<string, string | null> | null;
  citizenCard?: Record<string, string | null> | null;
  workCard?: Record<string, string | null> | null;
};

type ExpectedSubset = Partial<ExpectedDocument>;

type Fixture = {
  id: string;
  fileName: string;
  contentType: 'application/pdf' | 'image/png' | 'image/jpeg';
  expected: ExpectedSubset | null;
  expectedApiStatus: 'COMPLETED' | 'REJECTED';
  runInAwsSmoke: boolean;
};

const outputDirectory = fileURLToPath(new URL('../../test-data/generated/', import.meta.url));
const watermark = 'DOCUMENTO FICTÍCIO — NÃO VÁLIDO';

const rg: ExpectedDocument = {
  documentType: 'RG', fullName: 'ANA EXEMPLO TESTE', cpf: '12345678909', rg: '000000000', cnh: null,
  passportNumber: null, birthDate: '1990-05-20', issuingAuthority: 'SSP', state: 'SP',
};
const rgFrontAndBack: ExpectedSubset = { documentType: 'RG', rg: '000000000' };
const cnh: ExpectedDocument = {
  documentType: 'CNH', fullName: 'BRUNO DADOS FICTICIOS', cpf: '12345678909', rg: null, cnh: '00000000000',
  passportNumber: null, birthDate: '1985-11-02', issuingAuthority: 'DETRAN', state: 'MG',
};
const passport: ExpectedDocument = {
  documentType: 'PASSAPORTE', fullName: 'CARLA DOCUMENTO TESTE', cpf: null, rg: null, cnh: null,
  passportNumber: 'TEST00001', birthDate: '1992-01-15', issuingAuthority: null, state: null,
};
const cpfOnly: ExpectedDocument = {
  documentType: 'CPF', fullName: 'DANIELA TESTE CONTROLADO', cpf: '12345678909', rg: null, cnh: null,
  passportNumber: null, birthDate: null, issuingAuthority: null, state: null,
};
const marriageCertificate: ExpectedDocument = {
  documentType: 'CERTIDAO_DE_CASAMENTO', fullName: null, cpf: null, rg: null, cnh: null, passportNumber: null,
  birthDate: null, issuingAuthority: null, state: null,
  marriage: { spouse1FullName: 'ANA TESTE', spouse2FullName: 'BRUNO TESTE', marriageDate: '2020-05-20', registryOffice: 'CARTORIO FICTICIO', registrationNumber: '123', book: 'A', sheet: '10', term: '20' },
};
const voterTitle: ExpectedDocument = {
  documentType: 'TITULO_DE_ELEITOR', fullName: 'CARLA TESTE', cpf: null, rg: null, cnh: null, passportNumber: null,
  birthDate: null, issuingAuthority: null, state: 'SP', voter: { registrationNumber: '123456789012', zone: '10', section: '20', municipality: 'SAO PAULO' },
};
const militaryEnlistment: ExpectedDocument = {
  documentType: 'ALISTAMENTO_MILITAR', fullName: 'DIEGO TESTE', cpf: null, rg: null, cnh: null, passportNumber: null,
  birthDate: null, issuingAuthority: null, state: null, military: { registrationNumber: '123456789' },
};
const residenceProof: ExpectedDocument = {
  documentType: 'COMPROVANTE_DE_RESIDENCIA', fullName: 'ERIKA TESTE', cpf: null, rg: null, cnh: null, passportNumber: null,
  birthDate: null, issuingAuthority: null, state: null, residence: { street: 'RUA TESTE', number: '100', complement: 'APTO 10', neighborhood: 'CENTRO', city: 'SAO PAULO', state: 'SP', postalCode: '01000000' },
};
const crm: ExpectedDocument = {
  documentType: 'CRM', fullName: 'FELIPE TESTE', cpf: null, rg: null, cnh: null, passportNumber: null,
  birthDate: null, issuingAuthority: null, state: null, crm: { registrationNumber: '12345', state: 'MG' },
};
const citizenCard: ExpectedDocument = {
  documentType: 'CARTAO_DO_CIDADAO', fullName: 'GABRIELA TESTE', cpf: null, rg: null, cnh: null, passportNumber: null,
  birthDate: null, issuingAuthority: null, state: null,
  citizenCard: { cardNumber: '12345678901', cardIssueNumber: '02', issueDate: '2009-02-09', issuer: 'CAIXA' },
};
const physicalWorkCard: ExpectedSubset = {
  documentType: 'CTPS', fullName: 'HELENA TESTE', cpf: '12345678909',
  birthDate: '1991-04-18',
  workCard: { format: 'FISICA', number: '012345', series: '00012', state: 'SP', issueDate: '2003-03-12' },
};
const digitalWorkCard: ExpectedSubset = {
  documentType: 'CTPS', fullName: 'HELENA TESTE', cpf: '12345678909',
  birthDate: '1991-04-18',
  workCard: { format: 'DIGITAL', number: null, series: null, state: null, issueDate: null },
};

function escapeXml(value: string) {
  const renderedValue = value === '000.000.000-00' ? '123.456.789-09' : value;
  return renderedValue.replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[character]!);
}

function cardSvg(title: string, fields: Array<[string, string | null]>) {
  const rows = fields.filter(([, value]) => value).map(([label, value], index) => `
    <text x="130" y="${300 + index * 60}" fill="#15324e" font-family="Arial, sans-serif" font-size="27" font-weight="700">${escapeXml(label)}</text>
    <text x="540" y="${300 + index * 60}" fill="#132233" font-family="Arial, sans-serif" font-size="27">${escapeXml(value!)}</text>`).join('');
  return `<svg width="1600" height="1000" viewBox="0 0 1600 1000" xmlns="http://www.w3.org/2000/svg">
    <rect width="1600" height="1000" fill="#e8f0f7"/>
    <rect x="70" y="70" width="1460" height="860" rx="36" fill="#ffffff" stroke="#93b6d5" stroke-width="6"/>
    <rect x="70" y="70" width="1460" height="160" rx="36" fill="#1d5f97"/>
    <text x="130" y="170" fill="#ffffff" font-family="Arial, sans-serif" font-size="46" font-weight="700">${escapeXml(title)}</text>
    <rect x="1150" y="280" width="250" height="310" rx="20" fill="#d5e3ed"/>
    <circle cx="1275" cy="380" r="62" fill="#8aa9bd"/>
    <path d="M1165 560c30-110 190-110 220 0" fill="#8aa9bd"/>
    ${rows}
    <text x="130" y="830" fill="#ad2430" font-family="Arial, sans-serif" font-size="33" font-weight="700">${watermark}</text>
    <text x="130" y="880" fill="#60778d" font-family="Arial, sans-serif" font-size="21">Massa sintética para testes automatizados da PoC</text>
  </svg>`;
}

async function createPdf(fileName: string, png: Buffer, pages = 1) {
  const pdf = await PDFDocument.create();
  const image = await pdf.embedPng(png);
  for (let index = 0; index < pages; index += 1) {
    const page = pdf.addPage([800, 500]);
    page.drawImage(image, { x: 0, y: 0, width: 800, height: 500 });
  }
  await writeFile(join(outputDirectory, fileName), await pdf.save());
}

async function createPdfWithImages(fileName: string, pngs: Buffer[]) {
  const pdf = await PDFDocument.create();
  for (const png of pngs) {
    const image = await pdf.embedPng(png);
    const page = pdf.addPage([800, 500]);
    page.drawImage(image, { x: 0, y: 0, width: 800, height: 500 });
  }
  await writeFile(join(outputDirectory, fileName), await pdf.save());
}

async function createTextPdf(fileName: string) {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  for (let index = 1; index <= 3; index += 1) {
    const page = pdf.addPage([595, 842]);
    page.drawText(watermark, { x: 60, y: 760, size: 18, font, color: rgb(0.7, 0.1, 0.1) });
    page.drawText(`Arquivo de teste com três páginas — página ${index}`, { x: 60, y: 700, size: 16, font });
  }
  await writeFile(join(outputDirectory, fileName), await pdf.save());
}

async function createNativeTextDocumentPdf(fileName: string, title: string, fields: Array<[string, string]>) {
  const pdf = await PDFDocument.create();
  const page = pdf.addPage([800, 600]);
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  page.drawText(title, { x: 60, y: 540, size: 20, font });
  fields.forEach(([label, value], index) => page.drawText(`${label}: ${value}`, { x: 60, y: 470 - index * 46, size: 14, font }));
  page.drawText(watermark, { x: 60, y: 60, size: 12, font, color: rgb(0.7, 0.1, 0.1) });
  await writeFile(join(outputDirectory, fileName), await pdf.save());
}

async function main() {
  await mkdir(outputDirectory, { recursive: true });
  const rgPng = await sharp(Buffer.from(cardSvg('IDENTIDADE FICTÍCIA — RG', [
    ['NOME', rg.fullName], ['CPF', '000.000.000-00'], ['RG', '000.000.000'], ['NASCIMENTO', '20/05/1990'], ['ÓRGÃO', 'SSP-SP'],
  ]))).png().toBuffer();
  const rgFrontPng = await sharp(Buffer.from(cardSvg('FRENTE FICTÍCIA — RG', [
    ['NOME', rg.fullName], ['NUMERO AUXILIAR', '48774918'], ['OBSERVACAO', 'NAO E RG'],
  ]))).png().toBuffer();
  const rgBackPng = await sharp(Buffer.from(cardSvg('VERSO FICTÍCIO — RG', [
    ['REGISTRO GERAL', '000.000.000'], ['NASCIMENTO', '20/05/1990'], ['ÓRGÃO', 'SSP-SP'],
  ]))).png().toBuffer();
  const cnhPng = await sharp(Buffer.from(cardSvg('CARTEIRA FICTÍCIA — CNH', [
    ['NOME', cnh.fullName], ['CPF', '000.000.000-00'], ['REGISTRO CNH', '00000000000'], ['NASCIMENTO', '02/11/1985'], ['ÓRGÃO', 'DETRAN-MG'],
  ]))).png().toBuffer();
  const passportPng = await sharp(Buffer.from(cardSvg('PASSPORT — FICTITIOUS TEST', [
    ['NAME', passport.fullName], ['PASSPORT NO.', passport.passportNumber], ['DATE OF BIRTH', '15/01/1992'],
  ]))).png().toBuffer();
  const cpfPng = await sharp(Buffer.from(cardSvg('COMPROVANTE FICTÍCIO DE CPF', [
    ['NOME', cpfOnly.fullName], ['CPF', '000.000.000-00'],
  ]))).png().toBuffer();
  const unknownPng = await sharp(Buffer.from(cardSvg('ARQUIVO DE TESTE NÃO CLASSIFICADO', [
    ['REFERÊNCIA', 'APENAS PARA TESTE'], ['STATUS', 'NÃO É DOCUMENTO DE IDENTIDADE'],
  ]))).png().toBuffer();

  const marriagePng = await sharp(Buffer.from(cardSvg('CERTIDAO FICTICIA DE CASAMENTO', [
    ['CONJUGE 1', marriageCertificate.marriage!.spouse1FullName], ['CONJUGE 2', marriageCertificate.marriage!.spouse2FullName], ['CASAMENTO', '20/05/2020'], ['CARTORIO', marriageCertificate.marriage!.registryOffice], ['REGISTRO', marriageCertificate.marriage!.registrationNumber], ['LIVRO', marriageCertificate.marriage!.book], ['FOLHA', marriageCertificate.marriage!.sheet], ['TERMO', marriageCertificate.marriage!.term],
  ]))).png().toBuffer();
  const voterPng = await sharp(Buffer.from(cardSvg('TITULO FICTICIO DE ELEITOR', [
    ['NOME', voterTitle.fullName], ['INSCRICAO', '1234 5678 9012'], ['MUNICIPIO', voterTitle.voter!.municipality], ['ZONA', '10'], ['SECAO', '20'], ['UF', voterTitle.state],
  ]))).png().toBuffer();
  const militaryPng = await sharp(Buffer.from(cardSvg('ALISTAMENTO MILITAR FICTICIO', [
    ['NOME', militaryEnlistment.fullName], ['REGISTRO', '123 456 789'],
  ]))).png().toBuffer();
  const residencePng = await sharp(Buffer.from(cardSvg('COMPROVANTE FICTICIO DE RESIDENCIA', [
    ['TITULAR', residenceProof.fullName], ['ENDERECO', 'RUA TESTE, 100 - APTO 10'], ['BAIRRO', 'CENTRO'], ['CIDADE/UF', 'SAO PAULO/SP'], ['CEP', '01000-000'],
  ]))).png().toBuffer();
  const crmPng = await sharp(Buffer.from(cardSvg('CARTEIRA FICTICIA CRM', [
    ['NOME', crm.fullName], ['CRM', '12345-MG'],
  ]))).png().toBuffer();
  const citizenCardPng = await sharp(Buffer.from(cardSvg('CARTAO FICTICIO DO CIDADAO - CAIXA', [
    ['NOME', citizenCard.fullName], ['NUMERO DO CARTAO', '1234 5678 901'], ['NUMERO DA VIA', '02'], ['EMISSAO', '09/02/2009'], ['EMISSOR', citizenCard.citizenCard!.issuer],
  ]))).png().toBuffer();
  const physicalWorkCardPng = await sharp(Buffer.from(cardSvg('CARTEIRA FICTICIA DE TRABALHO E PREVIDENCIA SOCIAL', [
    ['NOME', physicalWorkCard.fullName!], ['CPF', '000.000.000-00'], ['NASCIMENTO', '18/04/1991'], ['NUMERO', physicalWorkCard.workCard!.number], ['SERIE', '00012-SP'], ['EMISSAO', '12/03/2003'], ['ORGAO', 'MINISTERIO DO TRABALHO'],
  ]))).png().toBuffer();
  const digitalWorkCardPng = await sharp(Buffer.from(cardSvg('CARTEIRA DE TRABALHO DIGITAL FICTICIA', [
    ['NOME', digitalWorkCard.fullName!], ['CPF', '000.000.000-00'], ['NASCIMENTO', '18/04/1991'], ['IDENTIFICACAO', 'CPF'],
  ]))).png().toBuffer();

  await createPdf('rg-clean.pdf', rgPng);
  await createPdfWithImages('rg-front-and-back.pdf', [rgFrontPng, rgBackPng]);
  await createPdf('cpf-only.pdf', cpfPng);
  await createNativeTextDocumentPdf('marriage-certificate-text.pdf', 'CERTIDAO FICTICIA DE CASAMENTO', [
    ['CONJUGE 1', marriageCertificate.marriage!.spouse1FullName!], ['CONJUGE 2', marriageCertificate.marriage!.spouse2FullName!], ['CASAMENTO', '20/05/2020'], ['CARTORIO', marriageCertificate.marriage!.registryOffice!], ['REGISTRO', marriageCertificate.marriage!.registrationNumber!], ['LIVRO', marriageCertificate.marriage!.book!], ['FOLHA', marriageCertificate.marriage!.sheet!], ['TERMO', marriageCertificate.marriage!.term!],
  ]);
  await createPdf('marriage-certificate-scanned.pdf', marriagePng);
  await createTextPdf('pdf-three-pages.pdf');
  await sharp(cnhPng).png().toFile(`${outputDirectory}cnh-clean.png`);
  await sharp(cnhPng).rotate(3, { background: '#e8f0f7' }).png().toFile(`${outputDirectory}cnh-rotated.png`);
  await sharp(passportPng).jpeg({ quality: 78 }).toFile(`${outputDirectory}passport-clean.jpg`);
  await sharp(rgPng).resize({ width: 640 }).blur(0.5).jpeg({ quality: 48 }).toFile(`${outputDirectory}rg-low-resolution.jpg`);
  await sharp(unknownPng).png().toFile(`${outputDirectory}unknown.png`);
  await sharp(voterPng).png().toFile(`${outputDirectory}voter-title.png`);
  await sharp(militaryPng).jpeg({ quality: 82 }).toFile(`${outputDirectory}military-enlistment.jpg`);
  await sharp(residencePng).png().toFile(`${outputDirectory}residence-proof.png`);
  await sharp(crmPng).png().toFile(`${outputDirectory}crm-card.png`);
  await sharp(citizenCardPng).png().toFile(`${outputDirectory}citizen-card.png`);
  await createPdf('work-card-physical.pdf', physicalWorkCardPng);
  await sharp(digitalWorkCardPng).png().toFile(`${outputDirectory}work-card-digital.png`);

  const fixtures: Fixture[] = [
    { id: 'rg-clean-pdf', fileName: 'rg-clean.pdf', contentType: 'application/pdf', expected: rg, expectedApiStatus: 'COMPLETED', runInAwsSmoke: true },
    { id: 'rg-front-and-back', fileName: 'rg-front-and-back.pdf', contentType: 'application/pdf', expected: rgFrontAndBack, expectedApiStatus: 'COMPLETED', runInAwsSmoke: true },
    { id: 'cpf-only-pdf', fileName: 'cpf-only.pdf', contentType: 'application/pdf', expected: cpfOnly, expectedApiStatus: 'COMPLETED', runInAwsSmoke: false },
    { id: 'cnh-clean-png', fileName: 'cnh-clean.png', contentType: 'image/png', expected: cnh, expectedApiStatus: 'COMPLETED', runInAwsSmoke: true },
    { id: 'cnh-rotated-png', fileName: 'cnh-rotated.png', contentType: 'image/png', expected: cnh, expectedApiStatus: 'COMPLETED', runInAwsSmoke: false },
    { id: 'passport-clean-jpg', fileName: 'passport-clean.jpg', contentType: 'image/jpeg', expected: passport, expectedApiStatus: 'COMPLETED', runInAwsSmoke: false },
    { id: 'rg-low-resolution-jpg', fileName: 'rg-low-resolution.jpg', contentType: 'image/jpeg', expected: rg, expectedApiStatus: 'COMPLETED', runInAwsSmoke: false },
    { id: 'unknown-png', fileName: 'unknown.png', contentType: 'image/png', expected: { documentType: 'DESCONHECIDO', fullName: null, cpf: null, rg: null, cnh: null, passportNumber: null, birthDate: null, issuingAuthority: null, state: null }, expectedApiStatus: 'COMPLETED', runInAwsSmoke: false },
    { id: 'marriage-certificate-text', fileName: 'marriage-certificate-text.pdf', contentType: 'application/pdf', expected: marriageCertificate, expectedApiStatus: 'COMPLETED', runInAwsSmoke: true },
    { id: 'marriage-certificate-scanned', fileName: 'marriage-certificate-scanned.pdf', contentType: 'application/pdf', expected: marriageCertificate, expectedApiStatus: 'COMPLETED', runInAwsSmoke: true },
    { id: 'voter-title', fileName: 'voter-title.png', contentType: 'image/png', expected: voterTitle, expectedApiStatus: 'COMPLETED', runInAwsSmoke: true },
    { id: 'military-enlistment', fileName: 'military-enlistment.jpg', contentType: 'image/jpeg', expected: militaryEnlistment, expectedApiStatus: 'COMPLETED', runInAwsSmoke: true },
    { id: 'residence-proof', fileName: 'residence-proof.png', contentType: 'image/png', expected: residenceProof, expectedApiStatus: 'COMPLETED', runInAwsSmoke: true },
    { id: 'crm-card', fileName: 'crm-card.png', contentType: 'image/png', expected: crm, expectedApiStatus: 'COMPLETED', runInAwsSmoke: true },
    { id: 'citizen-card', fileName: 'citizen-card.png', contentType: 'image/png', expected: citizenCard, expectedApiStatus: 'COMPLETED', runInAwsSmoke: true },
    { id: 'work-card-physical', fileName: 'work-card-physical.pdf', contentType: 'application/pdf', expected: physicalWorkCard, expectedApiStatus: 'COMPLETED', runInAwsSmoke: true },
    { id: 'work-card-digital', fileName: 'work-card-digital.png', contentType: 'image/png', expected: digitalWorkCard, expectedApiStatus: 'COMPLETED', runInAwsSmoke: true },
    { id: 'pdf-three-pages', fileName: 'pdf-three-pages.pdf', contentType: 'application/pdf', expected: null, expectedApiStatus: 'REJECTED', runInAwsSmoke: false },
  ];
  await writeFile(`${outputDirectory}fixture-manifest.json`, `${JSON.stringify({ generatedAt: new Date().toISOString(), watermark, fixtures }, null, 2)}\n`);
  console.log(`Generated ${fixtures.length} synthetic fixtures in ${outputDirectory}`);
}

await main();
