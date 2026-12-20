// Tela Início: card PRÓXIMO, botões de registro e a faixa dos outros tipos.

import { mesesHoje, textoMeses } from '../conquistas.js';
import { montarAgenda, escolherProximo, contagem, lerBotoesInicio, aplicarBotoesInicio, organizarFaixa } from '../regras.js';
import { estado, ctx, vista, TIPOS, LISTA_TIPOS, TODOS_TIPOS, ICONES, esc, quandoCurto, nomeNaFrase, estiloCor } from './comum.js';

export function vistaInicio() {
  const agenda = montarAgenda(ctx, 24);
  const { principal } = escolherProximo(agenda);
  // Os próximos horários (no máximo 3) entram no próprio card, como "Depois". Destaques (ex. vacina hoje) primeiro.
  // Algo em andamento (ex. dormindo) toma o card, a não ser que haja um atraso (ex. remédio de horário fixo):
  // aí a previsão principal desce para as linhas de baixo.
  const emCurso = principal?.alerta ? null : LISTA_TIPOS.map((t) => ({ tipo: t, estado: t.regras?.emCurso?.(ctx) })).find((x) => x.estado);
  const resto = agenda.filter((i) => emCurso || i !== principal);
  const depois = [...resto.filter((i) => i.destaque), ...resto.filter((i) => !i.destaque)].slice(0, 3);
  // Celular: PRÓXIMO, botões, faixa (uma coluna). Tela larga: PRÓXIMO e faixa à esquerda, botões à direita.
  return `
    <div class="inicio">
      <div class="inicio-proximo">${faixaFesta()}${emCurso ? cardEmCurso(emCurso, depois) : cardProximo(principal, depois)}</div>
      <section class="inicio-registrar" aria-label="Registrar">
        <div class="grade">${aplicarBotoesInicio(botoesPadrao().grandes, lerBotoesInicio(estado.config)).map(tile).join('')}</div>
      </section>
      <div class="inicio-faixa">${faixaCompacta()}</div>
      <div class="inicio-paineis">${paineis()}</div>
    </div>`;
}

/** Linhas "Depois" do card PRÓXIMO. */
export function listaDepois(itens) {
  if (!itens.length) return '';
  return `
    <ul class="proximo-depois">
      ${itens.map((i) => `
        <li class="${i.destaque ? 'proximo-depois--destaque' : i.informativo ? 'proximo-depois--info' : ''}" ${estiloCor(TIPOS[i.tipo])}>
          <time>${i.diaInteiro ? 'Hoje' : `${i.previsao ? '~' : ''}${esc(quandoCurto(i.t, ctx.agora))}`}</time>
          <span class="proximo-depois-ponto"></span>
          <span>${esc(i.titulo)}</span>
        </li>`).join('')}
    </ul>`;
}

/** Fase 21: no dia em que o bebê faz meses, uma faixa de festa no topo (toque abre a linha do tempo). */
export function faixaFesta() {
  const n = mesesHoje(estado.config.nascimento, ctx.agora);
  if (!n) return '';
  return `<button class="festa" data-acao="vista" data-vista="marcos">🎂 <strong>${esc(textoMeses(n))}</strong> <span>Ver a linha do tempo</span></button>`;
}

/** Card PRÓXIMO com o que está acontecendo agora (ex. "Dormindo há 35 min" e o botão Acordou). */
export function cardEmCurso({ tipo, estado }, depois = []) {
  return `
    <section class="proximo proximo--agora" ${estiloCor(tipo)}>
      <div class="proximo-topo">
        <span class="proximo-rotulo">Agora</span>
      </div>
      <div class="proximo-corpo">
        <span class="icone icone--grande">${tipo.icone}</span>
        <div class="proximo-textos">
          <p class="proximo-titulo">${esc(estado.titulo)}</p>
          <p class="proximo-detalhe">${esc(estado.detalhe || '')}</p>
        </div>
      </div>
      <button class="botao botao--cheio botao--grande" data-acao="registrar" data-tipo="${tipo.id}">${esc(estado.botao)}</button>
      ${listaDepois(depois)}
    </section>`;
}

