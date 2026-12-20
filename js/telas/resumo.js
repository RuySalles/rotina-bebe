// Aba Resumo e as telas que abrem dela: Ritmo, insights, Relatório, Família, Marcos e Comidas.

import { ritmoDoSono } from '../tipos/sono.js';
import { ritmoDoLeite } from '../tipos/alimentacao.js';
import { montarRelatorio, htmlRelatorio, textoPeriodo, resolverPeriodo, PERIODO_PADRAO } from '../relatorio.js';
import { montarPlacar, htmlPlacar, tituloPlacar, GRUPOS, PERIODO_FAMILIA, PERIODOS_FAMILIA } from '../familia.js';
import { metaSemana, conquistasPorPessoa, medalhasNovas, CONQUISTAS, linhaDoTempo, retrospectiva, mesAnterior, quandoMarco } from '../conquistas.js';
import { graficoEvolucao } from '../grafico.js';
import { insights } from '../insights.js';
import { comidas, textoCartao as textoCartaoComidas, explorador, textoExplorador } from '../comidas.js';
import { fmtData, chaveDia, fmtNumero, fmtDuracao, textoHoraDecimal, RITMO_DIAS, minutos5, idadeTexto } from '../regras.js';
import { app, estado, ctx, vista, TIPOS, TODOS_TIPOS, ICONES, esc, quandoCurto, toast, estiloCor, bloco, cabecaBloco } from './comum.js';
import { ordenarTipos } from './inicio.js';

// As imagens para compartilhar (canvas) só são carregadas no primeiro toque em "Enviar…" (fase 22).
export const imagemRelatorio = () => import('../imagem-relatorio.js');
export const imagemDaFamilia = () => import('../imagem-familia.js');
export let imprimindo = false;
export let detalhesAbertos = false; // "Detalhes" do relatório continuam abertos quando a tela se redesenha
export let diasRelatorio = PERIODO_PADRAO; // período do Relatório: 'consulta' (desde a última consulta) ou dias até hoje
export let diasFamilia = PERIODO_FAMILIA; // período do placar da família

export function vistaResumo() {
  const medidas = TIPOS.medidas;
  const stMedidas = medidas?.regras?.status ? medidas.regras.status(ctx).linhas : [];
  const temMedida = ctx.doTipo('medidas').length > 0;
  return `
    <div class="resumo-aba">
      ${cartaoRitmo() || '<p class="ajuda">O "Ritmo dele" aparece depois de alguns dias de registros de sono e de leite.</p>'}
      ${cartaoInsights()}
      ${botaoRelatorio()}
      ${botaoFamilia()}
      <button class="cartao rel-abrir" data-acao="vista" data-vista="marcos" style="--cor:#D4A72C">
        <span class="icone icone--pequeno">${ICONES.marcos}</span>
        <span class="bloco-textos">
          <span class="bloco-titulo">Marcos</span>
          <span class="bloco-detalhe">${esc(textoCartaoMarcos())}</span>
        </span>
        <span class="bloco-seta" aria-hidden="true"></span>
      </button>
      ${TIPOS.alimentacao ? `
        <button class="cartao rel-abrir" data-acao="vista" data-vista="comidas" ${estiloCor(TIPOS.alimentacao)}>
          <span class="icone icone--pequeno">${TIPOS.alimentacao.icone}</span>
          <span class="bloco-textos">
            <span class="bloco-titulo">Comidas</span>
            <span class="bloco-detalhe">${esc(textoCartaoComidas(ctx))}</span>
          </span>
          <span class="bloco-seta" aria-hidden="true"></span>
        </button>` : ''}
      ${medidas ? `
        <button class="cartao rel-abrir" data-acao="ver-historico" data-tipo="medidas" ${estiloCor(medidas)}>
          <span class="icone icone--pequeno">${medidas.icone}</span>
          <span class="bloco-textos">
            <span class="bloco-titulo">Crescimento</span>
            <span class="bloco-detalhe">${esc(temMedida ? stMedidas.join(' · ') : 'Peso, altura e cabeça: registre em Medidas, na tela inicial')}</span>
          </span>
          <span class="bloco-seta" aria-hidden="true"></span>
        </button>` : ''}
    </div>`;
}

