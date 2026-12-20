// Comum às telas: estado da tela (dados, contexto, aba aberta), tipos, utilidades de texto e os blocos de Ajustes.
// As variáveis daqui são lidas pelas telas (ligação viva do import); só este módulo as troca, pelas funções "definir…".

import * as store from '../store.js';
import { montarTipos } from '../tipos/index.js';
import { resolverEventos, resolverPlanos, criarContexto, fmtHora, fmtData, chaveDia, rotuloDia } from '../regras.js';

export const app = document.getElementById('app');
export const folha = document.getElementById('folha');
export const toastEl = document.getElementById('toast');

export let estado = store.obterEstado();
export let ctx = null;
export let vista = 'inicio';
export let urlDoConfig = '';
// Tipos fixos + remédios cadastrados em Ajustes; recalculados a cada contexto().
export let TIPOS = {};
export let LISTA_TIPOS = []; // com botão na tela inicial
export let TODOS_TIPOS = []; // inclui remédios encerrados (histórico e resumo)

export const ICONES = {
  inicio: '<svg viewBox="0 0 24 24"><path d="M4 10.5 12 4l8 6.5V19a1.5 1.5 0 0 1-1.5 1.5H15v-6H9v6H5.5A1.5 1.5 0 0 1 4 19z"/></svg>',
  historico: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>',
  marcos: '<svg viewBox="0 0 24 24"><path d="M12 3.5l2.5 5.2 5.6.8-4 3.9.9 5.6-5-2.7-5 2.7.9-5.6-4-3.9 5.6-.8z"/></svg>',
  resumo: '<svg viewBox="0 0 24 24"><path d="M4.5 19.5h15"/><path d="M7 16v-4M12 16V7.5M17 16v-6.5"/></svg>',
  ajustes: '<svg viewBox="0 0 24 24"><path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/></svg>',
  lapis: '<svg viewBox="0 0 24 24"><path d="M15.5 5.5l3 3L8 19l-4 1 1-4z"/></svg>',
  fechar: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>',
  lua: '<svg viewBox="0 0 24 24"><path d="M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z"/><path d="M16.5 3.5v3M15 5h3"/></svg>',
  alerta: '<svg viewBox="0 0 24 24"><path d="M12 4 2.8 19.5h18.4z"/><path d="M12 10v4.5M12 17.2v.1"/></svg>',
  compartilhar: '<svg viewBox="0 0 24 24"><path d="M12 15V3.5M7.5 8 12 3.5 16.5 8"/><path d="M5 12.5V19a1.5 1.5 0 0 0 1.5 1.5h11A1.5 1.5 0 0 0 19 19v-6.5"/></svg>',
  sync: '<svg viewBox="0 0 24 24"><path d="M19.5 12a7.5 7.5 0 0 1-13.1 5M4.5 12a7.5 7.5 0 0 1 13.1-5"/><path d="M17.8 3.5v3.7h-3.7M6.2 20.5v-3.7h3.7"/></svg>',
  subir: '<svg viewBox="0 0 24 24"><path d="M6.5 14.5 12 9l5.5 5.5"/></svg>',
  familia: '<svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="3"/><circle cx="17" cy="9.5" r="2.3"/><path d="M3.5 19.5c.6-3.3 2.8-5.2 5.5-5.2s4.9 1.9 5.5 5.2M14.5 15.2c.8-.6 1.6-.9 2.5-.9 2 0 3.4 1.6 3.8 4.2"/></svg>',
  relatorio: '<svg viewBox="0 0 24 24"><path d="M7 3.5h7.5L19 8v11a1.5 1.5 0 0 1-1.5 1.5h-10A1.5 1.5 0 0 1 6 19V5a1.5 1.5 0 0 1 1-1.5z"/><path d="M14 3.5V8h4.5M9 13.5l2 2 4-4.5"/></svg>',
  descer: '<svg viewBox="0 0 24 24"><path d="M6.5 9.5 12 15l5.5-5.5"/></svg>'
};

// ---------------------------------------------------------------------------
// Utilidades
// ---------------------------------------------------------------------------

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const maiuscula = (s) => s.charAt(0).toUpperCase() + s.slice(1);

