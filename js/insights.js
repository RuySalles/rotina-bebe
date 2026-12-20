// O que os registros mostram (fase 28): padrões calculados na hora a partir dos registros, nada fixo no código.
// Cada insight só aparece com dados suficientes e diz em quantas noites/semanas se baseia.
// São padrões dos registros, não conclusões nem orientação médica (o rodapé de sempre vale aqui).

import { chaveDia, somarDias, deDataHoraSP, ms, mediana, horaDecimal, textoHoraDecimal, fmtDuracao, fmtNumero } from './regras.js';
import { temLeite } from './tipos/alimentacao.js';

const MIN = 60 * 1000;
const HORA = 60 * MIN;

// ---------------------------------------------------------------------------
// Noites: sonos que começam entre 18h do dia D e 6h do dia seguinte
// ---------------------------------------------------------------------------

const SONO_DA_NOITE_MIN = 120; // o primeiro sono de pelo menos 2h marca a hora de dormir (antes disso é cochilo)

/** Hora de dormir em horas desde a meia-noite do dia D (00:30 do dia seguinte = 24,5). */
const horaNaNoite = (t) => { const h = horaDecimal(t); return h < 12 ? h + 24 : h; };

/**
 * Noites completas entre os dias inicio e fim (AAAA-MM-DD, inclusive):
 * [{ dia, dorme (hora decimal), maior (min), despertares, banho (hora decimal | null) }].
 */
export function noites(ctx, inicio, fim) {
  const sonos = ctx.doTipo('sono').map((e) => ({ t: e.t, f: ms(e.dados.fim) }))
    .filter((s) => Number.isFinite(s.f) && s.f > s.t && s.f <= ctx.agora);
  const banhos = ctx.doTipo('banho');
  const lista = [];
  for (let dia = inicio; dia <= fim; dia = somarDias(dia, 1)) {
    const de = deDataHoraSP(dia, '18:00');
    const ate = deDataHoraSP(somarDias(dia, 1), '06:00');
    if (ate > ctx.agora) break; // a noite ainda não acabou
    const daNoite = sonos.filter((s) => s.t >= de && s.t < ate);
    const i = daNoite.findIndex((s) => (s.f - s.t) / MIN >= SONO_DA_NOITE_MIN);
    if (i < 0) continue;
    const principal = daNoite.slice(i);
    const dorme = principal[0].t;
    const banho = banhos.filter((b) => b.t < dorme && b.t > dorme - 8 * HORA && chaveDia(b.t) === dia).at(-1);
    lista.push({
      dia,
      dorme: horaNaNoite(dorme),
      maior: Math.max(...principal.map((s) => (s.f - s.t) / MIN)),
      despertares: principal.length - 1,
      banho: banho ? horaDecimal(banho.t) : null,
      banhoAteDormir: banho ? (dorme - banho.t) / MIN : null
    });
  }
  return lista;
}

const hora = (h) => textoHoraDecimal(h);
const duracao = (min) => fmtDuracao(Math.round(min / 15) * 15);
const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

// ---------------------------------------------------------------------------
// 1. Hora de dormir x noite: em qual faixa de uma hora as noites renderam mais
// ---------------------------------------------------------------------------

export const SEMANAS_SONO = 8;
const NOITES_MIN = 14;      // total de noites para olhar
const NOITES_FAIXA_MIN = 5; // noites dentro da melhor faixa
const DIFERENCA_MIN = 60;   // o maior sono da melhor faixa precisa ser 1h maior que o das outras noites

