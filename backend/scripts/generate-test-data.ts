import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { PDFDocument, rgb, StandardFonts } from 'pdf-lib';
import sharp from 'sharp';

type ExpectedDocument = {
  documentType: 'RG' | 'CIN' | 'CPF' | 'CNH' | 'PASSPORT' | 'UNKNOWN';
  fullName: string | null;
  cpf: string | null;
  rg: string | null;
  cnh: string | null;
  passportNumber: string | null;
  birthDate: string | null;
  issuingAuthority: string | null;
  state: string | null;
};

type Fixture = {
  id: string;
  fileName: string;
  contentType: 'application/pdf' | 'image/png' | 'image/jpeg';
  expected: ExpectedDocument | null;
  expectedApiStatus: 'COMPLETED' | 'REJECTED';
  runInAwsSmoke: boolean;
};

const outputDirectory = fileURLToPath(new URL('../../test-data/generated/', import.meta.url));
const watermark = 'DOCUMENTO FICTÍCIO — NÃO VÁLIDO';

const rg: ExpectedDocument = {
  documentType: 'RG', fullName: 'ANA EXEMPLO TESTE', cpf: '12345678909', rg: '000000000', cnh: null,
  passportNumber: null, birthDate: '1990-05-20', issuingAuthority: 'SSP', state: 'SP',
};
const cnh: ExpectedDocument = {
  documentType: 'CNH', fullName: 'BRUNO DADOS FICTICIOS', cpf: '12345678909', rg: null, cnh: '00000000000',
  passportNumber: null, birthDate: '1985-11-02', issuingAuthority: 'DETRAN', state: 'MG',
};
const passport: ExpectedDocument = {
  documentType: 'PASSPORT', fullName: 'CARLA DOCUMENTO TESTE', cpf: null, rg: null, cnh: null,
  passportNumber: 'TEST00001', birthDate: '1992-01-15', issuingAuthority: null, state: null,
};
const cpfOnly: ExpectedDocument = {
  documentType: 'CPF', fullName: 'DANIELA TESTE CONTROLADO', cpf: '12345678909', rg: null, cnh: null,
  passportNumber: null, birthDate: null, issuingAuthority: null, state: null,
};

function escapeXml(value: string) {
  const renderedValue = value === '000.000.000-00' ? '123.456.789-09' : value;
  return renderedValue.replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[character]!);
}

function cardSvg(title: string, fields: Array<[string, string | null]>) {
  const rows = fields.filter(([, value]) => value).map(([label, value], index) => `
    <text x="130" y="${330 + index * 72}" fill="#15324e" font-family="Arial, sans-serif" font-size="27" font-weight="700">${escapeXml(label)}</text>
    <text x="540" y="${330 + index * 72}" fill="#132233" font-family="Arial, sans-serif" font-size="27">${escapeXml(value!)}</text>`).join('');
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

async function main() {
  await mkdir(outputDirectory, { recursive: true });
  const rgPng = await sharp(Buffer.from(cardSvg('IDENTIDADE FICTÍCIA — RG', [
    ['NOME', rg.fullName], ['CPF', '000.000.000-00'], ['RG', '000.000.000'], ['NASCIMENTO', '20/05/1990'], ['ÓRGÃO', 'SSP-SP'],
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

  await createPdf('rg-clean.pdf', rgPng);
  await createPdf('cpf-only.pdf', cpfPng);
  await createTextPdf('pdf-three-pages.pdf');
  await sharp(cnhPng).png().toFile(`${outputDirectory}cnh-clean.png`);
  await sharp(cnhPng).rotate(3, { background: '#e8f0f7' }).png().toFile(`${outputDirectory}cnh-rotated.png`);
  await sharp(passportPng).jpeg({ quality: 78 }).toFile(`${outputDirectory}passport-clean.jpg`);
  await sharp(rgPng).resize({ width: 640 }).blur(0.5).jpeg({ quality: 48 }).toFile(`${outputDirectory}rg-low-resolution.jpg`);
  await sharp(unknownPng).png().toFile(`${outputDirectory}unknown.png`);

  const fixtures: Fixture[] = [
    { id: 'rg-clean-pdf', fileName: 'rg-clean.pdf', contentType: 'application/pdf', expected: rg, expectedApiStatus: 'COMPLETED', runInAwsSmoke: true },
    { id: 'cpf-only-pdf', fileName: 'cpf-only.pdf', contentType: 'application/pdf', expected: cpfOnly, expectedApiStatus: 'COMPLETED', runInAwsSmoke: false },
    { id: 'cnh-clean-png', fileName: 'cnh-clean.png', contentType: 'image/png', expected: cnh, expectedApiStatus: 'COMPLETED', runInAwsSmoke: true },
    { id: 'cnh-rotated-png', fileName: 'cnh-rotated.png', contentType: 'image/png', expected: cnh, expectedApiStatus: 'COMPLETED', runInAwsSmoke: false },
    { id: 'passport-clean-jpg', fileName: 'passport-clean.jpg', contentType: 'image/jpeg', expected: passport, expectedApiStatus: 'COMPLETED', runInAwsSmoke: false },
    { id: 'rg-low-resolution-jpg', fileName: 'rg-low-resolution.jpg', contentType: 'image/jpeg', expected: rg, expectedApiStatus: 'COMPLETED', runInAwsSmoke: false },
    { id: 'unknown-png', fileName: 'unknown.png', contentType: 'image/png', expected: { documentType: 'UNKNOWN', fullName: null, cpf: null, rg: null, cnh: null, passportNumber: null, birthDate: null, issuingAuthority: null, state: null }, expectedApiStatus: 'COMPLETED', runInAwsSmoke: false },
    { id: 'pdf-three-pages', fileName: 'pdf-three-pages.pdf', contentType: 'application/pdf', expected: null, expectedApiStatus: 'REJECTED', runInAwsSmoke: false },
  ];
  await writeFile(`${outputDirectory}fixture-manifest.json`, `${JSON.stringify({ generatedAt: new Date().toISOString(), watermark, fixtures }, null, 2)}\n`);
  console.log(`Generated ${fixtures.length} synthetic fixtures in ${outputDirectory}`);
}

await main();