// Fase 22: tipos, eventos e planos resolvidos só são recalculados quando os dados mudam (estado.revisao).
export let calculado = { revisao: null };
export function contexto() {
  if (calculado.revisao !== estado.revisao || estado.revisao === undefined) {
    const tipos = montarTipos(estado.config);
    calculado = {
      revisao: estado.revisao,
      tipos,
      eventos: resolverEventos(estado.eventos, tipos.mapa),
      planos: resolverPlanos(estado.planos)
    };
  }
  ({ mapa: TIPOS, visiveis: LISTA_TIPOS, todos: TODOS_TIPOS } = calculado.tipos);
  return criarContexto({
    eventos: calculado.eventos,
    planos: calculado.planos,
    config: estado.config,
    agora: Date.now(),
    tipos: TIPOS
  });
}

/** "14:30", "Amanhã 09:00" ou "27/10 09:00". */
export function quandoCurto(t, agora = Date.now()) {
  const dia = chaveDia(t);
  if (dia === chaveDia(agora)) return fmtHora(t);
  const rot = rotuloDia(dia, agora);
  return `${rot === 'Ontem' || rot === 'Amanhã' ? rot : fmtData(t)} ${fmtHora(t)}`;
}

export let toastTimer = null;
export let toastAcao = null;
/** acao: { rotulo, fn } mostra um botão no aviso (ex. Desfazer). */
export function toast(texto, duracao = 2800, acao = null) {
  const span = document.createElement('span');
  span.textContent = texto;
  toastEl.replaceChildren(span);
  toastAcao = acao;
  if (acao) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'toast-acao';
    b.textContent = acao.rotulo;
    toastEl.append(b);
  }
  toastEl.classList.toggle('toast--acao', !!acao);
  toastEl.classList.add('toast--visivel');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toastEl.classList.remove('toast--visivel'); toastAcao = null; }, duracao);
}

toastEl.addEventListener('click', (e) => {
  if (!e.target.closest('.toast-acao') || !toastAcao) return;
  const { fn } = toastAcao;
  toastAcao = null;
  toastEl.classList.remove('toast--visivel');
  fn();
});

export const DESFAZER_MS = 8000;
// Antes de abrir o Sono (que depende do outro celular), sincroniza se a última vez foi há mais que isso.
export const CONFERIR_ANTES_MS = 15 * 1000;
export const ESPERA_CONFERIR_MS = 4000;

/** Aviso com "Desfazer" por alguns segundos. desfazer() grava uma linha nova (a aba eventos só recebe linhas). */
export function oferecerDesfazer(texto, desfazer, duracao = DESFAZER_MS) {
  toast(texto, Math.max(duracao, DESFAZER_MS), {
    rotulo: 'Desfazer',
    fn: () => {
      try { desfazer(); toast('Desfeito'); } catch { toast('Não foi possível desfazer. Corrija pelo Histórico.', 4000); }
    }
  });
}

/** Dados para voltar à versão anterior: campos que a edição criou ficam vazios (editarEvento mescla). */
export const dadosParaVoltar = (antes, depois) => ({
  ...Object.fromEntries(Object.keys(depois || {}).map((k) => [k, ''])),
  ...(antes || {})
});

// ---------------------------------------------------------------------------
// Início do app: link secreto, endereço do backend e apelido
// ---------------------------------------------------------------------------

export const VERSAO = document.querySelector('meta[name="versao"]')?.content || 'dev';
export const instalado = () => window.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone === true;

export let ultimoHtml = '';
export function textoSyncDetalhado() {
  const s = estado.sync;
  const partes = [];
  if (s.ultima) partes.push(`Última sincronização: ${quandoCurto(s.ultima)}`);
  if (s.pendentes) partes.push(`${s.pendentes} registro(s) esperando internet`);
  if ((s.estado === 'erro' || s.estado === 'pendente') && s.codigo && s.mensagem !== 'Sem internet') partes.push(`${s.mensagem || 'Erro'} (código: ${s.codigo})`);
  else if (s.estado === 'erro' && s.mensagem) partes.push(s.mensagem);
  // Leitura econômica (fase 24) recusada pela planilha: sincroniza do jeito de antes; o código ajuda a achar a causa.
  if (s.atalho) partes.push(`Modo econômico desligado até abrir o app de novo (código: ${s.atalho})`);
  if (s.recuperadas?.n) partes.push(`${s.recuperadas.n} ${s.recuperadas.n === 1 ? 'falha passageira resolvida' : 'falhas passageiras resolvidas'} na 2ª tentativa (última: ${s.recuperadas.ultima})`);
  return partes.join(' · ') || 'Ainda não sincronizado';
}

