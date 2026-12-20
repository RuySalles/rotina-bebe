// Temas (fase 27): 10 conjuntos de cores, cada um com claro e escuro. Cada celular escolhe o seu (localStorage,
// nada vai para a planilha) ou usa o Automático, que troca um por dia, em sequência (todos os celulares no
// Automático ficam com o mesmo tema no mesmo dia). Quem nunca escolheu fica no Automático.
//
// Um tema só troca variáveis do :root do css/app.css (fundo, cartões, textos, cor principal, fonte e peso do título,
// arredondamento). As cores dos registros (tipo.cor) não mudam. O claro/escuro continua seguindo o celular.
// Para criar um tema: acrescente um item em TEMAS. Para tirar: apague o item (quem usava volta ao padrão).

const SERIFA = '"Iowan Old Style", "Palatino Linotype", Palatino, Georgia, "Times New Roman", serif';
const ARREDONDADA = 'ui-rounded, "SF Pro Rounded", "Nunito", "Segoe UI Variable Display", "Segoe UI", system-ui, sans-serif';
const SEM_SERIFA = 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", sans-serif';

// [fundo, superficie, superficie-2, texto, texto-2, texto-3, primaria] de cada modo.
const CORES = ['fundo', 'superficie', 'superficie-2', 'texto', 'texto-2', 'texto-3', 'primaria'];

/** padrao: o tema do css/app.css (não precisa de nada a mais). raio em px (vira rem). */
export const TEMAS = [
  { id: 'areia', nome: 'Areia', padrao: true, titulo: SERIFA, raio: 22,
    claro: ['#f6f2ec', '#ffffff', '#efe9e1', '#2a2521', '#6e655c', '#9a9087', '#2f6f6a'],
    escuro: ['#12100e', '#1c1916', '#27231f', '#f3ede6', '#b0a69c', '#7f766d', '#6fbfb7'] },
  { id: 'algodao', nome: 'Algodão', titulo: ARREDONDADA, raio: 28,
    claro: ['#faf3f3', '#ffffff', '#f3e6e7', '#33262a', '#75616a', '#a3909a', '#b5536f'],
    escuro: ['#171214', '#211a1d', '#2d2428', '#f6ecef', '#bfa9b1', '#8a767e', '#f09ab2'] },
  { id: 'ceu', nome: 'Céu de manhã', titulo: SEM_SERIFA, raio: 20,
    claro: ['#f1f6fb', '#ffffff', '#e3edf6', '#1f2a36', '#5d6b7a', '#8f9caa', '#2f6fb2'],
    escuro: ['#0e141b', '#16202a', '#1f2b37', '#e9f1f8', '#a3b3c3', '#6f7f8f', '#7db5ee'] },
  { id: 'salvia', nome: 'Sálvia', titulo: 'Georgia, "Times New Roman", serif', raio: 16,
    claro: ['#f3f5ef', '#fdfefb', '#e5eadf', '#232a22', '#5f6a5c', '#919b8d', '#5a7d55'],
    escuro: ['#111410', '#1a1e18', '#242a21', '#eef2ea', '#a9b4a3', '#77826f', '#a3c49a'] },
  { id: 'lavanda', nome: 'Lavanda', titulo: ARREDONDADA, raio: 24,
    claro: ['#f5f3fa', '#ffffff', '#ebe7f5', '#27233a', '#67617e', '#9a94ae', '#6a55b8'],
    escuro: ['#13111c', '#1c1928', '#262236', '#efecf8', '#ada6c6', '#777090', '#b3a3f2'] },
  { id: 'terracota', nome: 'Terracota', titulo: '"Palatino Linotype", Palatino, "Book Antiqua", Georgia, serif', raio: 14,
    claro: ['#f7efe7', '#fffaf5', '#efe1d4', '#2f221b', '#735f52', '#a38f80', '#b45a34'],
    escuro: ['#17110d', '#221914', '#2e231c', '#f5e9df', '#bda796', '#87735f', '#e8926a'] },
  { id: 'oceano', nome: 'Oceano', titulo: SEM_SERIFA, peso: 750, raio: 18,
    claro: ['#eef3f5', '#ffffff', '#dfe8ec', '#13262f', '#4f6670', '#8399a2', '#0f5e74'],
    escuro: ['#08141a', '#0f1f27', '#172a34', '#e6f2f5', '#98b2bc', '#637d87', '#ff8f70'] },
  { id: 'pessego', nome: 'Pêssego', titulo: ARREDONDADA, raio: 32,
    claro: ['#fff5ee', '#ffffff', '#fde7d8', '#3a2a22', '#7c6253', '#ad9585', '#e0794a'],
    escuro: ['#1a1310', '#241b16', '#30241d', '#fbeee5', '#c9ad9b', '#937a69', '#ffab80'] },
  { id: 'grafite', nome: 'Grafite', titulo: SEM_SERIFA, peso: 700, raio: 8,
    claro: ['#f4f4f2', '#ffffff', '#e8e8e5', '#161616', '#5a5a57', '#929290', '#1c1c1c'],
    escuro: ['#0b0b0b', '#161616', '#212121', '#f2f2f0', '#a8a8a5', '#6f6f6c', '#f2f2f0'] },
  { id: 'mostarda', nome: 'Mostarda', titulo: 'Rockwell, "Roboto Slab", "Museo Slab", Georgia, serif', raio: 12,
    claro: ['#f6f0dc', '#fffbee', '#ece3c4', '#2b2716', '#6b6446', '#9d9677', '#5f6b2a'],
    escuro: ['#15140c', '#1f1d12', '#2a2818', '#f3eed8', '#b8b18e', '#817b5d', '#e3b33a'] }
];