export function cardProximo(item, depois = []) {
  if (!item) {
    return `
      <section class="proximo proximo--vazio">
        <span class="proximo-rotulo">Próximo</span>
        <p class="proximo-titulo">Nada programado</p>
        <p class="proximo-detalhe">Nenhum horário previsto nas próximas 24 horas.</p>
        ${listaDepois(depois)}
      </section>`;
  }
  const tipo = TIPOS[item.tipo];
  return `
    <section class="proximo ${item.alerta ? 'proximo--alerta' : ''}" ${estiloCor(tipo)}>
      <div class="proximo-topo">
        <span class="proximo-rotulo">${item.alerta ? `${ICONES.alerta} Atrasado` : item.previsao ? (item.t < ctx.agora ? 'Já passou do costume' : 'Próximo · por volta de') : 'Próximo'}</span>
        <span class="proximo-conta">${esc(contagem(item.t, ctx.agora))}</span>
      </div>
      <div class="proximo-corpo">
        <span class="icone icone--grande">${tipo.icone}</span>
        <div class="proximo-textos">
          <p class="proximo-titulo">${esc(item.titulo)}</p>
          <p class="proximo-detalhe">${esc(item.detalhe || '')}</p>
        </div>
        <p class="proximo-hora">${esc(quandoCurto(item.t, ctx.agora))}</p>
      </div>
      <button class="botao botao--cheio botao--grande" data-acao="registrar" data-tipo="${tipo.id}">Registrar ${esc(nomeNaFrase(tipo))}</button>
      ${listaDepois(depois)}
    </section>`;
}

export function tile(tipo) {
  const st = tipo.regras?.status ? tipo.regras.status(ctx) : { linhas: [] };
  const [forte = '', ...resto] = st.linhas || [];
  const classe = st.alerta ? 'tile--alerta' : st.aviso ? 'tile--aviso' : st.ativo ? 'tile--ativo' : st.ok ? 'tile--ok' : '';
  return `
    <button class="tile ${classe}" data-acao="registrar" data-tipo="${tipo.id}" ${estiloCor(tipo)}>
      <span class="tile-topo">
        <span class="icone">${tipo.icone}</span>
        <span class="tile-rotulo">${esc(tipo.rotulo)}</span>
        <span class="tile-mais" aria-hidden="true">+</span>
      </span>
      <span class="tile-forte">${esc(forte)}</span>
      ${resto.map((l) => `<span class="tile-linha">${esc(l)}</span>`).join('')}
    </button>`;
}

/**
 * Remédios, febre e vacinas: uma linha cada, abaixo da rotina. Ordem: tratamentos em andamento, febre,
 * "só se precisar", vacinas. Tratamento concluído (naInicio = false) sai daqui e continua no Histórico.
 */
export function faixaCompacta() {
  const naTela = botoesPadrao().faixa.filter((t) => !t.naInicio || t.naInicio(ctx));
  const tipos = aplicarBotoesInicio(naTela, lerBotoesInicio(estado.config));
  if (!tipos.length) return '';
  // Fase 20: o que tem alerta ou aviso sobe (vacina perto, remédio na hora, febre recente), mantendo a ordem escolhida
  // em Ajustes entre iguais. Febre e remédios "só se precisar" sem uso nos últimos dias ficam juntos numa linha só.
  const { linhas: ativos, quietos } = organizarFaixa(tipos.map((tipo) => ({
    tipo,
    st: tipo.regras?.status ? tipo.regras.status(ctx) : { linhas: [] },
    quietoPossivel: soSePrecisar(tipo),
    recente: usadoHaPouco(tipo)
  })));
  const linhas = ativos.map((x) => linhaFaixa(x.tipo, x.st));
  if (quietos.length) linhas.push(linhaSePrecisar(quietos.map((x) => x.tipo)));
  return `<ul class="cartao lista faixa" aria-label="Remédios e saúde">${linhas.join('')}</ul>`;
}

export const DIAS_QUIETO = 3;
/** Só se usa quando precisa: febre e remédios "só se precisar" (Tylenol e os cadastrados assim). */
export const soSePrecisar = (t) => t.id === 'febre' || t.id === 'tylenol' || t.remedio?.modo === 'se_precisar';
export const usadoHaPouco = (t) => ctx.doTipo(t.id).some((e) => e.t <= ctx.agora && ctx.agora - e.t <= DIAS_QUIETO * 24 * 3600000);

/** Uma linha com os botões de quem está quieto: "Se precisar  [Febre +] [Tylenol +]". */
export function linhaSePrecisar(tipos) {
  return `
    <li class="faixa-se-precisar">
      <span class="faixa-se-rotulo">Se precisar</span>
      <span class="faixa-se-botoes">
        ${tipos.map((t) => `
          <button class="faixa-se-botao" data-acao="registrar" data-tipo="${t.id}" ${estiloCor(t)}>
            <span class="icone icone--mini">${t.icone}</span>${esc(t.rotulo)}<span class="faixa-se-mais" aria-hidden="true">+</span>
          </button>`).join('')}
      </span>
    </li>`;
}