/** Comidas (fase 26): o que ele já provou, as novidades da semana e a medalha Explorador. */
export function vistaComidas() {
  const { lista } = comidas(ctx);
  const semana = lista.filter((c) => !c.doInicio && c.primeira > ctx.agora - 7 * 24 * 60 * 60 * 1000);
  const medalhas = explorador(ctx);
  const item = (c) => `
    <li>
      <span class="comida-nome">${esc(c.nome)}</span>
      <span class="comida-quando">${c.doInicio ? 'desde o começo dos registros' : `1ª vez ${esc(fmtData(c.primeira))}`} · ${c.vezes} ${c.vezes === 1 ? 'vez' : 'vezes'}</span>
    </li>`;
  return `
    <div class="relatorio comidas" ${estiloCor(TIPOS.alimentacao)}>
      <div class="rel-barra">
        <button class="botao botao--leve rel-voltar" data-acao="vista" data-vista="resumo">‹ Resumo</button>
      </div>
      <header class="rel-cabeca">
        <p class="rel-sobre">Comidas</p>
        <h2 class="rel-titulo">${lista.length} ${lista.length === 1 ? 'alimento' : 'alimentos diferentes'}</h2>
        <p class="rel-idade">🧭 Explorador${medalhas.length ? ` de ${medalhas.at(-1).n}` : ''} · ${esc(textoExplorador(lista.length))}</p>
      </header>
      ${lista.length ? `
        ${semana.length ? `<section class="cartao comidas-bloco"><h3>Novidades dos últimos 7 dias</h3><ul class="comidas-lista">${semana.map(item).join('')}</ul></section>` : ''}
        <section class="cartao comidas-bloco"><h3>Tudo o que já provou</h3><ul class="comidas-lista">${lista.map(item).join('')}</ul></section>
        <p class="ajuda">Os alimentos vêm do que foi escrito em "O que comeu" (fruta e refeição). Se algum não aparecer, edite o registro e escreva em "Outros alimentos".</p>`
        : '<p class="vazio vazio--grande">Ao registrar fruta ou refeição, escreva em "O que comeu" (ex. 2 cubos de feijão e abóbora).</p>'}
    </div>`;
}

/** Fase 28: o que os registros mostram (calculado na hora; cada item só aparece com dados suficientes). */
export function cartaoInsights() {
  const lista = insights(ctx);
  if (!lista.length) return '';
  const item = (i) => `
    <li class="insight ${i.alerta ? 'insight--alerta' : ''}">
      <span class="insight-emoji" aria-hidden="true">${i.emoji}</span>
      <div>
        <p class="insight-titulo">${esc(i.titulo)}</p>
        ${i.texto ? `<p>${esc(i.texto)}</p>` : ''}
        ${i.linhas ? `<dl class="ritmo-lista">${i.linhas.map((l) => `<div><dt>${esc(l.rotulo)}</dt><dd>${esc(l.valor)}${l.muda ? ` <span class="ritmo-antes">(antes ${esc(l.antes)})</span>` : ''}</dd></div>`).join('')}</dl>` : ''}
        ${i.base ? `<p class="insight-base">${esc(i.base)}</p>` : ''}
      </div>
    </li>`;
  return `
    <section class="cartao insights">
      <h3>O que os registros mostram</h3>
      <ul>${lista.map(item).join('')}</ul>
      <p class="ajuda">Padrões calculados dos registros, não conclusões. Não é orientação médica.</p>
    </section>`;
}

/** Linha de baixo do cartão Marcos: o último marco ou como começar. */
export function textoCartaoMarcos() {
  const ultimo = linhaDoTempo(ctx, estado.config.nascimento).find((i) => i.tipo === 'marco');
  if (ultimo) return `Último: ${ultimo.texto} · linha do tempo e imagem para o grupo`;
  return 'Aniversários de mês e "primeira vez que…" (anotação do tipo Marco)';
}