export function sonoPorHoraDeDormir(lista) {
  if (lista.length < NOITES_MIN) return null;
  // Faixas de uma hora começando na meia hora (19:30–20:30, 20:30–21:30…), como os pais falam.
  const faixa = (h) => Math.floor(h - 0.5) + 0.5;
  const grupos = new Map();
  for (const n of lista) {
    const k = faixa(n.dorme);
    if (!grupos.has(k)) grupos.set(k, []);
    grupos.get(k).push(n);
  }
  let melhor = null;
  for (const [k, g] of grupos) {
    if (g.length < NOITES_FAIXA_MIN) continue;
    const m = mediana(g.map((n) => n.maior));
    if (!melhor || m > melhor.maior) melhor = { de: k, ate: k + 1, maior: m, noites: g.length, despertares: mediana(g.map((n) => n.despertares)) };
  }
  if (!melhor) return null;
  const outras = lista.filter((n) => faixa(n.dorme) !== melhor.de);
  if (outras.length < NOITES_FAIXA_MIN) return null;
  const resto = mediana(outras.map((n) => n.maior));
  if (melhor.maior - resto < DIFERENCA_MIN) return null;
  return { ...melhor, resto, outras: outras.length, total: lista.length };
}

// ---------------------------------------------------------------------------
// 2. Do banho até dormir
// ---------------------------------------------------------------------------

const BANHOS_MIN = 7;

export function banhoAteDormir(lista) {
  const com = lista.filter((n) => n.banhoAteDormir !== null);
  if (com.length < BANHOS_MIN) return null;
  return {
    minutos: mediana(com.map((n) => n.banhoAteDormir)),
    banho: mediana(com.map((n) => n.banho)),
    dorme: mediana(com.map((n) => n.dorme)),
    noites: com.length
  };
}

// ---------------------------------------------------------------------------
// Números por dia (sono, leite, fraldas, comida) de um período de dias inteiros
// ---------------------------------------------------------------------------

/** Médias por dia entre os dias inicio e fim (inclusive), só com dias que têm registro de rotina. */
export function numerosEntre(ctx, inicio, fim) {
  const de = deDataHoraSP(inicio, '00:00');
  const ate = deDataHoraSP(somarDias(fim, 1), '00:00');
  const naJanela = (e) => e.t >= de && e.t < ate;
  const alim = ctx.doTipo('alimentacao').filter(naJanela);
  const fraldas = ctx.doTipo('fralda').filter(naJanela);
  const sonos = ctx.doTipo('sono').map((e) => ({ t: e.t, f: ms(e.dados.fim) })).filter((s) => Number.isFinite(s.f) && s.f > s.t);
  const dias = new Set([...alim, ...fraldas].map((e) => chaveDia(e.t)));
  for (const s of sonos) if (s.t >= de && s.t < ate) dias.add(chaveDia(s.t));
  const n = dias.size;
  if (!n) return null;
  // Sono: minutos dentro da janela (um sono que atravessa a meia-noite conta em cada dia a sua parte).
  const sonoMin = sonos.reduce((soma, s) => soma + Math.max(0, Math.min(s.f, ate) - Math.max(s.t, de)) / MIN, 0);
  const leites = alim.filter(temLeite);
  const madrugada = leites.filter((e) => horaDecimal(e.t) < 5).length;
  const itens = (e) => (Array.isArray(e.dados.itens) ? e.dados.itens : []);
  return {
    dias: n,
    sonoH: sonoMin / 60 / n,
    mlDia: leites.reduce((s, e) => s + (Number(e.dados.ml) || 0), 0) / n,
    mamadeirasDia: leites.length / n,
    madrugadaSemana: (madrugada / n) * 7,
    refeicoesDia: alim.filter((e) => itens(e).includes('refeicao')).length / n,
    frutasDia: alim.filter((e) => itens(e).includes('fruta')).length / n,
    fraldasDia: fraldas.length / n
  };
}

// ---------------------------------------------------------------------------
// 3. Semana fora do padrão: os últimos 7 dias comparados com cada uma das 4 semanas anteriores
// ---------------------------------------------------------------------------

const DIAS_COM_REGISTRO = 5; // semana com menos dias registrados não entra na comparação