export const AUTOMATICO = 'auto';
export const PADRAO = TEMAS.find((t) => t.padrao).id;
const DIA = 24 * 60 * 60 * 1000;

export const temaPorId = (id) => TEMAS.find((t) => t.id === id) || TEMAS.find((t) => t.padrao);

/** Automático: um tema por dia do calendário (AAAA-MM-DD), em sequência; depois do último volta ao primeiro. */
export function temaDoDia(dia) {
  const [a, m, d] = String(dia).split('-').map(Number);
  const n = Math.floor(Date.UTC(a, m - 1, d) / DIA);
  return TEMAS[((n % TEMAS.length) + TEMAS.length) % TEMAS.length];
}

/** Tema em uso: a escolha do celular ('auto' = o do dia). */
export const temaEmUso = (escolha, dia) => (escolha === AUTOMATICO ? temaDoDia(dia) : temaPorId(escolha));

const vars = (lista) => lista.join(';');
const cores = (tema, modo) => CORES.map((k, i) => `--${k}:${tema[modo][i]}`);

/**
 * CSS do tema (vazio para o padrão, que já está no app.css). Só na tela: a impressão do relatório segue igual.
 * O texto sobre a cor principal é branco no claro e o fundo do tema no escuro.
 */
export function cssDoTema(tema) {
  if (!tema || tema.padrao) return '';
  const comum = [`--fonte-titulo:${tema.titulo}`, `--titulo-peso:${tema.peso || 600}`,
    `--raio:${tema.raio / 16}rem`, `--raio-p:${Math.max(6, Math.round(tema.raio * 0.6)) / 16}rem`];
  const claro = vars([...cores(tema, 'claro'), '--primaria-texto:#ffffff', ...comum]);
  const escuro = vars([...cores(tema, 'escuro'), `--primaria-texto:${tema.escuro[0]}`]);
  return `@media screen{:root{${claro}}}@media screen and (prefers-color-scheme:dark){:root{${escuro}}}`;
}

// ---------------------------------------------------------------------------
// No navegador: guardar a escolha e aplicar. O index.html aplica a última antes de desenhar (rb_tema_css),
// para não piscar o tema padrão ao abrir.
// ---------------------------------------------------------------------------

const CHAVE = 'rb_tema';
const CHAVE_CSS = 'rb_tema_css';

/** Escolha guardada no celular; sem escolha (ou um tema que deixou de existir) = Automático. */
export const escolhaValida = (v) => (v === AUTOMATICO || TEMAS.some((t) => t.id === v) ? v : AUTOMATICO);

/** Só lê: nunca grava nada ao abrir (a escolha só é gravada quando alguém toca num tema em Ajustes). */
export function lerEscolha() {
  try { return escolhaValida(localStorage.getItem(CHAVE)); } catch { return AUTOMATICO; }
}

let aplicado = null;

/** Aplica a escolha (do dia, se Automático). Só mexe na página se o tema mudou. Devolve o tema em uso. */
export function aplicarTema(escolha, dia) {
  const tema = temaEmUso(escolha, dia);
  if (aplicado === tema.id) return tema;
  aplicado = tema.id;
  const css = cssDoTema(tema);
  let el = document.getElementById('tema');
  if (!el) {
    el = document.createElement('style');
    el.id = 'tema';
    document.head.appendChild(el);
  }
  if (el.textContent !== css) el.textContent = css;
  for (const meta of document.querySelectorAll('meta[name="theme-color"]')) {
    meta.content = (meta.media || '').includes('dark') ? tema.escuro[0] : tema.claro[0];
  }
  try { localStorage.setItem(CHAVE_CSS, css); } catch { /* sem espaço: só pisca ao abrir */ }
  return tema;
}

export function escolherTema(escolha, dia) {
  try { localStorage.setItem(CHAVE, escolha); } catch { /* fica só até fechar */ }
  return aplicarTema(escolha, dia);
}

/** Bolinhas de prévia (claro: fundo, cartão, principal; escuro: fundo, principal). */
export const amostra = (tema) => [tema.claro[0], tema.claro[6], tema.escuro[0], tema.escuro[6]];