/** Linha do tempo (fase 21): nascimento, meses completados e marcos, com a idade em cada um. */
export function vistaMarcos() {
  const itens = linhaDoTempo(ctx, estado.config.nascimento);
  const nome = String(estado.config.nome_bebe || '').trim();
  const idade = idadeTexto(estado.config.nascimento, ctx.agora);
  const semNascimento = !/^\d{4}-\d{2}-\d{2}$/.test(String(estado.config.nascimento || ''));
  return `
    <div class="relatorio marcos">
      <div class="rel-barra">
        <button class="botao botao--leve rel-voltar" data-acao="vista" data-vista="resumo">‹ Resumo</button>
        ${itens.length ? '<span class="rel-acoes"><button class="botao botao--cheio rel-imagem" data-acao="compartilhar-marcos">Enviar para a família</button></span>' : ''}
      </div>
      <header class="rel-cabeca">
        <p class="rel-sobre">Linha do tempo</p>
        <h2 class="rel-titulo">${esc(nome || 'Rotina do bebê')}</h2>
        ${idade ? `<p class="rel-idade">${esc(idade)}</p>` : ''}
      </header>
      ${semNascimento ? '<p class="ajuda">Preencha a data de nascimento em Ajustes → Bebê para ver os aniversários de mês e a idade em cada marco.</p>' : ''}
      ${itens.length ? `
        <ol class="cartao linha-tempo">${itens.map((it) => `
          <li class="lt-${it.tipo}">
            <span class="lt-ponto" aria-hidden="true"></span>
            <p class="lt-texto">${esc(it.texto)}</p>
            <p class="lt-quando">${esc(quandoMarco(it))}</p>
          </li>`).join('')}</ol>` : '<p class="vazio vazio--grande">Nenhum marco ainda.</p>'}
      <p class="ajuda rel-nota">Para guardar uma "primeira vez", use Anotações na tela inicial e escolha o tipo Marco.</p>
    </div>`;
}

/** Imagem da linha do tempo para o grupo da família. */
export function compartilharMarcos(botao) {
  const nomeBebe = String(estado.config.nome_bebe || '').trim();
  const itens = linhaDoTempo(ctx, estado.config.nascimento);
  return compartilharImagens(botao, {
    chave: `marcos|${itens.length}`,
    titulo: `Linha do tempo ${nomeBebe.split(/\s+/)[0]}`,
    gerar: async () => (await imagemDaFamilia()).imagemLinhaDoTempo(itens, { nome: nomeBebe, idade: idadeTexto(estado.config.nascimento, ctx.agora) })
  });
}

/** Registros marcados para a frente do tipo filtrado (agendavel, ex. consultas), antes da lista do Histórico. */
export function cartaoMarcadas(tipo) {
  if (!tipo?.agendavel) return '';
  const marcadas = ctx.doTipo(tipo.id).filter((e) => e.t > ctx.agora).sort((a, b) => a.t - b.t);
  if (!marcadas.length) return '';
  return `
    <section class="secao">
      <h2 class="secao-titulo">Marcadas</h2>
      <ul class="cartao lista-medicoes" ${estiloCor(tipo)}>
        ${marcadas.map((e) => `
          <li>
            <button class="medicao" data-acao="editar" data-id="${esc(e.id)}">
              <span class="medicao-valor">${esc(tipo.resumo(e.dados, ctx, e).texto)}</span>
              <span class="medicao-quando">${esc(quandoCurto(e.t, ctx.agora))}</span>
            </button>
          </li>`).join('')}
      </ul>
    </section>`;
}

/** Gráficos de evolução do tipo filtrado (tipo.evolucao, ex. Medidas), antes da lista do Histórico. */
export function cartaoEvolucao(tipo) {
  const series = tipo?.evolucao ? tipo.evolucao(ctx) : [];
  if (!series.length) return '';
  return `
    <section class="cartao evolucao" ${estiloCor(tipo)}>
      <h2 class="evolucao-titulo">Evolução</h2>
      <div class="evolucao-graficos">
        ${series.map((s) => graficoEvolucao(s.pontos, { rotulo: s.rotulo, fmt: s.fmt, cor: tipo.cor })).join('')}
      </div>
      ${series.some((s) => s.pontos.length === 1) ? '<p class="ajuda">Com duas medidas ou mais, aparece a linha da evolução.</p>' : ''}
    </section>`;
}

