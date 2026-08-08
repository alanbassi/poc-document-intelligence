import { ChangeEvent, DragEvent, useEffect, useRef, useState } from 'react';
import { extractDocument, isDemonstrationMode } from './document-api';
import type { ExtractedDocument } from './types';

type ScreenState = 'empty' | 'ready' | 'processing' | 'completed';
type Theme = 'light' | 'dark';

const acceptedTypes = new Set(['application/pdf', 'image/png', 'image/jpeg']);
const acceptedExtensions = ['.pdf', '.png', '.jpg', '.jpeg'];
const themeStorageKey = 'poc-document-intelligence:theme';
const authorizationStorageKey = 'poc-document-intelligence:authorization-acknowledged';
const accessKeyStorageKey = 'poc-document-intelligence:access-key';
const genericProcessingErrorMessage = 'Não foi possível processar o documento. Tente novamente.';

function isAccepted(file: File) {
  return acceptedTypes.has(file.type) || acceptedExtensions.some((extension) => file.name.toLowerCase().endsWith(extension));
}

function isPdf(file: File) {
  return file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
}

function readTheme(): Theme {
  return window.localStorage.getItem(themeStorageKey) === 'dark' ? 'dark' : 'light';
}

function readAuthorizationAcknowledgement() {
  return window.localStorage.getItem(authorizationStorageKey) === 'true';
}

function readAccessKey() {
  return window.localStorage.getItem(accessKeyStorageKey) ?? '';
}

function compactJson(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(compactJson);
  if (!value || typeof value !== 'object') return value;

  return Object.fromEntries(
    Object.entries(value)
      .filter(([, entry]) => entry !== null)
      .map(([key, entry]) => [key, compactJson(entry)])
      .filter(([, entry]) => !(entry && typeof entry === 'object' && !Array.isArray(entry) && Object.keys(entry).length === 0)),
  );
}

function UploadIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 16V4m0 0L7.5 8.5M12 4l4.5 4.5M5 14.5v3.25A2.25 2.25 0 0 0 7.25 20h9.5A2.25 2.25 0 0 0 19 17.75V14.5" />
    </svg>
  );
}

function DocumentIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M14.5 3.75H6.75A1.75 1.75 0 0 0 5 5.5v13A1.75 1.75 0 0 0 6.75 20.25h10.5A1.75 1.75 0 0 0 19 18.5V8.25l-4.5-4.5Z" />
      <path d="M14.5 3.75v4.5H19M8.5 12h7M8.5 15.5h5" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="m7.5 12.5 3 3 6-7" />
    </svg>
  );
}

