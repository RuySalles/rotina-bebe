// Comidas novas (fase 26): o que o bebê já provou e a primeira vez de cada alimento.
// Os alimentos saem do texto "O que comeu" (dados.quantidade) de fruta e refeição, inclusive dos registros antigos,
// e do campo "Outros alimentos" (dados.alimentos, separados por vírgula). Um alimento escrito em "Outros alimentos"
// passa a ser reconhecido também no texto dos outros registros. Só leitura: nada é regravado.
// Sem conclusões nem recomendações: o app só mostra o que foi registrado.

import { fmtData } from './regras.js';

/** Sem acento e em minúsculas: "Abóbora" → "abobora". */
export const normalizar = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

// Nome mostrado + como aparece no texto (já sem acento). Os compostos vêm antes (batata-doce antes de batata,
// couve-flor antes de couve), porque o trecho reconhecido sai do texto antes do próximo.
const DICIONARIO = [
  ['batata-doce', /batata[\s-]*doce/],
  ['mandioquinha', /mandioquinha|batata[\s-]*(?:baroa|salsa)/],
  ['couve-flor', /couve[\s-]*flor/],
  ['grão-de-bico', /grao[\s-]*de[\s-]*bico/],
  ['macarrão', /macarr[ao]o?|massinha|\bmassa\b/],
  ['feijão', /feij/],
  ['arroz', /\barroz/],
  ['batata', /\bbatatas?\b/],
  ['mandioca', /mandioca|aipim|macaxeira/],
  ['inhame', /inhame/],
  ['abobrinha', /abobrinha/],
  ['abóbora', /abobora|moranga|cabotia|cabotian/],
  ['cenoura', /cenoura/],
  ['beterraba', /beterraba/],
  ['chuchu', /chuchu/],
  ['brócolis', /brocol/],
  ['couve', /\bcouve/],
  ['espinafre', /espinafre/],
  ['repolho', /repolho/],
  ['quiabo', /quiabo/],
  ['vagem', /\bvage(?:m|ns)\b/],
  ['ervilha', /ervilha/],
  ['lentilha', /lentilha/],
  ['milho', /\bmilho/],
  ['tomate', /tomate/],
  ['pepino', /pepino/],
  ['frango', /frango|galinha/],
  ['fígado', /figado/],
  ['peixe', /peixe|tilapia|merluza|pescada|salmao|sardinha/],
  ['carne de porco', /porco|suino|lombo/],
  ['carne', /\bcarnes?\b|patinho|musculo|\bacem\b/],
  ['ovo', /\bovos?\b|\bgema\b/],
  ['aveia', /aveia/],
  ['quinoa', /quinoa/],
  ['pão', /\bpao\b|\bpaes\b/],
  ['tapioca', /tapioca/],
  ['cuscuz', /cuscuz/],
  ['iogurte', /iogurte/],
  ['queijo', /queijo/],
  ['banana', /banana/],
  ['maçã', /\bmacas?\b/],
  ['pera', /\bperas?\b/],
  ['mamão', /mamao/],
  ['ameixa', /ameixa/],
  ['manga', /\bmangas?\b/],
  ['abacate', /abacate/],
  ['melancia', /melancia/],
  ['melão', /\bmelao/],
  ['uva', /\buvas?\b/],
  ['morango', /morango/],
  ['kiwi', /\bkiwi/],
  ['laranja', /laranja/],
  ['mexerica', /mexerica|tangerina|bergamota/],
  ['goiaba', /goiaba/],
  ['caqui', /\bcaqui/],
  ['pêssego', /pessego/],
  ['abacaxi', /abacaxi/],
  ['maracujá', /maracuja/],
  ['acerola', /acerola/],
  ['figo', /\bfigos?\b/]
].map(([nome, re]) => ({ nome, re: new RegExp(re.source, 'g') }));

const NOMES = new Map(DICIONARIO.map((d) => [normalizar(d.nome), d.nome]));

/** "quiabo, Lentilha e grão de bico" → ['quiabo', 'lentilha', 'grão de bico'] (do campo Outros alimentos). */
export function lerOutros(texto) {
  return String(texto || '')
    .split(/[,;\n]|\s+e\s+/i)
    .map((s) => s.trim().replace(/\s+/g, ' ').toLowerCase())
    .filter((s) => s.length >= 2 && s.length <= 40);
}

/**
 * Alimentos de um registro: os do dicionário e os aprendidos (escritos em "Outros alimentos" em qualquer registro)
 * que aparecem no texto, mais os do campo "Outros alimentos". Sem repetir, na ordem em que aparecem.
 * aprendidos: [nome] (ver aprendidosDe).
 */
export function alimentosDe(dados, aprendidos = []) {
  let texto = ` ${normalizar(dados?.quantidade)} `;
  const achados = [];
  const achar = (nome, re) => {
    texto = texto.replace(re, (trecho, pos) => {
      achados.push({ nome, pos });
      return ' '.repeat(trecho.length);
    });
  };
  for (const d of DICIONARIO) achar(d.nome, d.re);
  for (const nome of aprendidos) {
    const n = normalizar(nome).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (n && !NOMES.has(normalizar(nome))) achar(nome, new RegExp(`\\b${n}\\b`, 'g'));
  }
  const nomes = achados.sort((a, b) => a.pos - b.pos).map((a) => a.nome);
  for (const outro of lerOutros(dados?.alimentos)) nomes.push(NOMES.get(normalizar(outro)) || outro);
  const vistos = new Set();
  return nomes.filter((n) => {
    const k = normalizar(n);
    if (vistos.has(k)) return false;
    vistos.add(k);
    return true;
  });
}