/** O que mudou: fora da faixa das 4 semanas e com diferença que importa. */
const MEDIDAS_SEMANA = [
  { id: 'sono', rotulo: 'sono', valor: (s) => s.numeros.sonoH, minimo: 0.75,
    texto: (v, d) => `dormiu ${duracao(Math.abs(d) * 60)} ${d < 0 ? 'a menos' : 'a mais'} por dia (${fmtNumero(v, 1)}h)` },
  { id: 'dorme', rotulo: 'hora de dormir', valor: (s) => s.dorme, minimo: 0.75,
    texto: (v, d) => `foi dormir mais ${d > 0 ? 'tarde' : 'cedo'} (~${hora(v)})` },
  { id: 'leite', rotulo: 'leite', valor: (s) => s.numeros.mlDia || null, minimo: 0.15, relativo: true,
    texto: (v, d) => `tomou ${d < 0 ? 'menos' : 'mais'} leite (~${Math.round(v / 10) * 10} mL por dia)` },
  { id: 'fraldas', rotulo: 'fraldas', valor: (s) => s.numeros.fraldasDia || null, minimo: 1,
    texto: (v, d) => `teve ${d < 0 ? 'menos' : 'mais'} trocas de fralda (${fmtNumero(v, 1)} por dia)` }
];

function semana(ctx, ultimoDia) {
  const inicio = somarDias(ultimoDia, -6);
  const numeros = numerosEntre(ctx, inicio, ultimoDia);
  if (!numeros || numeros.dias < DIAS_COM_REGISTRO) return null;
  const ns = noites(ctx, inicio, ultimoDia);
  return { inicio, fim: ultimoDia, numeros, dorme: ns.length >= 4 ? mediana(ns.map((n) => n.dorme)) : null };
}

export function semanaForaDoPadrao(ctx) {
  const ontem = somarDias(chaveDia(ctx.agora), -1);
  const atual = semana(ctx, ontem);
  if (!atual) return null;
  const antes = [1, 2, 3, 4].map((i) => semana(ctx, somarDias(ontem, -7 * i))).filter(Boolean);
  if (antes.length < 3) return null;
  const mudancas = [];
  for (const m of MEDIDAS_SEMANA) {
    const v = m.valor(atual);
    const vs = antes.map(m.valor).filter((x) => x !== null && x !== undefined);
    if (v === null || v === undefined || vs.length < 3) continue;
    const min = Math.min(...vs), max = Math.max(...vs);
    const ref = mediana(vs);
    const d = v - ref;
    const grande = m.relativo ? Math.abs(d) / ref >= m.minimo : Math.abs(d) >= m.minimo;
    if ((v < min || v > max) && grande) mudancas.push({ id: m.id, valor: v, costume: [min, max], texto: m.texto(v, d) });
  }
  return { mudancas, semanas: antes.length };
}

// ---------------------------------------------------------------------------
// 4. Comida e leite: últimos 28 dias comparados com os 28 anteriores
// ---------------------------------------------------------------------------

const DIAS_TENDENCIA = 28;
const DIAS_TENDENCIA_MIN = 20;

export function tendencias(ctx) {
  const ontem = somarDias(chaveDia(ctx.agora), -1);
  const ini = somarDias(ontem, -(DIAS_TENDENCIA - 1));
  const atual = numerosEntre(ctx, ini, ontem);
  const antes = numerosEntre(ctx, somarDias(ini, -DIAS_TENDENCIA), somarDias(ini, -1));
  if (!atual || atual.dias < DIAS_TENDENCIA_MIN) return null;
  const comparavel = antes && antes.dias >= DIAS_TENDENCIA_MIN;
  const linhas = [];
  const linha = (rotulo, v, a, fmt, minimo = 0.15) => {
    if (!v && !a) return;
    const muda = comparavel && a > 0 && Math.abs(v - a) / a >= minimo;
    linhas.push({ rotulo, valor: fmt(v), antes: comparavel ? fmt(a) : null, muda, subiu: v > a });
  };
  linha('Refeições', atual.refeicoesDia, antes?.refeicoesDia ?? 0, (v) => `${fmtNumero(v, 1)} por dia`);
  linha('Frutas', atual.frutasDia, antes?.frutasDia ?? 0, (v) => `${fmtNumero(v, 1)} por dia`);
  linha('Leite', atual.mlDia, antes?.mlDia ?? 0, (v) => `~${Math.round(v / 10) * 10} mL por dia`, 0.1);
  linha('Mamadeiras de madrugada (0h–5h)', atual.madrugadaSemana, antes?.madrugadaSemana ?? 0, (v) => `${fmtNumero(v, 1)} por semana`, 0.25);
  return linhas.length ? { linhas, dias: DIAS_TENDENCIA, comparavel } : null;
}