export function linhaFaixa(tipo, stPronto = null) {
  const st = stPronto || (tipo.regras?.status ? tipo.regras.status(ctx) : { linhas: [] });
  const [forte = '', segunda = ''] = st.linhas || [];
  const classe = st.alerta ? 'faixa-item--alerta' : st.aviso ? 'faixa-item--aviso' : st.ativo ? 'faixa-item--ativo' : st.ok ? 'faixa-item--ok' : '';
  return `
    <li>
      <button class="faixa-item ${classe}" data-acao="registrar" data-tipo="${tipo.id}" ${estiloCor(tipo)}>
        <span class="icone icone--pequeno">${tipo.icone}</span>
        <span class="faixa-textos">
          <span class="faixa-rotulo">${esc(tipo.rotulo)}</span>
          <span class="faixa-status faixa-forte">${esc(forte)}</span>
          ${segunda ? `<span class="faixa-status faixa-segunda">${esc(segunda)}</span>` : ''}
        </span>
        <span class="faixa-mais" aria-hidden="true">+</span>
      </button>
    </li>`;
}

/**
 * Ordem dos tipos nas listas (faixa, filtros): rotina, tratamentos em andamento, febre, "só se precisar", vacinas,
 * consultas, medidas, anotações.
 * Encerrados (remédio encerrado ou tratamento concluído) por último.
 */
export function pesoTipo(t) {
  if (t.rotina) return 0;
  if (t.remedio ? !t.remedio.ativo : t.naInicio && !t.naInicio(ctx)) return 5;
  if (t.id === 'febre') return 2;
  if (t.id === 'vacina' || t.id === 'consulta' || t.id === 'medidas' || t.id === 'anotacao') return 4;
  if (t.id === 'tylenol' || t.remedio?.modo === 'se_precisar') return 3;
  return 1;
}
export const ordenarTipos = (lista) => lista.map((t, i) => ({ t, i })).sort((a, b) => pesoTipo(a.t) - pesoTipo(b.t) || a.i - b.i).map(({ t }) => t);

/**
 * Botões da tela inicial na ordem padrão, antes da escolha de Ajustes → Tela inicial (config.inicio_botoes).
 * grandes: rotina; faixa: remédios, febre e vacinas (inclui tratamento concluído, que a faixa filtra na hora).
 */
export function botoesPadrao() {
  return {
    grandes: LISTA_TIPOS.filter((t) => t.rotina),
    faixa: ordenarTipos(LISTA_TIPOS.filter((t) => !t.rotina))
  };
}
export const idsPadraoInicio = () => { const p = botoesPadrao(); return [...p.grandes, ...p.faixa].map((t) => t.id); };

/** Totais do dia (cada tipo diz o seu em resumoDia), no topo de cada dia do Histórico. Tocar filtra. */
export function totaisDoDia(dia) {
  const itens = ordenarTipos(TODOS_TIPOS)
    .map((tipo) => ({ tipo, r: tipo.resumoDia ? tipo.resumoDia(ctx, dia) : null }))
    .filter((i) => i.r);
  if (!itens.length) return '';
  return `
    <div class="totais">
      ${itens.map(({ tipo, r }) => `
        <button class="total ${r.destaque ? 'total--alto' : ''}" data-acao="filtro" data-tipo="${tipo.id}" ${estiloCor(tipo)} aria-label="${esc(tipo.rotulo)}: ${esc(r.valor)}. Toque para ver só ${esc(nomeNaFrase(tipo))}">
          <span class="icone icone--mini">${tipo.icone}</span>
          <span class="total-valor">${esc(r.valor)}</span>
        </button>`).join('')}
    </div>`;
}

export function paineis() {
  return LISTA_TIPOS.map((tipo) => {
    const p = tipo.painel ? tipo.painel(ctx) : null;
    if (!p) return '';
    return `
      <section class="secao">
        <h2 class="secao-titulo">${esc(tipo.rotulo)} · ${esc(p.titulo)}</h2>
        <ul class="cartao lista-medicoes" ${estiloCor(tipo)}>
          ${p.itens.map((i) => `
            <li>
              <button class="medicao" data-acao="editar" data-id="${esc(i.evento.id)}">
                <span class="medicao-valor ${i.destaque ? 'medicao-valor--alto' : ''}">${esc(i.texto)}</span>
                <span class="medicao-quando">${esc(i.quando)}</span>
              </button>
            </li>`).join('')}
        </ul>
      </section>`;
  }).join('');
}

// ---------------------------------------------------------------------------
// Histórico
// ---------------------------------------------------------------------------