/** Versão do Web App (Code.gs) publicada, para conferir se uma republicação pegou. */
export function textoVersaoBackend() {
  const v = estado.sync.backend;
  if (v === null || v === undefined) return 'Web App: versão ainda não conferida';
  const nome = v > 0 ? `versão ${v}` : 'versão anterior à 4';
  return v < store.VERSAO_BACKEND_ESPERADA
    ? `Web App: ${nome} · republique para a versão ${store.VERSAO_BACKEND_ESPERADA} (veja o SETUP.md)`
    : `Web App: ${nome}`;
}

/** Lembretes dos planos no Google Agenda (fase 10): quantos há e o próximo, ou o problema. */
export function textoAgenda() {
  const a = estado.sync.agenda;
  if (!a) return (estado.sync.backend ?? 0) >= 5 ? 'Google Agenda: ainda sem lembretes (salve um plano de horários, anote a próxima dose de uma vacina ou marque uma consulta)' : '';
  if (a.ok === false) return 'Google Agenda: não foi possível atualizar os lembretes (veja o SETUP.md)';
  if (!a.lembretes) return 'Google Agenda: nenhum lembrete pela frente';
  const t = Date.parse(a.proximo);
  // Lembrete de vacina é de dia inteiro (começa à meia-noite): mostra só o dia.
  const prox = Number.isFinite(t) ? ` · próximo ${fmtHora(t) === '00:00' ? fmtData(t) : quandoCurto(t)}` : '';
  return `Google Agenda: ${a.lembretes} ${a.lembretes === 1 ? 'lembrete' : 'lembretes'}${prox}`;
}

/** Nome do tipo no meio da frase: tipos fixos em minúscula, remédios cadastrados como foram escritos. */
export const nomeNaFrase = (tipo) => (tipo.remedio ? tipo.rotulo : tipo.rotulo.toLowerCase());

export const estiloCor = (tipo) => `style="--cor:${esc(tipo.cor)}"`;

// ---------------------------------------------------------------------------
// Início
// ---------------------------------------------------------------------------

// Blocos de Ajustes que estão abertos (o redesenho da tela mantém aberto o que estava aberto).
export const blocosAbertos = new Set();

/** Bloco que abre ao tocar (<details>). chave identifica o bloco; resumo é o HTML da linha de cima. */
export function bloco(chave, resumo, conteudo, classe = '', estilo = '') {
  return `
    <details class="bloco ${classe}" data-bloco="${esc(chave)}" ${blocosAbertos.has(chave) ? 'open' : ''} ${estilo}>
      <summary class="bloco-topo">${resumo}<span class="bloco-seta" aria-hidden="true"></span></summary>
      <div class="bloco-corpo">${conteudo}</div>
    </details>`;
}

/** Linha de cima de um bloco: título e, embaixo, um resumo do que tem dentro. */
export const cabecaBloco = (titulo, detalhe, icone = '') => `
  ${icone ? `<span class="icone icone--pequeno">${icone}</span>` : ''}
  <span class="bloco-textos">
    <span class="bloco-titulo">${esc(titulo)}</span>
    ${detalhe ? `<span class="bloco-detalhe">${esc(detalhe)}</span>` : ''}
  </span>`;

export const decimal = (v) => esc(String(v ?? '').replace('.', ','));


// ---------------------------------------------------------------------------
// Quem troca o estado da tela (as outras telas só leem)
// ---------------------------------------------------------------------------

export const definirEstado = (novo) => { estado = novo; };
export const definirVista = (v) => { vista = v; };
export const definirUrlDoConfig = (url) => { urlDoConfig = url; };
export const definirUltimoHtml = (html) => { ultimoHtml = html; };
/** Recalcula o contexto (agora, eventos e tipos) e o devolve. */
export const atualizarContexto = () => { ctx = contexto(); return ctx; };

// O desenho da tela fica no app.js; as telas chamam render() daqui (sem importar o app.js).
let desenhar = () => {};
export const aoRedesenhar = (f) => { desenhar = f; };
export const render = () => desenhar();