// ---------------------------------------------------------------------------
// Tudo junto, para o cartão do Resumo. Só depende dos registros e do dia (a noite de ontem conta a partir das 6h),
// então fica guardado enquanto os dois não mudam.
// ---------------------------------------------------------------------------

const cache = new WeakMap();

/** [{ id, emoji, titulo, texto, detalhe?, linhas?, base }] */
export function insights(ctx) {
  const chave = `${chaveDia(ctx.agora)}|${horaDecimal(ctx.agora) >= 6}`;
  const guardado = cache.get(ctx.eventos);
  if (guardado && guardado.chave === chave) return guardado.lista;
  const ontem = somarDias(chaveDia(ctx.agora), -1);
  const ns = noites(ctx, somarDias(ontem, -(SEMANAS_SONO * 7 - 1)), ontem);
  const lista = [];

  const sp = sonoPorHoraDeDormir(ns);
  if (sp) {
    lista.push({
      id: 'hora-dormir', emoji: '🌙', titulo: 'Hora de dormir e a noite',
      texto: `Nas noites em que ele foi dormir entre ${hora(sp.de)} e ${hora(sp.ate)}, o maior sono foi de ~${duracao(sp.maior)}` +
        `${sp.despertares === 0 ? ', quase sempre sem acordar' : ''}. Nas outras noites, ~${duracao(sp.resto)}.`,
      base: `${plural(sp.total, 'noite', 'noites')} das últimas ${SEMANAS_SONO} semanas · ${sp.noites} nessa faixa`
    });
  }

  const bd = banhoAteDormir(ns);
  if (bd) {
    lista.push({
      id: 'banho', emoji: '🛁', titulo: 'Do banho até dormir',
      texto: `Costuma passar ~${duracao(bd.minutos)} do banho até o sono da noite (banho ~${hora(bd.banho)}, dorme ~${hora(bd.dorme)}).`,
      base: plural(bd.noites, 'noite com banho', 'noites com banho')
    });
  }

  const sf = semanaForaDoPadrao(ctx);
  if (sf) {
    lista.push(sf.mudancas.length
      ? { id: 'semana', emoji: '📅', titulo: 'Últimos 7 dias fora do costume', alerta: true,
          texto: `Comparado com as ${sf.semanas} semanas anteriores, ele ${sf.mudancas.map((m) => m.texto).join('; ')}.`,
          base: 'se continuar, vale comentar na próxima consulta' }
      : { id: 'semana', emoji: '📅', titulo: 'Últimos 7 dias',
          texto: `Dentro do costume das ${sf.semanas} semanas anteriores (sono, hora de dormir, leite e fraldas).`, base: '' });
  }

  const td = tendencias(ctx);
  if (td) {
    lista.push({
      id: 'tendencias', emoji: '🍽️', titulo: `Comida e leite · últimos ${td.dias} dias`,
      linhas: td.linhas,
      base: td.comparavel ? `entre parênteses, os ${td.dias} dias anteriores, quando mudou` : ''
    });
  }

  cache.set(ctx.eventos, { chave, lista });
  return lista;
}