export const botaoRelatorio = () => `
  <button class="cartao rel-abrir" data-acao="vista" data-vista="relatorio">
    <span class="icone icone--pequeno">${ICONES.relatorio}</span>
    <span class="bloco-textos">
      <span class="bloco-titulo">Relatório para a consulta</span>
      <span class="bloco-detalhe">Resumo desde a última consulta, gráficos e dúvidas · PDF ou imagem</span>
    </span>
    <span class="bloco-seta" aria-hidden="true"></span>
  </button>`;

export const botaoFamilia = () => `
  <button class="cartao rel-abrir" data-acao="vista" data-vista="familia" style="--cor:${GRUPOS[2].cor}">
    <span class="icone icone--pequeno">${ICONES.familia}</span>
    <span class="bloco-textos">
      <span class="bloco-titulo">Família participando</span>
      <span class="bloco-detalhe">Quem registrou a rotina · ranking da família · imagem para o grupo</span>
    </span>
    <span class="bloco-seta" aria-hidden="true"></span>
  </button>`;

/** Família participando (js/familia.js): quanto da rotina cada um registrou; só tipos de rotina contam. */
export const placarAtual = () => montarPlacar(ctx, Object.values(TIPOS), diasFamilia);
export function vistaFamilia() {
  const p = placarAtual();
  return htmlPlacar(p, {
    nome: String(estado.config.nome_bebe || '').trim(),
    nDias: diasFamilia,
    periodos: PERIODOS_FAMILIA,
    periodo: textoPeriodo(p),
    meta: metaSemana(ctx),
    pessoas: conquistasPorPessoa(ctx),
    totalConquistas: CONQUISTAS.length,
    meses: mesesRetrospectiva()
  });
}

/** Retrospectiva: o mês passado e o mês atual (AAAA-MM). */
export const mesesRetrospectiva = () => { const atual = chaveDia(ctx.agora).slice(0, 7); return { anterior: mesAnterior(atual), atual }; };

/** Imagem da retrospectiva do mês para o grupo da família (js/imagem-familia.js). */
export function compartilharRetrospectiva(botao, mes) {
  const r = retrospectiva(ctx, Object.values(TIPOS), mes);
  const nomeBebe = String(estado.config.nome_bebe || '').trim();
  return compartilharImagens(botao, {
    chave: `retro|${mes}`,
    titulo: `Retrospectiva de ${r.nome} ${nomeBebe.split(/\s+/)[0]}`,
    gerar: async () => (await imagemDaFamilia()).imagemRetrospectiva(r, { nome: nomeBebe })
  });
}

/** Imagem para o grupo da família (js/imagem-familia.js): sem temperatura nem remédios. */
export function compartilharFamilia(botao) {
  const p = placarAtual();
  const nomeBebe = String(estado.config.nome_bebe || '').trim();
  return compartilharImagens(botao, {
    chave: `familia|${diasFamilia}`,
    titulo: `${tituloPlacar(diasFamilia)} ${nomeBebe.split(/\s+/)[0]} ${textoPeriodo(p)}`,
    gerar: async () => (await imagemDaFamilia()).imagemFamilia(p, { nome: nomeBebe, nDias: diasFamilia, periodo: textoPeriodo(p), medalhas: medalhasNovas(conquistasPorPessoa(ctx), p.inicio, p.fim) })
  });
}

/** Relatório para a consulta (js/relatorio.js): período à escolha, para mostrar no celular ou salvar em PDF. */
/** Relatório do período escolhido e as opções de desenho (as mesmas para a tela, o PDF e a imagem). */
export let relatorioGuardado = { chave: '', periodo: null, rel: null };
export function relatorioAtual() {
  // Fase 22: o mesmo relatório é reaproveitado enquanto os dados, o período e o minuto não mudam.
  const chave = `${estado.revisao}|${diasRelatorio}|${Math.floor(ctx.agora / 60000)}`;
  if (relatorioGuardado.chave !== chave || estado.revisao === undefined) {
    const p = resolverPeriodo(ctx, diasRelatorio);
    relatorioGuardado = { chave, periodo: p, rel: montarRelatorio(ctx, ordenarTipos(TODOS_TIPOS), p.nDias) };
  }
  const { periodo, rel } = relatorioGuardado;
  const opcoes = {
    nome: String(estado.config.nome_bebe || '').trim(),
    idade: idadeTexto(estado.config.nascimento, ctx.agora),
    escolha: diasRelatorio,
    nDias: periodo.nDias,
    consulta: periodo.consulta,
    agora: ctx.agora,
    tipoFebre: TIPOS.febre,
    tipoAntitermico: TIPOS.tylenol,
    cores: { leite: TIPOS.alimentacao.cor, sono: TIPOS.sono.cor, cocos: TIPOS.fralda.cor, peso: TIPOS.medidas.cor },
    detalhesAbertos
  };
  return { rel, opcoes };
}

