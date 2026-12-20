// Tela Histórico: dias com os registros, filtro por tipo e carregamento aos poucos na rolagem.

import { fmtHora, chaveDia, rotuloDia } from '../regras.js';
import { app, ctx, TIPOS, LISTA_TIPOS, TODOS_TIPOS, ICONES, esc, maiuscula, estiloCor, bloco, definirUltimoHtml } from './comum.js';
import { ordenarTipos, totaisDoDia } from './inicio.js';
import { cartaoMarcadas, cartaoEvolucao } from './resumo.js';

export let filtroHistorico = '';
export function vistaHistorico() {
  // Agendáveis (consulta) só entram no Histórico depois da hora; as marcadas ficam no cartão "Marcadas" do filtro.
  const eventos = ctx.eventos
    .filter((e) => TIPOS[e.tipo] && !TIPOS[e.tipo].interno && (!filtroHistorico || e.tipo === filtroHistorico))
    .filter((e) => !(TIPOS[e.tipo].agendavel && e.t > ctx.agora))
    .sort((a, b) => b.t - a.t);
  const comChip = ordenarTipos(TODOS_TIPOS.filter((t) => (LISTA_TIPOS.includes(t) && (!t.naInicio || t.naInicio(ctx))) || ctx.doTipo(t.id).length));
  const chips = [['', 'Todos'], ...comChip.map((t) => [t.id, t.rotulo])]
    .map(([id, rotulo]) => `<button class="chip ${filtroHistorico === id ? 'chip--ativo' : ''}" data-acao="filtro" data-tipo="${id}">${esc(rotulo)}</button>`)
    .join('');
  if (!eventos.length) {
    return `<div class="chips">${chips}</div>${cartaoMarcadas(TIPOS[filtroHistorico])}<p class="vazio vazio--grande">Nenhum registro ainda.</p>`;
  }
  const dias = new Map();
  for (const e of eventos) {
    const d = chaveDia(e.t);
    if (!dias.has(d)) dias.set(d, []);
    dias.get(d).push(e);
  }
  const filtrado = TIPOS[filtroHistorico];
  const conta = (dia, lista) => {
    const r = filtrado?.resumoDia ? filtrado.resumoDia(ctx, dia) : null;
    return r ? [r.valor, r.detalhe].filter(Boolean).join(' · ') : `${lista.length} ${lista.length === 1 ? 'registro' : 'registros'}`;
  };
  const blocoDia = ([dia, lista]) => `
    <section class="secao">
      <h2 class="secao-titulo">${esc(maiuscula(rotuloDia(dia, ctx.agora)))} <span class="secao-conta">${esc(conta(dia, lista))}</span></h2>
      ${filtrado ? '' : totaisDoDia(dia)}
      <ul class="cartao lista">
        ${lista.map((e) => {
          const tipo = TIPOS[e.tipo];
          const r = tipo.resumo ? tipo.resumo(e.dados, ctx, e) : { texto: '' };
          return `
            <li>
              <button class="registro" data-acao="editar" data-id="${esc(e.id)}" ${estiloCor(tipo)} aria-label="Editar ${esc(tipo.rotulo)} das ${fmtHora(e.t)}">
                <time>${fmtHora(e.t)}</time>
                <span class="icone icone--pequeno">${tipo.icone}</span>
                <span class="registro-textos">
                  <span class="registro-tipo">${esc(tipo.rotulo)}</span>
                  <span class="registro-resumo ${r.destaque ? 'registro-resumo--alto' : ''}">${esc(r.texto)}</span>
                </span>
                <span class="registro-quem">${esc(e.quem || '')}</span>
                <span class="registro-editar">${ICONES.lapis}</span>
              </button>
            </li>`;
        }).join('')}
      </ul>
    </section>`;
  // Fase 22: desenha os primeiros dias e acrescenta os outros conforme a lista é rolada (o conteúdo é o mesmo).
  if (filtroHistorico !== filtroDesenhado) { diasHistorico = DIAS_HISTORICO; filtroDesenhado = filtroHistorico; }
  const todos = [...dias.entries()];
  const semObservador = typeof IntersectionObserver === 'undefined';
  const agora = semObservador ? todos : todos.slice(0, diasHistorico);
  historicoRestante = { dias: todos.slice(agora.length), bloco: blocoDia };
  const mais = historicoRestante.dias.length ? '<div class="dias-mais" data-mais-dias aria-hidden="true"></div>' : '';
  return `<div class="chips">${chips}</div>${filtroHistorico ? cartaoMarcadas(filtrado) + cartaoEvolucao(filtrado) : ''}<div class="dias">${agora.map(blocoDia).join('')}</div>${mais}`;
}

export const DIAS_HISTORICO = 7;   // dias desenhados de início
export const DIAS_A_MAIS = 14;     // dias acrescentados quando a rolagem chega perto do fim
export let diasHistorico = DIAS_HISTORICO;
export let filtroDesenhado = null; // filtro do Histórico na última vez (null = saiu do Histórico)
export let historicoRestante = { dias: [], bloco: null };
export let observadorDias = null;

/** Depois de trocar a tela: liga o "acrescentar mais dias" do Histórico. */
export function depoisDeDesenhar() {
  observadorDias?.disconnect();
  observadorDias = null;
  const marca = app.querySelector('[data-mais-dias]');
  if (!marca) return;
  observadorDias = new IntersectionObserver((entradas) => {
    if (!entradas.some((e) => e.isIntersecting)) return;
    const proximos = historicoRestante.dias.splice(0, DIAS_A_MAIS);
    diasHistorico += proximos.length;
    app.querySelector('.dias')?.insertAdjacentHTML('beforeend', proximos.map(historicoRestante.bloco).join(''));
    definirUltimoHtml(''); // a tela já não é a do último desenho
    observadorDias.unobserve(marca);
    if (historicoRestante.dias.length) observadorDias.observe(marca); // ainda perto do fim: chama de novo
    else { marca.remove(); observadorDias.disconnect(); observadorDias = null; }
  }, { rootMargin: '0px 0px 1500px 0px' });
  observadorDias.observe(marca);
}

// ---------------------------------------------------------------------------
// Resumo (fase 19): como está indo. Ritmo, Relatório para a consulta, Família e Medidas, cada um abre a sua tela.
// ---------------------------------------------------------------------------


export const definirFiltroHistorico = (tipo) => { filtroHistorico = tipo; };
export const definirFiltroDesenhado = (f) => { filtroDesenhado = f; };