const ehComida = (e) => Array.isArray(e.dados?.itens) && e.dados.itens.some((v) => v === 'fruta' || v === 'refeicao');

/** Registros que contam: fruta ou refeição (os antigos já passaram pelo migrar da alimentação). */
const registrosDeComida = (ctx) => ctx.doTipo('alimentacao').filter((e) => ehComida(e) || String(e.dados?.alimentos || '').trim());

/** Nomes escritos em "Outros alimentos" em qualquer registro (fora os que o dicionário já conhece). */
export function aprendidosDe(eventos) {
  const vistos = new Map();
  for (const e of eventos) {
    for (const nome of lerOutros(e.dados?.alimentos)) {
      const k = normalizar(nome);
      if (!NOMES.has(k) && !vistos.has(k)) vistos.set(k, nome);
    }
  }
  return [...vistos.values()];
}

// Na primeira semana de registros de alimentação, o que aparece não é "primeira vez": ele já comia antes de a
// família começar a usar o app (doInicio). Quem começa a registrar o leite desde o nascimento não perde nada.
const SEMANA = 7 * 24 * 60 * 60 * 1000;

/**
 * Tudo o que já provou (só registros até agora). Guardado enquanto os registros são os mesmos (ctx.eventos só muda
 * quando os dados mudam) e nenhum registro de comida "do futuro" passou a contar:
 * { lista: [{ nome, primeira, ultima, vezes, doInicio }] (a primeira vez mais recente primeiro),
 *   porEvento: Map(id → { t, alimentos, novos }), aprendidos }.
 */
const cache = new WeakMap();
export function comidas(ctx) {
  const registros = registrosDeComida(ctx).filter((e) => e.t <= ctx.agora);
  const guardado = cache.get(ctx.eventos);
  if (guardado && guardado.n === registros.length) return guardado.r;
  const inicio = ctx.doTipo('alimentacao')[0]?.t ?? Infinity;
  const aprendidos = aprendidosDe(registros);
  const porNome = new Map();
  const porEvento = new Map();
  for (const e of registros) {
    const alimentos = alimentosDe(e.dados, aprendidos);
    const novos = [];
    for (const nome of alimentos) {
      const k = normalizar(nome);
      const item = porNome.get(k);
      if (item) { item.ultima = e.t; item.vezes += 1; continue; }
      const doInicio = e.t < inicio + SEMANA;
      porNome.set(k, { nome, primeira: e.t, ultima: e.t, vezes: 1, doInicio });
      if (!doInicio) novos.push(nome);
    }
    porEvento.set(e.id, { t: e.t, alimentos, novos });
  }
  const r = { lista: [...porNome.values()].sort((a, b) => b.primeira - a.primeira), porEvento, aprendidos };
  cache.set(ctx.eventos, { n: registros.length, r });
  return r;
}

/** Primeiras vezes entre inicio e fim: [{ nome, t }], em ordem de data. */
export function novidadesEntre(ctx, inicio, fim) {
  return comidas(ctx).lista.filter((c) => !c.doInicio && c.primeira >= inicio && c.primeira <= fim)
    .map((c) => ({ nome: c.nome, t: c.primeira }))
    .sort((a, b) => a.t - b.t);
}

/** Para o formulário: alimentos reconhecidos e quais seriam a primeira vez (fora o próprio registro, se editando). */
export function previa(ctx, horario, dados, editandoId = '') {
  const { porEvento, aprendidos } = comidas(ctx);
  const alimentos = alimentosDe(dados, aprendidos);
  const antes = new Set();
  for (const [id, info] of porEvento) {
    if (id === editandoId || info.t >= horario) continue;
    for (const nome of info.alimentos) antes.add(normalizar(nome));
  }
  const inicio = ctx.doTipo('alimentacao')[0]?.t ?? Infinity;
  const novos = horario < inicio + SEMANA ? [] : alimentos.filter((n) => !antes.has(normalizar(n)));
  return { alimentos, novos };
}

/** Lista curta: "ovo, morango e quiabo". */
export function juntar(nomes) {
  if (nomes.length <= 1) return nomes.join('');
  return `${nomes.slice(0, -1).join(', ')} e ${nomes.at(-1)}`;
}

/** Medalha Explorador (é do bebê, não de quem registra): marcas de 10, 25, 50 e 100 alimentos diferentes. */
export const MARCAS_EXPLORADOR = [10, 25, 50, 100];

/** Marcas já alcançadas: [{ n, t }] (t = dia da primeira vez do n-ésimo alimento). */
export function explorador(ctx) {
  const ordem = [...comidas(ctx).lista].sort((a, b) => a.primeira - b.primeira);
  return MARCAS_EXPLORADOR.filter((n) => ordem.length >= n).map((n) => ({ n, t: ordem[n - 1].primeira }));
}

/** "10 de 25 para a próxima medalha" ou o total, para o cartão. */
export function textoExplorador(total) {
  const proxima = MARCAS_EXPLORADOR.find((n) => n > total);
  return proxima ? `faltam ${proxima - total} para ${proxima}` : `${total} alimentos!`;
}

/** Linha do cartão Comidas no Resumo. */
export function textoCartao(ctx) {
  const { lista } = comidas(ctx);
  if (!lista.length) return 'O que ele já provou: escreva em "O que comeu" ao registrar fruta ou refeição';
  const ultimo = lista[0];
  return `${lista.length} ${lista.length === 1 ? 'alimento' : 'alimentos diferentes'} · último novo: ${ultimo.nome} (${fmtData(ultimo.primeira)})`;
}