export function vistaRelatorio() {
  const { rel, opcoes } = relatorioAtual();
  return htmlRelatorio(rel, opcoes);
}

/** Abre a impressão do navegador (onde dá para "Salvar como PDF"), com um nome de arquivo que diz o período. */
export function imprimirRelatorio() {
  const { rel } = relatorioAtual();
  // O PDF leva tudo: abre os "Detalhes" só durante a impressão (sem mudar a escolha de quem está vendo).
  const fechados = [...document.querySelectorAll('[data-detalhes]:not([open])')];
  imprimindo = true;
  fechados.forEach((d) => { d.open = true; });
  window.addEventListener('afterprint', () => { fechados.forEach((d) => { d.open = false; }); setTimeout(() => { imprimindo = false; }, 0); }, { once: true });
  const nome = String(estado.config.nome_bebe || '').trim().split(/\s+/)[0];
  const antes = document.title;
  document.title = `Relatório ${nome} ${textoPeriodo(rel)}`.replace(/\//g, '-').replace(/\s+/g, ' ').trim();
  window.addEventListener('afterprint', () => { document.title = antes; }, { once: true });
  try {
    window.print();
  } catch {
    document.title = antes;
    toast('Este navegador não abriu a impressão. Abra o app no navegador (Chrome ou Safari) e tente de novo.', 5000);
  }
}

/** Relatório como imagem (js/imagem-relatorio.js): 1 a 3 imagens, para o médico ou quem cuida junto. */
export function compartilharRelatorio(botao) {
  const { rel, opcoes } = relatorioAtual();
  const nomeBebe = String(estado.config.nome_bebe || '').trim();
  return compartilharImagens(botao, {
    chave: `relatorio|${diasRelatorio}`,
    titulo: `Relatório ${nomeBebe.split(/\s+/)[0]} ${textoPeriodo(rel)}`,
    planoB: 'Use "Salvar em PDF".',
    gerar: async () => (await imagemRelatorio()).imagensRelatorio(rel, opcoes)
  });
}

/**
 * Imagens pelo compartilhar do celular (WhatsApp). gerar() → [Blob png]. Sem compartilhar de arquivos (computador),
 * as imagens são baixadas. Se o celular recusar porque a imagem demorou a ficar pronta, ela fica guardada e o próximo
 * toque compartilha na hora.
 */
export let imagensProntas = null; // { chave, arquivos }
export async function compartilharImagens(botao, { chave: chaveBase, titulo: tituloBruto, planoB, gerar }) {
  if (botao.disabled) return;
  const titulo = tituloBruto.replace(/\s+/g, ' ').trim();
  const chave = `${chaveBase}|${ctx.eventos.length}|${Math.floor(ctx.agora / 60000)}`;
  const rotulo = botao.textContent.trim();
  let arquivos = imagensProntas?.chave === chave ? imagensProntas.arquivos : null;
  if (!arquivos) {
    botao.disabled = true;
    botao.textContent = 'Preparando…';
    try {
      const blobs = [].concat(await gerar());
      const base = titulo.replace(/\//g, '-');
      arquivos = blobs.map((b, i) => new File([b], `${base}${blobs.length > 1 ? ` (${i + 1})` : ''}.png`, { type: 'image/png' }));
      imagensProntas = { chave, arquivos };
    } catch {
      toast(`Não deu para gerar a imagem.${planoB ? ` ${planoB}` : ''}`, 5000);
      return;
    } finally {
      botao.disabled = false;
      botao.textContent = rotulo;
    }
  }
  if (navigator.canShare?.({ files: arquivos })) {
    try {
      await navigator.share({ files: arquivos, title: titulo });
      imagensProntas = null;
    } catch (e) {
      if (e.name === 'NotAllowedError') toast(`Imagem pronta. Toque de novo em "${rotulo}".`, 5000);
      else if (e.name !== 'AbortError') toast(`Não deu para compartilhar.${planoB ? ` ${planoB}` : ''}`, 5000);
    }
    return;
  }
  for (const arq of arquivos) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(arq);
    a.download = arq.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  }
  toast(arquivos.length > 1 ? `${arquivos.length} imagens salvas em Downloads` : 'Imagem salva em Downloads');
}

/**
 * "Ritmo dele": o que os registros dos últimos 14 dias mostram (com os 14 anteriores entre parênteses).
 * Fica no topo do Histórico, recolhido numa linha.
 */
export function cartaoRitmo() {
  const sono = ritmoDoSono(ctx);
  const leite = ritmoDoLeite(ctx);
  const a = sono.atual, b = sono.anterior, la = leite.atual, lb = leite.anterior;
  const dur = (m) => (m ? `~${fmtDuracao(minutos5(m))}` : '');
  const hora = (h) => (h !== null && h !== undefined ? `~${textoHoraDecimal(h)}` : '');
  const antes = (agora, depois, fmt, minDif) =>
    agora !== null && depois !== null && depois !== undefined && Math.abs(agora - depois) >= minDif ? ` <span class="ritmo-antes">(antes ${esc(fmt(depois))})</span>` : '';
  const linhas = [];
  const faixas = [[2, 'Acordado de manhã'], [3, 'Acordado no começo da tarde'], [4, 'Acordado no fim da tarde']];
  for (const [i, rotulo] of faixas) {
    if (a.janelas[i]) linhas.push([rotulo, esc(dur(a.janelas[i])) + antes(a.janelas[i], b.janelas[i], dur, 10)]);
  }
  if (a.cochilosPorDia) {
    linhas.push(['Cochilos', `${esc(fmtNumero(a.cochilosPorDia, 1))} por dia${a.duracaoCochilo ? ` · ${esc(dur(a.duracaoCochilo))} cada` : ''}` +
      antes(a.cochilosPorDia, b.cochilosPorDia, (v) => `${fmtNumero(v, 1)}/dia`, 0.3)]);
  }
  if (a.dormir !== null) linhas.push(['Dorme à noite', esc(hora(a.dormir)) + antes(a.dormir, b.dormir, hora, 0.25)]);
  if (a.acordar !== null) linhas.push(['Acorda de manhã', esc(hora(a.acordar)) + antes(a.acordar, b.acordar, hora, 0.25)]);
  if (la.porDia) {
    linhas.push(['Leite', `${esc(fmtNumero(la.porDia, 1))} mamadeiras por dia${la.mlPorDia ? ` · ~${Math.round(la.mlPorDia / 10) * 10} mL` : ''}` +
      antes(la.mlPorDia, lb.mlPorDia, (v) => `~${Math.round(v / 10) * 10} mL`, 50)]);
  }
  if (la.dia) linhas.push(['Entre mamadeiras (de dia)', esc(dur(la.dia)) + antes(la.dia, lb.dia, dur, 15)]);
  if (!linhas.length) return '';
  const resumo = [a.geral ? `acordado ${dur(a.geral)}` : '', a.dormir !== null ? `dorme ${hora(a.dormir)}` : '',
    la.porDia ? `${fmtNumero(la.porDia, 1)} mamadeiras/dia` : ''].filter(Boolean).join(' · ');
  return `
    <div class="blocos ritmo">
      ${bloco('ritmo', cabecaBloco(`Ritmo dele · últimos ${RITMO_DIAS} dias`, resumo), `
        <dl class="ritmo-lista">${linhas.map(([r, v]) => `<div><dt>${esc(r)}</dt><dd>${v}</dd></div>`).join('')}</dl>
        <p class="ajuda">É o que os registros mostram (entre parênteses, os ${RITMO_DIAS} dias anteriores, quando mudou). As previsões
          "por volta de" usam estes números. Não é orientação médica.</p>`)}
    </div>`;
}

// ---------------------------------------------------------------------------
// Ajustes
// ---------------------------------------------------------------------------


export const definirDetalhesAbertos = (v) => { detalhesAbertos = v; };
export const definirDiasRelatorio = (d) => { diasRelatorio = d; };
export const definirDiasFamilia = (d) => { diasFamilia = d; };