export default function App() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [screen, setScreen] = useState<ScreenState>('empty');
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [result, setResult] = useState<ExtractedDocument | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [theme, setTheme] = useState<Theme>(readTheme);
  const [authorizationAcknowledged, setAuthorizationAcknowledged] = useState(readAuthorizationAcknowledgement);
  const [accessKey, setAccessKey] = useState(readAccessKey);
  const [showAccessKey, setShowAccessKey] = useState(false);

  useEffect(() => {
    window.localStorage.setItem(themeStorageKey, theme);
  }, [theme]);

  useEffect(() => {
    window.localStorage.setItem(authorizationStorageKey, String(authorizationAcknowledged));
  }, [authorizationAcknowledged]);

  useEffect(() => {
    if (!file) {
      setPreviewUrl(null);
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    setPreviewUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [file]);

  function chooseFile(nextFile: File | undefined) {
    if (!nextFile) return;

    if (!authorizationAcknowledged) {
      setError('Confirme o uso autorizado para testes antes de anexar o arquivo.');
      return;
    }

    if (!isAccepted(nextFile)) {
      setError('Envie um arquivo PDF, PNG, JPG ou JPEG.');
      return;
    }

    setFile(nextFile);
    setScreen('ready');
    setResult(null);
    setError(null);
    setCopied(false);
  }

  function handleInputChange(event: ChangeEvent<HTMLInputElement>) {
    chooseFile(event.target.files?.[0]);
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setIsDragging(false);
    chooseFile(event.dataTransfer.files?.[0]);
  }

  async function handleExtract() {
    if (!file) return;

    setScreen('processing');
    setError(null);

    try {
      const extracted = await extractDocument(file, accessKey);
      setResult(extracted);
      if (accessKey.trim()) {
        window.localStorage.setItem(accessKeyStorageKey, accessKey);
      }
      setScreen('completed');
    } catch {
      setError(genericProcessingErrorMessage);
      setScreen('ready');
    }
  }

  async function copyJson() {
    if (!displayedJson) return;
    await navigator.clipboard.writeText(displayedJson);
    setCopied(true);
  }

  function reset() {
    setScreen('empty');
    setFile(null);
    setResult(null);
    setError(null);
    setCopied(false);
    if (inputRef.current) inputRef.current.value = '';
  }

  const showUpload = screen === 'empty' || screen === 'ready';
  const displayedJson = result ? JSON.stringify(compactJson(result), null, 2) : null;

  return (
    <main className="page-shell" data-theme={theme}>
      <div className="background-glow glow-one" />
      <div className="background-glow glow-two" />

      <header className="app-header">
        <div className="brand">
          <div className="brand-mark" aria-hidden="true"><DocumentIcon /></div>
          <div>
            <p className="eyebrow">POC</p>
            <h1>Document Reader</h1>
          </div>
        </div>
        <div className="header-actions">
          <button
            type="button"
            className="theme-toggle"
            onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}
            aria-label={theme === 'light' ? 'Ativar tema escuro' : 'Ativar tema claro'}
          >
            <span aria-hidden="true">{theme === 'light' ? '◐' : '☼'}</span>
            {theme === 'light' ? 'Tema escuro' : 'Tema claro'}
          </button>
          <span className="environment-badge"><span /> {isDemonstrationMode ? 'Demonstração' : 'API conectada'}</span>
        </div>
      </header>

      <section className="workspace" aria-live="polite">
        <div className="workspace-heading">
          <p className="eyebrow">Extração de documentos</p>
        </div>

        <div className="flow-hint" aria-label="Etapas da demonstração">
          <span className={screen === 'empty' || screen === 'ready' ? 'active' : ''}><b>1</b> Anexar</span>
          <i />
          <span className={screen === 'processing' ? 'active' : ''}><b>2</b> Extrair</span>
          <i />
          <span className={screen === 'completed' ? 'active' : ''}><b>3</b> JSON</span>
        </div>

        <div className="surface-card">
          {showUpload && (
            <>
              <div className="access-key-card">
                <div>
                  <p className="eyebrow">Acesso à API</p>
                  <strong>Chave de acesso</strong>
                  <small>Usada somente para chamar a API da PoC. Depois de uma extração bem-sucedida, fica salva neste navegador.</small>
                </div>
                <div className="key-input-wrap">
                  <input
                    type={showAccessKey ? 'text' : 'password'}
                    value={accessKey}
                    onChange={(event) => setAccessKey(event.target.value)}
                    placeholder="Insira a API key"
                    autoComplete="off"
                    aria-label="Chave de acesso da API"
                  />
                  <button type="button" onClick={() => setShowAccessKey(!showAccessKey)}>
                    {showAccessKey ? 'Ocultar' : 'Mostrar'}
                  </button>
                </div>
              </div>

              <label className={`authorization-card ${authorizationAcknowledged ? 'acknowledged' : ''}`}>
                <input
                  type="checkbox"
                  checked={authorizationAcknowledged}
                  onChange={(event) => {
                    setAuthorizationAcknowledged(event.target.checked);
                    setError(null);
                  }}
                />
                <span className="authorization-check" aria-hidden="true"><CheckIcon /></span>
                <span>
                  <strong>Uso autorizado para testes</strong>
                  <small>Confirmo que este arquivo pertence ao conjunto de testes sintético ou formalmente autorizado para esta PoC.</small>
                  <em>Esta declaração não substitui a aprovação de jurídico, privacidade e segurança.</em>
                </span>
              </label>

              <div
                className={`upload-area ${file ? 'has-file' : ''} ${isDragging ? 'is-dragging' : ''}`}
                onDragOver={(event) => {
                  event.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
              >
                <div className="upload-icon" aria-hidden="true"><UploadIcon /></div>
                {file ? (
                  <div className="selected-file">
                    <div className={`document-preview ${isPdf(file) ? 'pdf-preview' : ''}`}>
                      {previewUrl && (isPdf(file) ? (
                        <object
                          data={`${previewUrl}#page=1&view=FitH`}
                          type="application/pdf"
                          aria-label="Prévia local da primeira página do PDF"
                        >
                          <DocumentIcon />
                        </object>
                      ) : (
                        <img src={previewUrl} alt={`Prévia local de ${file.name}`} />
                      ))}
                      {isPdf(file) && <span>PDF</span>}
                    </div>
                    <div>
                      <strong>{file.name}</strong>
                      <span>{(file.size / 1024 / 1024).toFixed(1)} MB · pronto para extrair</span>
                    </div>
                  </div>
                ) : (
                  <>
                    <strong>Anexe um documento</strong>
                    <span>Arraste o arquivo aqui ou selecione no computador.</span>
                  </>
                )}
                <button type="button" className="secondary-button" disabled={!authorizationAcknowledged} onClick={() => inputRef.current?.click()}>
                  {file ? 'Trocar arquivo' : 'Selecionar arquivo'}
                </button>
                <input ref={inputRef} type="file" accept="application/pdf,image/png,image/jpeg" onChange={handleInputChange} hidden />
              </div>

              {!file && <div className="format-hint"><span>PDF até 2 páginas</span><span>PNG, JPG ou JPEG</span></div>}
              {screen === 'ready' && <button type="button" className="primary-button" onClick={handleExtract}>Extrair JSON <span>→</span></button>}
            </>
          )}

          {screen === 'processing' && (
            <div className="processing-card">
              <div className="processing-orbit"><span className="spinner" aria-hidden="true" /><DocumentIcon /></div>
              <div>
                <p className="eyebrow">Processando</p>
                <strong>Extraindo informações do documento...</strong>
                <p>Isso pode levar alguns segundos.</p>
              </div>
            </div>
          )}

          {screen === 'completed' && displayedJson && (
            <section className="result-card">
              <div className="result-header">
                <div className="result-title">
                  <div className="success-icon"><CheckIcon /></div>
                  <div>
                    <p className="eyebrow">Extração concluída</p>
                    <h2>JSON extraído</h2>
                  </div>
                </div>
                <button type="button" className="secondary-button" onClick={copyJson}>{copied ? 'JSON copiado' : 'Copiar JSON'}</button>
              </div>
              <pre>{displayedJson}</pre>
              <div className="result-footer">
                <span><DocumentIcon /> {file?.name}</span>
                <button type="button" className="text-button" onClick={reset}>VOLTAR</button>
              </div>
            </section>
          )}
        </div>

        {error && <p className="error-message" role="alert">{error}</p>}
        <p className="demo-caption">{isDemonstrationMode ? 'Modo de demonstração · nenhum arquivo é enviado para a AWS.' : 'A API processa o arquivo e devolve somente o JSON extraído.'}</p>
      </section>
    </main>
  );
}
