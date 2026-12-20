// Casos de teste das regras. Rodam no navegador (regras.test.html) e no Node (node tests/rodar.mjs).
import {
  resolverEventos, resolverPlanos, criarContexto, montarAgenda, escolherProximo,
  statusPlano, isoSP, deDataHoraSP, fmtHora, contarEmJanela, horaDepois,
  mediana, ritmoSono, preverSono, ritmoLeite, preverLeite, textoHoraDecimal,
  lerBotoesInicio, aplicarBotoesInicio, textoBotoesInicio, idadeTexto, organizarFaixa, fmtDuracaoCurta
} from '../js/regras.js';
import { montarTipos } from '../js/tipos/index.js';
import { lerRemedios } from '../js/tipos/remedio.js';
import { descreverAjuste } from '../js/tipos/ajuste.js';
import { lerTextoAlimentacao } from '../js/tipos/alimentacao.js';
import { montarRelatorio, graficoTemperatura, diaCurto, padraoDoses, textoPadrao } from '../js/relatorio.js';
import { paginar, alturaPedaco } from '../js/imagem-relatorio.js';
import { papel, porcentagens, montarPlacar } from '../js/familia.js';
import { diaCompleto, metaSemana, conquistasPorPessoa, medalhasNovas, mesesHoje, textoMeses, diaDoMes, linhaDoTempo, retrospectiva, mesAnterior } from '../js/conquistas.js';
import { fmtPeso, fmtCm, textoDiferencas, serie, lembreteTylenol } from '../js/tipos/medidas.js';
import { pendentes, avisosVacina, nomePendente } from '../js/tipos/vacina.js';
import { alimentosDe, lerOutros, comidas, novidadesEntre, previa, explorador, juntar } from '../js/comidas.js';
import { TEMAS, temaDoDia, temaEmUso, cssDoTema, PADRAO, AUTOMATICO, escolhaValida } from '../js/temas.js';
import { noites, sonoPorHoraDeDormir, banhoAteDormir, semanaForaDoPadrao, tendencias, insights } from '../js/insights.js';
import { diasParaMedia, numerosDoDia, resumoPeriodo, blocosResumo, comparar, seriesRelatorio, maiorSemCoco } from '../js/resumo.js';

// A antiga Amoxicilina do código é hoje um remédio cadastrado de horários fixos com o tipo antigo (fase 29).
// Nos testes ela está ativa, para servir de exemplo de remédio com plano.
const AMOX_ATIVA = JSON.stringify([{ id: 'amoxicilina', tipo: 'amoxicilina', nome: 'Amoxicilina', modo: 'fixo', minimoH: 1, ativo: true }]);
const TIPOS = montarTipos({ remedios: AMOX_ATIVA }).mapa;

export function igual(obtido, esperado, msg = '') {
  const a = JSON.stringify(obtido), b = JSON.stringify(esperado);
  if (a !== b) throw new Error(`${msg}\n  esperado: ${b}\n  obtido:   ${a}`);
}
export function verdade(v, msg) { if (!v) throw new Error(msg || 'esperava verdadeiro'); }

/** grupo(nome) abre uma seção; teste(nome, fn) roda um caso. */
export function casos({ grupo, teste }) {
  // ---- dados de teste (fictícios) ----
  const T = (dia, hora) => `2026-10-${dia}T${hora}:00-03:00`;
  const t = (dia, hora) => Date.parse(T(dia, hora));
  let seq = 0;
  const linha = (tipo, horario, dados = {}, extra = {}) => ({
    id: extra.id || `ev-${++seq}`,
    tipo,
    horario,
    dados: JSON.stringify(dados),
    quem: 'Teste',
    criado_em: extra.criado_em || T('25', '00:00'),
    apagado: extra.apagado ? 'true' : 'false',
    substitui_id: extra.substitui_id || '',
    schema_version: extra.schema_version ?? '1'
  });
  const PLANO_AMOX = [
    T('25', '01:30'), T('25', '12:30'), T('25', '23:30'), T('26', '10:30'), T('26', '21:30'),
    T('27', '09:00'), T('27', '21:00'), T('28', '09:00'), T('28', '21:00'), T('29', '09:00'),
    T('29', '21:00'), T('30', '09:00'), T('30', '21:00'), T('31', '09:00')
  ];
  const planoLinha = (horarios, extra = {}) => ({
    id: extra.id || `pl-${++seq}`, tipo: extra.tipo || 'amoxicilina', horarios: JSON.stringify(horarios),
    ativo: extra.ativo === false ? 'false' : 'true', criado_em: extra.criado_em || T('24', '20:00')
  });

  function montar(linhas, agora, config = {}, planos = [planoLinha(PLANO_AMOX)]) {
    return criarContexto({
      eventos: resolverEventos(linhas, TIPOS),
      planos: resolverPlanos(planos),
      config,
      agora,
      tipos: TIPOS
    });
  }

  const base = () => [
    linha('amoxicilina', T('25', '01:30')),
    linha('tylenol', T('25', '03:00')),
    linha('tylenol', T('25', '11:45')),
    linha('febre', T('25', '11:40'), { temperatura: null }),
    linha('alimentacao', T('25', '09:00')),
    linha('alimentacao', T('25', '12:25'))
  ];
  const tyl = TIPOS.tylenol.regras;
  const amox = TIPOS.amoxicilina.regras;
  const alim = TIPOS.alimentacao.regras;

  // ---------------------------------------------------------------------
  grupo('Tempo');
  teste('isoSP gera ISO com fuso -03:00', () => {
    igual(isoSP(t('25', '12:30')), '2026-10-25T12:30:00-03:00');
  });
  teste('deDataHoraSP lê dia + hora no fuso de São Paulo', () => {
    igual(deDataHoraSP('2026-10-25', '01:30'), t('25', '01:30'));
    igual(fmtHora(t('25', '23:05')), '23:05');
  });

  // ---------------------------------------------------------------------
  grupo('Tylenol — próximo liberado');
  teste('6h após a última dose: "Liberado a partir de 17:45"', () => {
    const ctx = montar(base(), t('25', '13:00'));
    igual(tyl.status(ctx).linhas[0], 'Liberado a partir de 17:45 (se febre ou dor)');
  });
  teste('Depois de 6h: "Liberado agora"', () => {
    const ctx = montar(base(), t('25', '17:45'));
    igual(tyl.status(ctx).linhas[0], 'Liberado agora (se febre ou dor)');
  });
  teste('Sem nenhuma dose: liberado agora', () => {
    const ctx = montar([], t('25', '13:00'));
    igual(tyl.status(ctx).linhas[0], 'Liberado agora (se febre ou dor)');
  });
  teste('Registrar antes de 6h pede confirmação', () => {
    const ctx = montar(base(), t('25', '13:00'), { tylenol_max_24h: '5' });
    const avisos = tyl.avisos(ctx, t('25', '14:00'), {}, '');
    verdade(avisos.some((a) => a.confirmar && a.texto.includes('17:45')), JSON.stringify(avisos));
  });
  teste('Tylenol nunca entra no card PRÓXIMO (só informativo)', () => {
    const ctx = montar(base(), t('25', '13:00'));
    const agenda = montarAgenda(ctx);
    const item = agenda.find((i) => i.tipo === 'tylenol');
    verdade(item && item.informativo, 'esperava item informativo');
    const { principal, depois } = escolherProximo(agenda);
    verdade(principal.tipo !== 'tylenol' && (!depois || depois.tipo !== 'tylenol'));
  });

  // ---------------------------------------------------------------------
  grupo('Tylenol — limite de 24h');
  teste('Limite vazio: pede para preencher conforme a bula', () => {
    const ctx = montar(base(), t('25', '13:00'), { tylenol_max_24h: '' });
    verdade(tyl.status(ctx).aviso);
    verdade(tyl.avisos(ctx, t('25', '18:00'), {}, '').some((a) => a.texto.includes('bula')));
  });
  teste('Abaixo do limite: mostra "2 de 4 doses em 24h"', () => {
    const ctx = montar(base(), t('25', '13:00'), { tylenol_max_24h: '4' });
    igual(tyl.status(ctx).linhas[1], '2 de 4 doses em 24h');
  });
  teste('Limite atingido: alerta e confirmação obrigatória', () => {
    const ctx = montar(base(), t('25', '18:00'), { tylenol_max_24h: '2' });
    verdade(tyl.status(ctx).alerta, 'status deveria alertar');
    const avisos = tyl.avisos(ctx, t('25', '18:00'), {}, '');
    verdade(avisos.some((a) => a.confirmar && a.texto.startsWith('Limite atingido')), JSON.stringify(avisos));
  });
  teste('Janela de 24h é móvel (dose das 03:00 sai no dia seguinte)', () => {
    const ctx = montar(base(), t('26', '04:00'), { tylenol_max_24h: '2' });
    igual(contarEmJanela(ctx.doTipo('tylenol'), t('26', '04:00'), 24), 1);
    verdade(!tyl.avisos(ctx, t('26', '04:00'), {}, '').some((a) => a.texto.startsWith('Limite')));
  });
  teste('Ao editar, a própria dose não conta no limite', () => {
    const linhas = base();
    const ctx = montar(linhas, t('25', '12:00'), { tylenol_max_24h: '2' });
    const editando = linhas[2].id;
    verdade(!tyl.avisos(ctx, t('25', '11:50'), {}, editando).some((a) => a.texto.startsWith('Limite')));
  });

  teste('Dose da receita em Ajustes já vem preenchida no registro', () => {
    igual(TIPOS.tylenol.padroes(montar([], t('25', '13:00'), { tylenol_dose_ml: '1.25' })), { dose: '1,25 mL' });
    igual(TIPOS.tylenol.padroes(montar([], t('25', '13:00'), {})), {});
  });

  // ---------------------------------------------------------------------
  grupo('Tylenol — remédio em uso (Tylenol Bebê ou gotas)');
  const configDois = { tylenol_dose_ml: '1.2', tylenol_dose_gotas: '7', tylenol_max_24h: '5' };
  teste('Sem escolha: Tylenol Bebê, dose em mL e lembrete da seringa', () => {
    const ctx = montar([], t('25', '13:00'), configDois);
    igual(TIPOS.tylenol.padroes(ctx), { dose: '1,2 mL' });
    verdade(TIPOS.tylenol.lembrete(ctx).includes('seringa dosadora'));
    verdade(TIPOS.tylenol.lembrete(ctx).startsWith('Só se tiver febre (a partir de 37,8 °C) ou dor'));
  });
  teste('Gotas: dose em gotas e lembrete do conta-gotas', () => {
    const ctx = montar([], t('25', '13:00'), { ...configDois, tylenol_apresentacao: 'gotas' });
    igual(TIPOS.tylenol.padroes(ctx), { dose: '7 gotas' });
    verdade(TIPOS.tylenol.lembrete(ctx).includes('conta-gotas'));
  });
  teste('Dose na unidade do outro remédio pede confirmação', () => {
    const susp = montar([], t('25', '13:00'), configDois);
    verdade(tyl.avisos(susp, t('25', '13:00'), { dose: '7 gotas' }, '').some((a) => a.confirmar && a.texto.includes('em gotas')));
    igual(tyl.avisos(susp, t('25', '13:00'), { dose: '1,2 mL' }, ''), []);
    const gotas = montar([], t('25', '13:00'), { ...configDois, tylenol_apresentacao: 'gotas' });
    verdade(tyl.avisos(gotas, t('25', '13:00'), { dose: '1,2ml' }, '').some((a) => a.confirmar && a.texto.includes('em mL')));
    igual(tyl.avisos(gotas, t('25', '13:00'), { dose: '7 gotas' }, ''), []);
  });

  // ---------------------------------------------------------------------
  grupo('Tylenol — depois de registrar');
  teste('Depois de registrar, sugere alimentar em 20–30 min', () => {
    const ctx = montar(base(), t('25', '18:00'));
    igual(tyl.aposRegistrar(ctx, t('25', '18:00')), 'Ofereça alimento entre 18:20 e 18:30.');
  });

  // ---------------------------------------------------------------------
  grupo('Remédio de horários fixos (a antiga Amoxicilina) — contador e atraso');
  teste('Contador "1 de 14 doses" e próxima 12:30', () => {
    const ctx = montar(base(), t('25', '10:00'));
    igual(amox.status(ctx).linhas, ['1 de 14 doses', 'Próxima 12:30']);
  });
  teste('Até 30 min depois do horário: ainda não é atraso', () => {
    const s = statusPlano(PLANO_AMOX.map(Date.parse), resolverEventos(base(), TIPOS).filter((e) => e.tipo === 'amoxicilina'), t('25', '13:00'));
    verdade(!s.atrasada, 'não deveria estar atrasada');
  });
  teste('Mais de 30 min sem registro: alerta de atraso', () => {
    const ctx = montar(base(), t('25', '13:05'));
    const st = amox.status(ctx);
    verdade(st.alerta, 'deveria alertar');
    igual(st.linhas[1], 'Atrasada há 35 min');
    const { principal } = escolherProximo(montarAgenda(ctx));
    igual([principal.tipo, principal.alerta], ['amoxicilina', true]);
  });
  teste('Dose atrasada não recalcula os próximos horários', () => {
    const linhas = [...base(), linha('amoxicilina', T('25', '14:10'))];
    const ctx = montar(linhas, t('25', '14:15'));
    const s = statusPlano(ctx.plano('amoxicilina').horarios, ctx.doTipo('amoxicilina'), ctx.agora);
    igual(s.feitas, 2);
    igual(s.proxima.t, t('25', '23:30'));
  });
  teste('Dose não registrada fica para trás e a seguinte vira a próxima', () => {
    const ctx = montar(base(), t('25', '19:00'));
    const s = statusPlano(ctx.plano('amoxicilina').horarios, ctx.doTipo('amoxicilina'), ctx.agora);
    igual([s.feitas, s.perdidas, s.proxima.numero], [1, 1, 3]);
  });
  teste('Tratamento completo: 14 de 14', () => {
    const linhas = PLANO_AMOX.map((h) => linha('amoxicilina', h));
    const ctx = montar(linhas, t('31', '12:00'));
    igual(amox.status(ctx).linhas, ['14 de 14 doses', 'Tratamento concluído']);
  });

  grupo('Amoxicilina: de remédio do código a remédio cadastrado');
  teste('Sem cadastro, aparece como cadastrado encerrado, com a dose que estava em Ajustes e o tipo antigo', () => {
    const r = lerRemedios({ amoxicilina_dose_ml: '2.5' }).find((x) => x.tipo === 'amoxicilina');
    igual([r.id, r.nome, r.dose, r.modo, r.ativo, r.minimoH], ['amoxicilina', 'Amoxicilina', '2,5 mL', 'fixo', false, 1]);
    const { mapa, visiveis } = montarTipos({ amoxicilina_dose_ml: '2.5' });
    igual(mapa.amoxicilina.padroes(), { dose: '2,5 mL' });
    verdade(!visiveis.some((tp) => tp.id === 'amoxicilina'), 'encerrada não tem botão');
  });
  teste('Já salva na lista: não duplica', () => {
    igual(lerRemedios({ remedios: AMOX_ATIVA }).filter((x) => x.tipo === 'amoxicilina').length, 1);
  });
  teste('As doses antigas continuam dela', () => {
    const ctx = montar(base(), t('25', '10:00'));
    igual(ctx.doTipo('amoxicilina').length, 1);
  });
  teste('Dose a menos de 1 hora da anterior pede confirmação', () => {
    const ctx = montar(base(), t('25', '03:00'), {}, []);
    verdade(amox.avisos(ctx, t('25', '02:20'), {}, '').some((a) => a.confirmar && a.texto.includes('01:30')));
    igual(amox.avisos(ctx, t('25', '02:31'), {}, ''), []);
  });

  // ---------------------------------------------------------------------
  grupo('Alimentação');
  teste('Próxima = 3h após a última', () => {
    const ctx = montar(base(), t('25', '13:00'));
    igual(alim.proximos(ctx)[0].t, t('25', '15:25'));
  });
  teste('Tylenol nos últimos 30 min: "20–30 min após o Tylenol"', () => {
    const linhas = [...base(), linha('tylenol', T('25', '18:00'))];
    const ctx = montar(linhas, t('25', '18:10'));
    const item = alim.proximos(ctx)[0];
    igual(item.t, t('25', '18:20'));
    verdade(item.detalhe.startsWith('20–30 min após o Tylenol'), item.detalhe);
  });
  teste('Tylenol há mais de 30 min: volta para as 3h', () => {
    const linhas = [...base(), linha('tylenol', T('25', '18:00'))];
    const ctx = montar(linhas, t('25', '18:40'));
    igual(alim.proximos(ctx)[0].t, t('25', '15:25'));
  });

  // ---------------------------------------------------------------------
  grupo('Alimentação: leite, fruta e refeição');
  const al = (h, dados, extra = {}) => linha('alimentacao', T('25', h), dados, { schema_version: '2', ...extra });
  teste('Textos antigos viram itens e mL (só na leitura)', () => {
    igual(lerTextoAlimentacao('180ml'), { itens: ['leite'], ml: 180, resto: '' });
    igual(lerTextoAlimentacao('150 ml de leite'), { itens: ['leite'], ml: 150, resto: '' });
    igual(lerTextoAlimentacao('Banana e 120ml'), { itens: ['leite', 'fruta'], ml: 120, resto: 'Banana' });
    igual(lerTextoAlimentacao('80ml de sopa e 90ml de leite'), { itens: ['leite', 'refeicao'], ml: 90, resto: '80ml de sopa' });
    igual(lerTextoAlimentacao('Sopa de legumes 100ml').itens, ['refeicao'], 'sopa com mL não é leite');
    igual(lerTextoAlimentacao('Meia banana e ameixa').itens, ['fruta']);
    igual(lerTextoAlimentacao('mamou bem').itens, []);
  });
  teste('Registro antigo com a refeição na observação não vira leite', () => {
    const velho = linha('alimentacao', T('25', '13:00'), { quantidade: '80ml', observacao: 'Sopinha' });
    const [e] = resolverEventos([velho], TIPOS);
    igual([e.dados.itens, e.dados.ml, e.dados.quantidade], [['refeicao'], undefined, '80ml']);
  });
  teste('Resumo do registro e do dia: mL de leite, refeições e frutas', () => {
    const linhas = [al('07:00', { itens: ['leite'], ml: 180 }), al('09:00', { itens: ['fruta', 'leite'], ml: 120, quantidade: 'Banana' }),
      al('12:00', { itens: ['refeicao'], quantidade: '2 cubos de feijão' })];
    const ctx = montar(linhas, t('25', '13:00'));
    igual(TIPOS.alimentacao.resumo({ itens: ['leite', 'fruta'], ml: 120, quantidade: 'Banana' }).texto, 'Leite 120 mL · Banana');
    igual(TIPOS.alimentacao.resumo({ itens: ['refeicao'] }).texto, 'Refeição');
    igual(TIPOS.alimentacao.resumoDia(ctx, '2026-10-25'), { valor: '300 mL de leite', detalhe: '2 mamadeiras · 1 refeição · 1 fruta' });
  });
  teste('Próximo leite: 3h após o último leite; fruta não muda', () => {
    const ctx = montar([al('09:00', { itens: ['leite'], ml: 180 }), al('10:30', { itens: ['fruta'], quantidade: 'Banana' })], t('25', '11:00'));
    const p = alim.proximos(ctx)[0];
    igual([p.titulo, p.t], ['Leite', t('25', '12:00')]);
    // O botão mostra o total do dia; o próximo leite fica no card PRÓXIMO (fase 20).
    igual(alim.status(ctx).linhas, ['Leite 09:00 · 180 mL', 'Hoje: 180 mL · 1 mamadeira', 'Fruta 10:30']);
  });
  teste('Depois de uma refeição, o próximo leite fica para 1h depois dela (se isso for mais tarde)', () => {
    const ctx = montar([al('09:00', { itens: ['leite'], ml: 180 }), al('11:40', { itens: ['refeicao'] })], t('25', '12:00'));
    const p = alim.proximos(ctx)[0];
    igual([p.t, p.detalhe], [t('25', '12:40'), '1h após a refeição (11:40)']);
  });
  teste('Leite marcado sem mL: só avisa, sem bloquear', () => {
    const ctx = montar([], t('25', '12:00'));
    const avisos = alim.avisos(ctx, t('25', '12:00'), { itens: ['leite'], ml: null });
    verdade(avisos.length === 1 && !avisos[0].confirmar);
  });

  // ---------------------------------------------------------------------
  grupo('Ritmo e previsões (últimos 14 dias)');
  const N = (dia, hora) => Date.parse(`2026-11-${String(dia).padStart(2, '0')}T${hora}:00-03:00`);
  // Rotina fictícia, igual todo dia: acorda 07:00; cochilos 09:00–10:30, 12:30–14:00, 16:30–17:30; dorme 21:00.
  const sonosFicticios = [];
  for (let d = 5; d <= 20; d++) {
    sonosFicticios.push({ t: N(d, '09:00'), fim: N(d, '10:30') }, { t: N(d, '12:30'), fim: N(d, '14:00') },
      { t: N(d, '16:30'), fim: N(d, '17:30') }, { t: N(d, '21:00'), fim: N(d + 1, '07:00') });
  }
  const periodo = [N(7, '12:00'), N(21, '12:00')];
  teste('Tempo acordado típico por faixa do dia, hora de dormir e de acordar, cochilos', () => {
    const r = ritmoSono(sonosFicticios, ...periodo);
    igual(r.janelas, [null, 120, 120, 150, 210, null]);
    igual([textoHoraDecimal(r.dormir), textoHoraDecimal(r.acordar), r.cochilosPorDia, r.duracaoCochilo], ['21:00', '07:00', 3, 90]);
  });
  teste('Previsão: próximo cochilo pela faixa; à tarde, perto da hora de dormir, prevê a noite', () => {
    const r = ritmoSono(sonosFicticios, ...periodo);
    const p1 = preverSono(r, N(21, '10:30'));
    igual([p1.t, p1.noite, p1.minutos], [N(21, '12:30'), false, 120]);
    const p2 = preverSono(r, N(21, '17:30'));
    igual([p2.t, p2.noite], [N(21, '21:00'), true]);
  });
  teste('Poucos registros: sem previsão (e o app não inventa)', () => {
    const r = ritmoSono(sonosFicticios.slice(0, 3), ...periodo);
    igual([r.geral, r.dormir, preverSono(r, N(21, '10:30'))], [null, null, null]);
  });
  teste('Janela acima de 6h é ignorada (sono que não foi registrado)', () => {
    const comBuraco = [...sonosFicticios.filter((s) => s.t !== N(15, '12:30') && s.t !== N(15, '16:30'))];
    igual(ritmoSono(comBuraco, ...periodo).janelas[3], 150);
  });
  teste('Leite: intervalo típico por faixa do dia; refeição empurra pelo tempo típico até o leite', () => {
    const leites = [];
    const refeicoes = [];
    for (let d = 5; d <= 20; d++) {
      ['07:00', '10:30', '14:00', '17:30', '21:00'].forEach((h) => leites.push({ t: N(d, h), ml: 180 }));
      refeicoes.push(N(d, '12:00')); // leite seguinte às 14:00 → 2h depois
    }
    const r = ritmoLeite(leites, refeicoes, ...periodo);
    // 17:30 cai na faixa 14–18h (junto com 14:00); 18–21h fica sem dados.
    igual([r.faixas.slice(0, 4), r.aposRefeicao, r.porDia, r.mlPorDia], [[210, 210, 210, null], 120, 5, 900]);
    igual(preverLeite(r, N(21, '07:00')), { t: N(21, '10:30'), minutos: 210, porRefeicao: false });
    igual(preverLeite(r, N(21, '10:30'), N(21, '12:30')), { t: N(21, '14:30'), minutos: 210, porRefeicao: true });
  });
  teste('Sono no card: previsão sem "Atrasado"; passada a hora fica "já passou" e sai depois de 6h', () => {
    const linhas = sonosFicticios.filter((s) => s.t < N(21, '00:00')).map((s, i) =>
      linha('sono', isoSP(s.t), { fim: isoSP(s.fim) }, { id: `s${i}`, schema_version: '2' }));
    linhas.push(linha('sono', isoSP(N(21, '09:00')), { fim: isoSP(N(21, '10:30')) }, { id: 'hoje', schema_version: '2' }));
    const ctxEm = (agora) => criarContexto({ eventos: resolverEventos(linhas, TIPOS), planos: {}, config: {}, agora, tipos: TIPOS });
    const [item] = TIPOS.sono.regras.proximos(ctxEm(N(21, '11:00')));
    igual([item.t, item.previsao, !!item.alerta], [N(21, '12:30'), true, false]);
    verdade(TIPOS.sono.regras.status(ctxEm(N(21, '11:00'))).linhas.includes('Próximo sono ~12:30'));
    const passou = TIPOS.sono.regras.proximos(ctxEm(N(21, '13:40')));
    igual([passou.length, !!passou[0].alerta], [1, false], 'passou da hora: continua, sem vermelho');
    verdade(TIPOS.sono.regras.status(ctxEm(N(21, '13:40'))).linhas.includes('Próximo sono ~12:30 · já passou'));
    igual(TIPOS.sono.regras.proximos(ctxEm(N(21, '19:00'))), [], 'depois de 6h sai');
  });
  teste('Mediana', () => {
    igual([mediana([3, 1, 2]), mediana([4, 1, 3, 2]), mediana([])], [2, 2.5, null]);
  });

  // ---------------------------------------------------------------------
  grupo('Edição e exclusão via substitui_id');
  teste('Edição substitui o original', () => {
    const a = linha('alimentacao', T('25', '09:00'), {}, { id: 'A' });
    const b = linha('alimentacao', T('25', '09:15'), { quantidade: '90 ml' }, { id: 'B', substitui_id: 'A', criado_em: T('25', '10:00') });
    const r = resolverEventos([a, b], TIPOS);
    igual(r.length, 1);
    // (registro antigo: o texto "90 ml" é lido como leite de 90 mL)
    igual([r[0].id, r[0].horario, r[0].dados.itens, r[0].dados.ml], ['B', T('25', '09:15'), ['leite'], 90]);
  });
  teste('Edição de uma edição (cadeia) mostra só a última', () => {
    const a = linha('febre', T('25', '09:00'), { temperatura: 38 }, { id: 'A' });
    const b = linha('febre', T('25', '09:00'), { temperatura: 38.4 }, { id: 'B', substitui_id: 'A' });
    const c = linha('febre', T('25', '09:00'), { temperatura: 38.6 }, { id: 'C', substitui_id: 'B' });
    const r = resolverEventos([c, a, b], TIPOS);
    igual(r.map((e) => [e.id, e.dados.temperatura]), [['C', 38.6]]);
  });
  teste('Exclusão (apagado=true) remove o evento', () => {
    const a = linha('tylenol', T('25', '09:00'), {}, { id: 'A' });
    const b = linha('tylenol', T('25', '09:30'), {}, { id: 'B', substitui_id: 'A' });
    const c = linha('tylenol', T('25', '09:30'), {}, { id: 'C', substitui_id: 'B', apagado: true });
    const outro = linha('tylenol', T('25', '15:00'), {}, { id: 'D' });
    igual(resolverEventos([a, b, c, outro], TIPOS).map((e) => e.id), ['D']);
  });
  teste('Duas edições ao mesmo tempo: vale a criada por último', () => {
    const a = linha('alimentacao', T('25', '09:00'), {}, { id: 'A' });
    const b1 = linha('alimentacao', T('25', '09:10'), {}, { id: 'B1', substitui_id: 'A', criado_em: T('25', '10:00') });
    const b2 = linha('alimentacao', T('25', '09:20'), {}, { id: 'B2', substitui_id: 'A', criado_em: T('25', '10:01') });
    igual(resolverEventos([a, b2, b1], TIPOS).map((e) => e.id), ['B2']);
  });
  teste('Desfazer exclusão: linha nova sobre a exclusão traz o registro de volta', () => {
    const a = linha('fralda', T('25', '09:00'), { conteudo: 'Xixi' }, { id: 'A' });
    const del = linha('fralda', T('25', '09:00'), { conteudo: 'Xixi' }, { id: 'D', substitui_id: 'A', apagado: true, criado_em: T('25', '09:01') });
    const volta = linha('fralda', T('25', '09:00'), { conteudo: 'Xixi' }, { id: 'V', substitui_id: 'D', criado_em: T('25', '09:02') });
    igual(resolverEventos([a, del], TIPOS).length, 0);
    igual(resolverEventos([a, del, volta], TIPOS).map((e) => [e.id, e.dados.conteudo]), [['V', 'Xixi']]);
  });
  teste('Desfazer despertar: sono volta a ficar sem horário de acordar', () => {
    const a = linha('sono', T('25', '13:00'), {}, { id: 'A' });
    const acordou = linha('sono', T('25', '13:00'), { fim: T('25', '14:00') }, { id: 'B', substitui_id: 'A', criado_em: T('25', '14:00') });
    const volta = linha('sono', T('25', '13:00'), { fim: '' }, { id: 'C', substitui_id: 'B', criado_em: T('25', '14:01') });
    const ctx = montar([a, acordou, volta], t('25', '14:02'));
    igual(TIPOS.sono.regras.status(ctx).linhas[0], 'Dormindo há 1h 02min');
  });
  teste('Edição que perdeu o original (linha ausente) ainda aparece uma vez', () => {
    const b = linha('alimentacao', T('25', '09:10'), {}, { id: 'B', substitui_id: 'SUMIU' });
    igual(resolverEventos([b], TIPOS).map((e) => e.id), ['B']);
  });

  // ---------------------------------------------------------------------
  grupo('schema_version antigo');
  teste('schema_version vazio + "temp" em texto vira temperatura numérica', () => {
    const velho = linha('febre', T('25', '08:00'), { temp: '38,2' }, { schema_version: '' });
    const [e] = resolverEventos([velho], TIPOS);
    igual([e.schema_version, e.dados.temperatura, 'temp' in e.dados], [0, 38.2, false]);
  });
  teste('"dados" como texto solto vira observação', () => {
    const velho = { ...linha('alimentacao', T('25', '08:00')), dados: 'mamou bem', schema_version: '' };
    const [e] = resolverEventos([velho], TIPOS);
    igual(e.dados, { observacao: 'mamou bem' });
  });
  teste('"dados" vazio vira objeto vazio', () => {
    const velho = { ...linha('tylenol', T('25', '08:00')), dados: '', schema_version: '0' };
    igual(resolverEventos([velho], TIPOS)[0].dados, {});
  });
  teste('Versão atual não passa pela migração', () => {
    const atual = linha('febre', T('25', '08:00'), { temperatura: 37.5, temp: 'x' }, { schema_version: '2' });
    igual(resolverEventos([atual], TIPOS)[0].dados, { temperatura: 37.5, temp: 'x' });
  });
  teste('Tipo desconhecido (de versão futura) não quebra a leitura', () => {
    const futuro = linha('tipo_do_futuro', T('25', '08:00'), { duracao: 90 }, { schema_version: '2' });
    igual(resolverEventos([futuro], TIPOS)[0].dados, { duracao: 90 });
  });

  // ---------------------------------------------------------------------
  grupo('Sono');
  const sono = TIPOS.sono;
  teste('horaDepois passa da meia-noite quando o horário é menor', () => {
    igual(horaDepois(t('25', '22:30'), '06:15'), t('26', '06:15'));
    igual(horaDepois(t('25', '13:00'), '14:40'), t('25', '14:40'));
  });
  teste('Sono sem horário de acordar: "Dormindo há 40 min" e o botão marca o despertar', () => {
    const linhas = [linha('sono', T('25', '13:00'), {}, { id: 'S1' })];
    const ctx = montar(linhas, t('25', '13:40'));
    const st = sono.regras.status(ctx);
    igual([st.linhas[0], st.ativo], ['Dormindo há 40 min', true]);
    const como = sono.regras.registrarComo(ctx);
    igual([como.editarId, como.dados.fim], ['S1', isoSP(t('25', '13:40'))]);
  });
  teste('Depois de acordar: "Acordado há" e total do dia', () => {
    const linhas = [
      linha('sono', T('25', '09:00'), { fim: T('25', '10:30') }),
      linha('sono', T('25', '13:00'), { fim: T('25', '14:10') })
    ];
    const ctx = montar(linhas, t('25', '15:00'));
    igual(sono.regras.status(ctx).linhas, ['Acordado há 50 min', 'Hoje: 2h 40min de sono']);
    igual(sono.regras.registrarComo(ctx), null);
  });
  teste('Sono da noite é dividido entre os dois dias', () => {
    const linhas = [linha('sono', T('25', '21:00'), { fim: T('26', '06:00') })];
    const ctx = montar(linhas, t('26', '12:00'));
    igual(sono.resumoDia(ctx, '2026-10-25').valor, '3h');
    igual(sono.resumoDia(ctx, '2026-10-26').valor, '6h');
  });
  teste('Sono em andamento conta até agora no resumo do dia', () => {
    const linhas = [linha('sono', T('25', '13:00'))];
    const ctx = montar(linhas, t('25', '14:30'));
    igual(sono.resumoDia(ctx, '2026-10-25'), { valor: '1h 30min', detalhe: '1 sono' });
  });
  teste('Resumo no histórico mostra até quando e quanto durou', () => {
    const linhas = [linha('sono', T('25', '13:00'), { fim: T('25', '14:10') })];
    const ctx = montar(linhas, t('25', '15:00'));
    igual(sono.resumo(ctx.eventos[0].dados, ctx, ctx.eventos[0]).texto, 'Até 14:10 · 1h 10min');
  });
  teste('Sono de mais de 14h pede confirmação', () => {
    const ctx = montar([], t('26', '12:00'));
    const avisos = sono.regras.avisos(ctx, t('25', '20:00'), { fim: isoSP(t('26', '11:00')) }, '');
    verdade(avisos.some((a) => a.confirmar), JSON.stringify(avisos));
  });

  // ---------------------------------------------------------------------
  grupo('Fralda, banho e vacinas');
  teste('Fralda: contagem do dia e último cocô', () => {
    const linhas = [
      linha('fralda', T('24', '22:00'), { conteudo: 'Cocô' }),
      linha('fralda', T('25', '08:00'), { conteudo: 'Xixi' }),
      linha('fralda', T('25', '11:00'), { conteudo: 'Os dois' }),
      linha('fralda', T('25', '14:00'), { conteudo: 'Xixi' })
    ];
    const ctx = montar(linhas, t('25', '15:00'));
    igual(TIPOS.fralda.regras.status(ctx).linhas, ['Última 14:00 · Xixi', 'Hoje: 3 trocas', 'Último cocô 11:00']);
    igual(TIPOS.fralda.resumoDia(ctx, '2026-10-25'), { valor: '3 trocas', detalhe: '1 com cocô' });
    igual(TIPOS.fralda.resumoDia(ctx, '2026-10-23'), null);
  });
  teste('Banho: "Hoje às", "Ontem às" e "Há N dias"', () => {
    const b = TIPOS.banho.regras;
    const linhas = [linha('banho', T('25', '19:00'))];
    igual(b.status(montar(linhas, t('25', '20:00'))).linhas, ['Hoje às 19:00']);
    igual(b.status(montar(linhas, t('26', '08:00'))).linhas, ['Ontem às 19:00']);
    igual(b.status(montar(linhas, t('28', '08:00'))).linhas[0], 'Há 3 dias');
  });
  teste('Vacina: nome com dose e contagem', () => {
    const linhas = [
      linha('vacina', T('10', '09:00'), { vacina: 'Vacina A', dose: '1ª' }),
      linha('vacina', T('24', '10:00'), { vacina: 'Vacina B', dose: 'Reforço', local: 'coxa esquerda' })
    ];
    const ctx = montar(linhas, t('25', '12:00'));
    igual(TIPOS.vacina.regras.status(ctx).linhas, ['Vacina B · reforço', 'Última em 24/10 · 2 registradas']);
    igual(TIPOS.vacina.resumo(ctx.eventos[1].dados).texto, 'Vacina B · reforço · coxa esquerda');
  });

  // ---------------------------------------------------------------------
  grupo('Resumo do dia');
  teste('Febre: máxima do dia em destaque acima do limite', () => {
    const linhas = [
      linha('febre', T('25', '08:00'), { temperatura: 37.2 }),
      linha('febre', T('25', '12:00'), { temperatura: 38.4 })
    ];
    const ctx = montar(linhas, t('25', '13:00'));
    igual(TIPOS.febre.resumoDia(ctx, '2026-10-25'), { valor: '38,4 °C', detalhe: 'máxima · 2 medições', destaque: true });
  });
  teste('Amoxicilina, Tylenol e alimentação do dia', () => {
    const ctx = montar(base(), t('25', '13:00'));
    igual(TIPOS.amoxicilina.resumoDia(ctx, '2026-10-25'), { valor: '1 dose', detalhe: 'de 3 no plano' });
    igual(TIPOS.tylenol.resumoDia(ctx, '2026-10-25'), { valor: '2 doses', detalhe: '03:00, 11:45' });
    igual(TIPOS.alimentacao.resumoDia(ctx, '2026-10-25'), { valor: '2 vezes', detalhe: 'última 12:25' });
  });
  teste('Dia sem registros: nenhum tipo aparece', () => {
    const ctx = montar([], t('25', '13:00'), {}, []);
    igual(Object.values(TIPOS).map((tp) => tp.resumoDia?.(ctx, '2026-10-25') ?? null).filter(Boolean), []);
  });

  // ---------------------------------------------------------------------
  grupo('Remédios cadastrados em Ajustes');
  const remedios = (lista) => ({ remedios: JSON.stringify(lista) });
  const VIT = { id: 'vit', nome: 'Vitamina X', dose: '2 gotas', modo: 'intervalo', cadaH: 8, minimoH: 6, ativo: true };
  const XAR = { id: 'xar', nome: 'Xarope Y', dose: '3 mL', modo: 'se_precisar', minimoH: 4, maxDia: 3, ativo: true };
  const ANT = { id: 'ant', nome: 'Antibiótico Z', dose: '5 mL', modo: 'fixo', ativo: true };
  function montarComRemedios(config, linhas, agora, planos = []) {
    const { mapa } = montarTipos(config);
    return criarContexto({ eventos: resolverEventos(linhas, mapa), planos: resolverPlanos(planos), config, agora, tipos: mapa });
  }
  teste('Remédio cadastrado vira tipo com botão; encerrado sai da tela mas fica no mapa', () => {
    const { visiveis, mapa } = montarTipos(remedios([VIT, { ...XAR, ativo: false }]));
    verdade(visiveis.some((tp) => tp.id === 'remedio_vit'));
    verdade(!visiveis.some((tp) => tp.id === 'remedio_xar') && mapa.remedio_xar, 'encerrado fora da tela, mas no mapa');
    verdade(visiveis.some((tp) => tp.id === 'tylenol'));
  });
  teste('Config inválida ou vazia não quebra (só a Amoxicilina antiga, encerrada)', () => {
    const ids = (c) => lerRemedios(c).map((x) => x.id);
    igual(ids({ remedios: 'isso não é json' }), ['amoxicilina']);
    igual(ids({}), ['amoxicilina']);
    igual(ids(remedios([{ id: 'X Y', nome: 'id inválido' }, { id: 'ok', nome: '' }])), ['amoxicilina']);
  });
  teste('"A cada X horas": próxima = última + X e atraso depois de 30 min', () => {
    const cfg = remedios([VIT]);
    const linhas = [linha('remedio_vit', T('25', '08:00'), { dose: '2 gotas' })];
    const ctx = montarComRemedios(cfg, linhas, t('25', '12:00'));
    const r = ctx.tipos.remedio_vit.regras;
    igual(r.status(ctx).linhas, ['Última 08:00', 'Próxima 16:00']);
    igual(r.proximos(ctx)[0].t, t('25', '16:00'));
    const tarde = montarComRemedios(cfg, linhas, t('25', '16:40'));
    igual([r.status(tarde).linhas[1], r.status(tarde).alerta], ['Atrasada há 40 min', true]);
    const { principal } = escolherProximo(montarAgenda(tarde));
    igual(principal.tipo, 'remedio_vit');
  });
  teste('Intervalo mínimo e dose da receita já preenchida', () => {
    const cfg = remedios([VIT]);
    const ctx = montarComRemedios(cfg, [linha('remedio_vit', T('25', '08:00'))], t('25', '12:00'));
    const tipo = ctx.tipos.remedio_vit;
    igual(tipo.padroes(), { dose: '2 gotas' });
    verdade(tipo.regras.avisos(ctx, t('25', '12:00'), {}, '').some((a) => a.confirmar && a.texto.includes('14:00')));
    igual(tipo.regras.avisos(ctx, t('25', '14:00'), {}, ''), []);
  });
  teste('"Só se precisar": nunca vai para o card PRÓXIMO e respeita o máximo em 24h', () => {
    const cfg = remedios([XAR]);
    const linhas = ['01:00', '06:00', '11:00'].map((h) => linha('remedio_xar', T('25', h)));
    const ctx = montarComRemedios(cfg, linhas, t('25', '12:00'));
    const r = ctx.tipos.remedio_xar.regras;
    igual(r.status(ctx).linhas, ['Liberado a partir de 15:00', 'Limite atingido: 3 de 3 em 24h']);
    verdade(r.status(ctx).alerta);
    const agenda = montarAgenda(ctx);
    verdade(agenda.find((i) => i.tipo === 'remedio_xar').informativo);
    verdade(!escolherProximo(agenda).principal || escolherProximo(agenda).principal.tipo !== 'remedio_xar');
    verdade(r.avisos(ctx, t('25', '16:00'), {}, '').some((a) => a.confirmar && a.texto.startsWith('Limite')));
  });
  teste('"Horários fixos": usa o plano próprio (contador e atraso como a amoxicilina)', () => {
    const cfg = remedios([ANT]);
    const plano = planoLinha([T('25', '08:00'), T('25', '20:00'), T('26', '08:00')], { tipo: 'remedio_ant' });
    const ctx = montarComRemedios(cfg, [linha('remedio_ant', T('25', '08:05'))], t('25', '20:45'), [plano]);
    const r = ctx.tipos.remedio_ant.regras;
    verdade(r.usaPlano);
    igual([r.status(ctx).linhas, r.status(ctx).alerta], [['1 de 3 doses', 'Atrasada há 45 min'], true]);
    igual(r.infoRegistro(ctx, t('25', '20:45'), ''), 'Dose 2 de 3 · prevista 20:00');
    verdade(r.avisos(ctx, t('25', '08:30'), {}, '').some((a) => a.texto.startsWith('A dose 1 já foi registrada')));
  });
  teste('Remédio encerrado: some da agenda, mas as doses continuam no resumo do dia', () => {
    const cfg = remedios([{ ...VIT, ativo: false }]);
    const ctx = montarComRemedios(cfg, [linha('remedio_vit', T('25', '08:00'))], t('25', '12:00'));
    igual(montarAgenda(ctx).filter((i) => i.tipo === 'remedio_vit'), []);
    igual(ctx.tipos.remedio_vit.resumoDia(ctx, '2026-10-25'), { valor: '1 dose', detalhe: '08:00' });
  });
  const DIA = { id: 'adz', nome: 'Vitamina W', dose: '2 gotas', modo: 'diario', horaRef: '10:00', ativo: true };
  teste('"1 vez por dia": antes da hora mostra "ainda não" sem entrar no card PRÓXIMO', () => {
    const ctx = montarComRemedios(remedios([DIA]), [linha('remedio_adz', T('24', '08:30'))], t('25', '09:00'));
    const r = ctx.tipos.remedio_adz.regras;
    igual([r.status(ctx).linhas, !!r.status(ctx).aviso], [['Hoje: ainda não', 'Até 10:00'], false]);
    igual(r.proximos(ctx), []);
  });
  teste('"1 vez por dia": passou da hora sem dose, entra no card PRÓXIMO (sem "Atrasado")', () => {
    const ctx = montarComRemedios(remedios([DIA]), [], t('25', '10:20'));
    const r = ctx.tipos.remedio_adz.regras;
    igual([r.status(ctx).linhas, r.status(ctx).aviso], [['Hoje: ainda não', 'Costuma ser até 10:00'], true]);
    const { principal } = escolherProximo(montarAgenda(ctx));
    igual([principal.tipo, principal.t, !!principal.alerta], ['remedio_adz', t('25', '10:00'), false]);
  });
  teste('"1 vez por dia": dada hoje → ok, fora da agenda, e aviso se registrar de novo no mesmo dia', () => {
    const l = linha('remedio_adz', T('25', '08:19'));
    const ctx = montarComRemedios(remedios([DIA]), [l], t('25', '15:00'));
    const r = ctx.tipos.remedio_adz.regras;
    igual([r.status(ctx).linhas, r.status(ctx).ok], [['Hoje: dada às 08:19'], true]);
    igual(r.proximos(ctx), []);
    verdade(r.avisos(ctx, t('25', '15:00'), {}, '').some((a) => a.confirmar && a.texto.includes('08:19')));
    igual(r.avisos(ctx, t('25', '08:25'), {}, l.id), [], 'editando a própria dose');
    igual(r.avisos(ctx, t('26', '08:00'), {}, ''), [], 'outro dia');
  });
  teste('"1 vez por dia": hora de referência inválida vira 10:00', () => {
    igual(lerRemedios(remedios([{ ...DIA, horaRef: '25:99' }]))[0].horaRef, '10:00');
    igual(lerRemedios(remedios([{ ...DIA, horaRef: '09:30' }]))[0].horaRef, '09:30');
  });

  // ---------------------------------------------------------------------
  grupo('Tela inicial: rotina em primeiro lugar');
  teste('Febre antiga: sem bloco de medições e sem destaque; recente: com os dois', () => {
    const linhas = [linha('febre', T('25', '11:40'), { temperatura: 38.3 })];
    const ctxF = (agora) => criarContexto({ eventos: resolverEventos(linhas, TIPOS), planos: {}, config: {}, agora, tipos: TIPOS });
    const recente = ctxF(t('26', '09:00'));
    verdade(TIPOS.febre.painel(recente) && TIPOS.febre.regras.status(recente).alerta, 'no dia seguinte');
    igual(TIPOS.febre.regras.status(recente).linhas[1], 'Medida em 25/10 às 11:40');
    const antiga = ctxF(t('30', '09:00'));
    igual(TIPOS.febre.painel(antiga), null);
    verdade(!TIPOS.febre.regras.status(antiga).alerta, 'sem destaque depois de 3 dias');
    igual(TIPOS.febre.regras.status(ctxF(t('25', '12:00'))).linhas[1], 'Medida às 11:40');
  });
  teste('Só alimentação, sono, fralda e banho são botões grandes', () => {
    const { visiveis } = montarTipos(remedios([VIT]));
    igual(visiveis.filter((tp) => tp.rotina).map((tp) => tp.id), ['alimentacao', 'sono', 'fralda', 'banho']);
  });
  teste('Remédio de horários fixos sai depois do plano; sem plano continua (para lembrar de preencher)', () => {
    const cfg = remedios([ANT]);
    const plano = planoLinha([T('25', '08:00'), T('25', '20:00')], { tipo: 'remedio_ant' });
    igual(montarComRemedios(cfg, [], t('27', '12:00'), [plano]).tipos.remedio_ant.naInicio(montarComRemedios(cfg, [], t('27', '12:00'), [plano])), false);
    const c2 = montarComRemedios(cfg, [], t('25', '12:00'), [plano]);
    igual(c2.tipos.remedio_ant.naInicio(c2), true);
    const c3 = montarComRemedios(cfg, [], t('27', '12:00'));
    igual(c3.tipos.remedio_ant.naInicio(c3), true);
  });

  // ---------------------------------------------------------------------
  grupo('Histórico de ajustes');
  teste('Ajuste de config: rótulo e valores legíveis', () => {
    igual(descreverAjuste({ chave: 'config:febre_limite_c', antes: '37.8', depois: '38' }), { rotulo: 'Limite de febre', antes: '37,8 °C', depois: '38,0 °C' });
    igual(descreverAjuste({ chave: 'config:tylenol_dose_ml', antes: '1.2', depois: '1.25' }), { rotulo: 'Tylenol Bebê: dose', antes: '1,2 mL', depois: '1,25 mL' });
    igual(descreverAjuste({ chave: 'config:tylenol_apresentacao', antes: '', depois: 'gotas' }), { rotulo: 'Tylenol: remédio em uso', antes: '(vazio)', depois: 'Paracetamol gotas' });
    igual(descreverAjuste({ chave: 'config:amoxicilina_frasco_preparado', antes: '2026-10-20', depois: '2026-10-25' }).depois, '25/10/2026');
  });
  teste('Ajuste de remédio: adicionado, encerrado, reativado, excluído', () => {
    const r = { id: 'vit', nome: 'Vitamina X', dose: '2 gotas', modo: 'intervalo', cadaH: 8, ativo: true };
    const enc = { ...r, ativo: false };
    igual(descreverAjuste({ chave: 'remedio:vit', antes: '', depois: JSON.stringify(r) }),
      { rotulo: 'Remédio Vitamina X (adicionado)', acao: 'adicionado', antes: '(não existia)', depois: 'a cada 8h · 2 gotas' });
    igual(descreverAjuste({ chave: 'remedio:vit', antes: JSON.stringify(r), depois: JSON.stringify(enc) }).acao, 'encerrado');
    igual(descreverAjuste({ chave: 'remedio:vit', antes: JSON.stringify(enc), depois: JSON.stringify(r) }).acao, 'reativado');
    igual(descreverAjuste({ chave: 'remedio:vit', antes: JSON.stringify(r), depois: '' }).depois, '(excluído)');
    igual(descreverAjuste({ chave: 'remedio:vit', antes: JSON.stringify(r), depois: JSON.stringify({ ...r, cadaH: 12 }) }).depois, 'a cada 12h · 2 gotas');
  });
  teste('Ajuste de plano: quantidade e período, com o nome do remédio', () => {
    const d = descreverAjuste({ chave: 'plano:amoxicilina', antes: '', depois: JSON.stringify([T('25', '09:00'), T('25', '21:00'), T('26', '09:00')]) }, { amoxicilina: 'Amoxicilina' });
    igual(d, { rotulo: 'Plano de horários: Amoxicilina', antes: 'sem plano', depois: '3 horários, de 25/10 09:00 a 26/10 09:00' });
  });
  teste('Tipo "ajuste" lê da planilha, mas fica fora de botões, listas e agenda', () => {
    const { todos, visiveis, mapa } = montarTipos({});
    verdade(mapa.ajuste && mapa.ajuste.interno);
    verdade(!todos.includes(mapa.ajuste) && !visiveis.includes(mapa.ajuste));
    const linhas = [linha('ajuste', T('25', '10:00'), { chave: 'config:febre_limite_c', antes: '37.8', depois: '38' }), ...base()];
    const ctx = criarContexto({ eventos: resolverEventos(linhas, mapa), planos: {}, config: {}, agora: t('25', '13:00'), tipos: mapa });
    igual(ctx.doTipo('ajuste').length, 1);
    igual(montarAgenda(ctx).filter((i) => i.tipo === 'ajuste'), []);
  });

  // ---------------------------------------------------------------------
  grupo('Sono marcado nos dois celulares');
  const ctxSono = (linhas, agora) =>
    criarContexto({ eventos: resolverEventos(linhas, TIPOS), planos: {}, config: {}, agora, tipos: TIPOS });
  const regrasSono = TIPOS.sono.regras;
  teste('Sono iniciado há pouco (no outro celular): pede confirmação para iniciar outro', () => {
    const ctx = ctxSono([linha('sono', T('25', '14:02'), { fim: '' })], t('25', '14:10'));
    const avisos = regrasSono.avisos(ctx, t('25', '14:08'), { fim: '' }, '');
    verdade(avisos.some((a) => a.confirmar && a.texto.includes('14:02') && a.texto.includes('por Teste')), JSON.stringify(avisos));
  });
  teste('Sono aberto há muitas horas: só avisa, sem pedir confirmação', () => {
    const ctx = ctxSono([linha('sono', T('25', '08:00'), { fim: '' })], t('25', '14:10'));
    const avisos = regrasSono.avisos(ctx, t('25', '14:08'), { fim: '' }, '');
    verdade(avisos.length === 1 && !avisos[0].confirmar, JSON.stringify(avisos));
  });
  teste('Horário dentro de um sono já registrado: pede confirmação', () => {
    const ctx = ctxSono([linha('sono', T('25', '13:00'), { fim: T('25', '14:30') })], t('25', '15:00'));
    verdade(regrasSono.avisos(ctx, t('25', '13:40'), { fim: '' }, '').some((a) => a.confirmar && a.texto.includes('13:00 às 14:30')));
    igual(regrasSono.avisos(ctx, t('25', '14:40'), { fim: '' }, ''), []);
  });
  teste('Editando o próprio sono: sem esses avisos', () => {
    const l = linha('sono', T('25', '14:02'), { fim: '' });
    const ctx = ctxSono([l], t('25', '14:10'));
    igual(regrasSono.avisos(ctx, t('25', '14:02'), { fim: '' }, l.id), []);
  });

  // ---------------------------------------------------------------------
  grupo('Planos');
  teste('Plano novo desativa o anterior do mesmo tipo', () => {
    const p1 = planoLinha([T('25', '08:00')], { criado_em: T('24', '10:00') });
    const p2 = planoLinha([T('25', '09:00'), T('25', '21:00')], { criado_em: T('24', '11:00') });
    igual(resolverPlanos([p2, p1]).amoxicilina.horarios, [t('25', '09:00'), t('25', '21:00')]);
  });
  teste('Plano com ativo=false encerra o tipo', () => {
    const p1 = planoLinha([T('25', '08:00')], { criado_em: T('24', '10:00') });
    const p2 = planoLinha([], { criado_em: T('24', '11:00'), ativo: false });
    igual(resolverPlanos([p1, p2]).amoxicilina, undefined);
  });

  // ---------------------------------------------------------------------
  grupo('Botões da tela inicial');
  const itens = ['alimentacao', 'sono', 'fralda', 'banho'].map((id) => ({ id }));
  const ids = (l) => l.map((x) => x.id);
  teste('Sem escolha: tudo, na ordem padrão', () => {
    igual(lerBotoesInicio({}), { ordem: [], ocultos: [] });
    igual(ids(aplicarBotoesInicio(itens, lerBotoesInicio({}))), ['alimentacao', 'sono', 'fralda', 'banho']);
  });
  teste('Texto inválido na config vale como padrão', () => {
    igual(lerBotoesInicio({ inicio_botoes: '{quebrado' }), { ordem: [], ocultos: [] });
    igual(lerBotoesInicio({ inicio_botoes: '{"ordem":"x","ocultos":[1,"ok","ok"]}' }), { ordem: [], ocultos: ['ok'] });
  });
  teste('Esconder Banho: some da tela inicial, continua na lista de Ajustes', () => {
    const prefs = lerBotoesInicio({ inicio_botoes: JSON.stringify({ ordem: [], ocultos: ['banho'] }) });
    igual(ids(aplicarBotoesInicio(itens, prefs)), ['alimentacao', 'sono', 'fralda']);
    igual(ids(aplicarBotoesInicio(itens, prefs, true)), ['alimentacao', 'sono', 'fralda', 'banho']);
  });
  teste('Ordem escolhida; item novo (fora da ordem) vem depois, na ordem padrão', () => {
    const prefs = { ordem: ['sono', 'alimentacao', 'fralda'], ocultos: [] };
    igual(ids(aplicarBotoesInicio(itens, prefs)), ['sono', 'alimentacao', 'fralda', 'banho']);
    igual(ids(aplicarBotoesInicio([...itens, { id: 'remedio_x' }], { ordem: ['remedio_x', 'sono'], ocultos: [] })),
      ['remedio_x', 'sono', 'alimentacao', 'fralda', 'banho']);
  });
  teste('Id que não existe mais na escolha é ignorado', () => {
    igual(ids(aplicarBotoesInicio(itens, { ordem: ['remedio_apagado', 'banho'], ocultos: ['remedio_apagado'] })),
      ['banho', 'alimentacao', 'sono', 'fralda']);
  });
  teste('Escolha igual ao padrão grava vazio', () => {
    const padrao = ['alimentacao', 'sono', 'fralda', 'banho'];
    igual(textoBotoesInicio({ ordem: padrao, ocultos: [] }, padrao), '');
    igual(textoBotoesInicio({ ordem: ['sono', 'alimentacao', 'fralda', 'banho'], ocultos: [] }, padrao),
      '{"ordem":["sono","alimentacao","fralda","banho"],"ocultos":[]}');
    igual(JSON.parse(textoBotoesInicio({ ordem: padrao, ocultos: ['banho'] }, padrao)).ocultos, ['banho']);
  });
  // ---------------------------------------------------------------------
  grupo('Relatório para a consulta');
  const ctxRel = (linhas, agora, config = {}) =>
    criarContexto({ eventos: resolverEventos(linhas, TIPOS), planos: {}, config, agora, tipos: TIPOS });
  const ordemRel = ['alimentacao', 'sono', 'fralda', 'banho', 'amoxicilina', 'febre', 'tylenol', 'vacina'].map((id) => TIPOS[id]);
  teste('3 dias = hoje e os 2 anteriores; só colunas com registro no período', () => {
    const linhasR = [
      linha('fralda', T('20', '10:00'), { conteudo: 'Xixi' }),          // fora do período (3 dias antes)
      linha('fralda', T('23', '08:00'), { conteudo: 'Xixi' }),
      linha('fralda', T('25', '09:00'), { conteudo: 'Cocô' }),
      linha('alimentacao', T('24', '07:00'), { itens: ['leite'], ml: 150 }, { schema_version: '2' })
    ];
    const rel = montarRelatorio(ctxRel(linhasR, t('25', '12:00')), ordemRel, 3);
    igual(rel.dias, ['2026-10-23', '2026-10-24', '2026-10-25']);
    igual(rel.colunas.map((c) => c.tipo.id), ['alimentacao', 'fralda']);
    igual(rel.colunas[1].celulas.map((c) => c && c.valor), ['1 troca', null, '1 troca']);
    igual(rel.inicio, t('23', '00:00'));
  });
  teste('Temperaturas do período em ordem, com o limite da config', () => {
    const linhasR = [
      linha('febre', T('25', '11:00'), { temperatura: 38.4 }),
      linha('febre', T('24', '22:00'), { temperatura: 37.2 }),
      linha('febre', T('21', '22:00'), { temperatura: 39 })        // fora (7 dias seria dentro)
    ];
    const rel = montarRelatorio(ctxRel(linhasR, t('25', '12:00'), { febre_limite_c: '38' }), ordemRel, 3);
    igual(rel.temperaturas.map((m) => m.c), [37.2, 38.4]);
    igual(rel.limite, 38);
    igual(montarRelatorio(ctxRel(linhasR, t('25', '12:00')), ordemRel, 7).temperaturas.length, 3);
  });
  teste('Remédios com as doses e o texto de cada uma; sem dose no período, não aparece', () => {
    const linhasR = [
      linha('tylenol', T('25', '08:00'), { dose: '1,5 mL' }),
      linha('tylenol', T('24', '20:00'), { dose: '1,5 mL' }),
      linha('amoxicilina', T('10', '08:00'), { dose: '4 mL' })
    ];
    const rel = montarRelatorio(ctxRel(linhasR, t('25', '12:00')), ordemRel, 3);
    igual(rel.remedios.map((r) => r.tipo.id), ['tylenol']);
    igual(rel.remedios[0].doses.map((d) => [fmtHora(d.t), d.texto]), [['20:00', '1,5 mL'], ['08:00', '1,5 mL']]);
  });
  teste('Gráfico: um ponto por medição, linha do limite e marca da dose de antitérmico', () => {
    const linhasR = [
      linha('febre', T('25', '09:00'), { temperatura: 38.6 }),
      linha('febre', T('25', '11:00'), { temperatura: 37.5 }),
      linha('tylenol', T('25', '09:10'), { dose: '1,5 mL' })
    ];
    const rel = montarRelatorio(ctxRel(linhasR, t('25', '12:00')), ordemRel, 1);
    const svg = graficoTemperatura(rel, rel.remedios[0].doses, TIPOS.tylenol);
    igual((svg.match(/class="graf-ponto/g) || []).length, 2);
    verdade(svg.includes('graf-limite') && svg.includes('febre 37,8'), 'linha do limite');
    igual((svg.match(/class="graf-dose"/g) || []).length, 1);
    verdade(svg.includes('25/10 09:00 · 38,6 °C'), 'valor de cada ponto no título');
  });
  teste('Remédio de todo dia vira uma linha, com os dias fora do padrão', () => {
    const dose = (dia, hora) => ({ t: t(dia, hora), texto: 'Duas gotas' });
    // 10 a 20/10, 1 por dia; sem dose no dia 15; duas no dia 18.
    const doses = ['10', '11', '12', '13', '14', '16', '17', '18', '19', '20'].map((d) => dose(d, d === '13' ? '22:33' : '08:00'));
    doses.splice(8, 0, dose('18', '20:00'));
    const pd = padraoDoses(doses);
    igual([pd.porDia, pd.de, pd.ate, pd.total, pd.horaMin, pd.horaMax], [1, '2026-10-10', '2026-10-20', 11, '08:00', '22:33']); // a dose das 20:00 do dia 18 (fora do padrão) não entra na faixa
    igual(pd.excecoes.map((x) => [x.dia, x.doses.length]), [['2026-10-15', 0], ['2026-10-18', 2]]);
    igual(textoPadrao(pd), '1 vez por dia de 10/10 a 20/10 · 11 doses · entre 08:00 e 22:33 (Duas gotas)');
    // Poucos dias ou sem padrão: lista normal.
    igual(padraoDoses(['10', '11', '12'].map((d) => dose(d, '08:00'))), null);
    igual(padraoDoses(['10', '13', '16', '19', '22', '25'].map((d) => dose(d, '08:00'))), null);
  });
  teste('Dia da tabela sem "hoje/ontem" (o PDF pode ser lido depois)', () => {
    igual(diaCurto('2026-10-25'), 'dom 25/10');
  });
  teste('Imagem: relatório longo vira várias páginas, repetindo o cabeçalho da tabela', () => {
    const b = (h) => ({ h });
    const vazio = alturaPedaco([]);
    // Tudo cabe numa página.
    const curto = paginar([{ titulo: 'A', blocos: [b(100), b(100)] }, { titulo: 'B', blocos: [b(50)] }], 1000);
    igual(curto.map((p) => p.map((pd) => pd.titulo)), [['A', 'B']]);
    // Tabela com cabeçalho: 5 linhas de 100 numa página que só cabe vazio + cabeçalho + 3 linhas.
    const tabela = { titulo: 'Dia a dia', cabecalho: [b(40)], blocos: [b(100), b(100), b(100), b(100), b(100)] };
    const longo = paginar([tabela, { titulo: 'Remédios', blocos: [b(30)] }], vazio + 40 + 300);
    igual(longo.map((p) => p.map((pd) => [pd.titulo, pd.continua, pd.blocos.length])),
      [[['Dia a dia', false, 4]], [['Dia a dia', true, 3]], [['Remédios', false, 1]]]);
    // Um bloco maior que a página não some.
    igual(paginar([{ titulo: 'X', blocos: [b(5000)] }], 1000).length, 1);
  });

  // ---------------------------------------------------------------------
  grupo('Medidas');
  teste('Formato: peso em kg com até 3 casas, cm com até 1', () => {
    igual([fmtPeso(7.35), fmtPeso(7.355), fmtPeso(7), fmtCm(68), fmtCm(68.5), fmtCm(43.04)],
      ['7,35 kg', '7,355 kg', '7,00 kg', '68 cm', '68,5 cm', '43 cm']);
  });
  teste('Diferença desde a medida anterior que tem o mesmo valor; só peso não quebra', () => {
    const linhasM = [
      linha('medidas', T('10', '10:00'), { peso: 7.1, altura: 67 }),
      linha('medidas', T('15', '10:00'), { peso: 7.2 }),                       // só o peso
      linha('medidas', T('22', '10:00'), { peso: 7.35, altura: 68.5 })
    ];
    const ctxM = ctxRel(linhasM, t('25', '12:00'));
    const [a, b, c] = ctxM.doTipo('medidas');
    igual(textoDiferencas(ctxM, a), '');
    igual(textoDiferencas(ctxM, b), '+100 g em 5 dias');
    igual(textoDiferencas(ctxM, c), '+150 g em 7 dias · +1,5 cm em 12 dias');
    igual(TIPOS.medidas.resumo(b.dados, ctxM, b).texto, '7,20 kg (+100 g em 5 dias)');
    igual(serie(ctxM, 'altura').map((p) => p.v), [67, 68.5]);
    igual(TIPOS.medidas.evolucao(ctxM).map((s) => [s.id, s.pontos.length]), [['peso', 3], ['altura', 2]]);
  });
  teste('Perda aparece com sinal de menos; sem nenhuma medida pede confirmação', () => {
    const linhasM = [linha('medidas', T('20', '10:00'), { peso: 7.4 }), linha('medidas', T('21', '10:00'), { peso: 7.32 })];
    const ctxM = ctxRel(linhasM, t('25', '12:00'));
    igual(textoDiferencas(ctxM, ctxM.doTipo('medidas')[1]), '−80 g em 1 dia');
    verdade(TIPOS.medidas.regras.avisos(ctxM, 0, { peso: null, altura: null, cabeca: null }).some((a) => a.confirmar), 'vazio');
    verdade(TIPOS.medidas.regras.avisos(ctxM, 0, { peso: 7350 }).some((a) => /gramas/.test(a.texto)), 'gramas');
    igual(TIPOS.medidas.regras.avisos(ctxM, 0, { peso: 7.35 }), []);
  });
  teste('Relatório: medidas do período e a última antes dele', () => {
    const linhasM = [
      linha('medidas', T('01', '10:00'), { peso: 6.8 }),
      linha('medidas', T('10', '10:00'), { peso: 7.1, altura: 67 }),   // última antes do período
      linha('medidas', T('24', '10:00'), { peso: 7.35 })
    ];
    const ordemM = [...ordemRel, TIPOS.medidas];
    const rel = montarRelatorio(ctxRel(linhasM, t('25', '12:00')), ordemM, 3);
    igual(rel.medidas.map((m) => [m.antes, m.valores.peso, m.diferenca]), [[true, 7.1, '+300 g em 9 dias'], [false, 7.35, '+250 g em 14 dias']]);
    const so = montarRelatorio(ctxRel(linhasM.slice(0, 2), t('25', '12:00')), ordemM, 3);
    igual(so.medidas.map((m) => m.antes), [true]);
  });

  // ---------------------------------------------------------------------
  grupo('Próxima dose da vacina');
  const vac = (dia, dados) => linha('vacina', T(dia, '10:00'), dados);
  teste('Pendente até registrar a mesma vacina depois (sem acento nem maiúscula)', () => {
    const linhasV = [
      vac('01', { vacina: 'Pentavalente', dose: '2ª', proxima: '2026-10-30' }),
      vac('02', { vacina: 'Rotavírus', dose: '1ª', proxima: '2026-12-01' }),
      vac('20', { vacina: 'rotavirus ', dose: '2ª' })                         // cumpre a do Rotavírus
    ];
    const ctxV = ctxRel(linhasV, t('25', '12:00'));
    const ps = pendentes(ctxV);
    igual(ps.map((p) => [p.vacina, p.dose, p.dias]), [['Pentavalente', '3ª', 5]]);
    igual(nomePendente(ps[0]), 'Pentavalente · 3ª dose');
    igual(TIPOS.vacina.padroes(ctxV), { vacina: 'Pentavalente', dose: '3ª' });
    igual(TIPOS.vacina.regras.status(ctxV).linhas, ['Pentavalente · 3ª dose em 5 dias', '30/10']);
    verdade(TIPOS.vacina.regras.status(ctxV).aviso, 'aviso no botão');
  });
  teste('Janela: aparece 15 dias antes e até 60 dias de atraso', () => {
    const ctxA = (proxima) => ctxRel([vac('01', { vacina: 'VIP', dose: '1ª', proxima })], t('25', '12:00'));
    igual(avisosVacina(ctxA('2026-11-09')).length, 1);   // 15 dias
    igual(avisosVacina(ctxA('2026-11-10')).length, 0);   // 16 dias
    const atrasada = ctxA('2026-10-20');
    igual(TIPOS.vacina.regras.status(atrasada).linhas, ['VIP · 2ª dose atrasada', 'desde 20/10']);
    verdade(TIPOS.vacina.regras.status(atrasada).alerta, 'atrasada em destaque');
    igual(avisosVacina(ctxRel([vac('01', { vacina: 'VIP', proxima: '2026-08-20' })], t('25', '12:00'))).length, 0); // 66 dias
  });
  teste('No dia: linha em destaque no PRÓXIMO, sem tomar o lugar da rotina', () => {
    const ctxV = ctxRel([vac('01', { vacina: 'VIP', dose: '2ª', proxima: '2026-10-25' })], t('25', '12:00'));
    const itens = TIPOS.vacina.regras.proximos(ctxV);
    igual(itens.map((i) => [i.titulo, i.informativo, i.destaque, i.diaInteiro]), [['Vacina hoje · VIP · 3ª dose', true, true, true]]);
    igual(escolherProximo(itens.map((i) => ({ ...i, tipo: 'vacina' }))).principal, null);
    igual(TIPOS.vacina.resumo({ vacina: 'VIP', dose: '2ª', proxima: '2026-12-05' }).texto, 'VIP · 2ª dose · próxima em 05/12');
  });
  teste('Vacinas antigas (sem próxima dose) continuam iguais', () => {
    const ctxV = ctxRel([vac('10', { vacina: 'BCG', dose: 'Única' })], t('25', '12:00'));
    igual(pendentes(ctxV), []);
    igual(TIPOS.vacina.regras.status(ctxV).linhas, ['BCG · dose única', 'Última em 10/10 · 1 registrada']);
    igual(TIPOS.vacina.regras.avisos(ctxV, t('25', '10:00'), { proxima: '2026-10-20' }).length, 1); // antes do dia
  });

  // ---------------------------------------------------------------------
  grupo('Consultas');
  const cons = (dia, hora, dados, extra) => linha('consulta', T(dia, hora), dados, extra);
  teste('Marcada: no botão, e no PRÓXIMO até 7 dias antes (além das 24h), sem tomar o lugar da rotina', () => {
    const linhasC = [
      cons('29', '14:30', { motivo: 'Retorno com o pediatra', local: 'Clínica' }),   // em 4 dias
      cons('30', '10:00', { motivo: 'Longe' }, { id: 'longe' })                      // fora? 30/10 = 5 dias: dentro
    ];
    const ctxC = ctxRel(linhasC, t('25', '12:00'));
    igual(TIPOS.consulta.regras.status(ctxC).linhas, ['Retorno com o pediatra', 'qui 29/10 14:30 · Clínica']);
    const agenda = montarAgenda(ctxC, 24);
    igual(agenda.map((i) => i.titulo), ['Consulta · Retorno com o pediatra', 'Consulta · Longe']);
    igual(escolherProximo(agenda).principal, null);
    const longe = ctxRel([cons('25', '09:00', {}, { id: 'x' }), linha('consulta', '2026-11-03T10:00:00-03:00', { motivo: 'Daqui a 9 dias' })], t('25', '12:00'));
    igual(montarAgenda(longe, 24).length, 0);
  });
  teste('No dia: destaque; depois da hora, sem anotação, o botão lembra de anotar', () => {
    const hoje = ctxRel([cons('25', '15:00', { motivo: 'Pediatra' })], t('25', '12:00'));
    igual(TIPOS.consulta.regras.proximos(hoje).map((i) => [i.destaque, i.informativo]), [[true, true]]);
    igual(TIPOS.consulta.regras.status(hoje).linhas, ['Pediatra', 'hoje 15:00']);
    const depois = ctxRel([cons('25', '09:00', { motivo: 'Pediatra' })], t('25', '12:00'));
    igual(TIPOS.consulta.regras.proximos(depois), []);
    igual(TIPOS.consulta.regras.status(depois).linhas, ['Anote o que o médico disse', 'Pediatra · 25/10']);
    const anotada = ctxRel([cons('25', '09:00', { motivo: 'Pediatra', anotacoes: 'Tudo bem' })], t('25', '12:00'));
    igual(TIPOS.consulta.regras.status(anotada).linhas, ['Nenhuma marcada', 'Última: Pediatra · 25/10']);
    const antiga = ctxRel([cons('20', '09:00', { motivo: 'Pediatra' })], t('25', '12:00'));
    igual(TIPOS.consulta.regras.status(antiga).linhas[0], 'Nenhuma marcada'); // mais de 3 dias: não insiste
  });
  teste('Lembrete de anotar: o botão abre a consulta; salvar sem anotar faz parar de pedir', () => {
    const orig = cons('25', '09:00', { motivo: 'Pediatra' }, { id: 'c-1' });
    const ctx1 = ctxRel([orig], t('25', '12:00'));
    igual(TIPOS.consulta.regras.registrarComo(ctx1), { editarId: 'c-1', titulo: 'Anotar a consulta' });
    const salvaSemAnotar = cons('25', '09:00', { motivo: 'Pediatra', anotacoes: '' }, { substitui_id: 'c-1', criado_em: T('25', '11:00') });
    const ctx2 = ctxRel([orig, salvaSemAnotar], t('25', '12:00'));
    igual(TIPOS.consulta.regras.registrarComo(ctx2), null);
    igual(TIPOS.consulta.regras.status(ctx2).linhas[0], 'Nenhuma marcada');
  });
  teste('Resumo com local e o começo das anotações', () => {
    igual(TIPOS.consulta.resumo({ motivo: 'Retorno', local: 'Posto', anotacoes: 'Peso ótimo.\nVoltar em 30 dias.' }).texto,
      'Retorno · Posto · Peso ótimo. Voltar em 30 dias.');
    igual(TIPOS.consulta.resumo({}).texto, 'Consulta');
  });

  // ---------------------------------------------------------------------
  grupo('Anotações');
  const nota = (dia, hora, dados) => linha('anotacao', T(dia, hora), dados);
  teste('Tipo opcional (sem escolher = Outro); resumo e status', () => {
    igual(TIPOS.anotacao.resumo({ texto: 'vomitou após mamar', categoria: 'Sintoma' }), { texto: 'Sintoma · vomitou após mamar', destaque: true });
    igual(TIPOS.anotacao.resumo({ texto: 'foi ao parque' }).texto, 'foi ao parque');
    const ctxN = ctxRel([nota('24', '22:00', { texto: 'manchinha no braço', categoria: 'Sintoma' })], t('25', '12:00'));
    igual(TIPOS.anotacao.regras.status(ctxN).linhas, ['manchinha no braço', '24/10 22:00']);
    igual(TIPOS.anotacao.resumoDia(ctxN, '2026-10-24'), { valor: '1 anotação', detalhe: '1 sintoma' });
    verdade(TIPOS.anotacao.regras.avisos(ctxN, 0, { texto: '  ' })[0].confirmar, 'sem texto pede confirmação');
  });
  teste('Relatório: todas as anotações do período, em seção própria', () => {
    const linhasN = [
      nota('24', '22:00', { texto: 'vomitou após mamar', categoria: 'Sintoma' }),
      nota('25', '08:00', { texto: 'primeira vez que comeu pera', categoria: 'Marco' }),
      nota('20', '08:00', { texto: 'fora do período' })
    ];
    const rel = montarRelatorio(ctxRel(linhasN, t('25', '12:00')), [...ordemRel, TIPOS.anotacao], 3);
    igual(rel.anotacoes.map((a) => [a.categoria, a.texto]), [['Sintoma', 'vomitou após mamar'], ['Marco', 'primeira vez que comeu pera']]);
    igual(rel.colunas.map((c) => c.tipo.id), []); // não entra no "Dia a dia"
  });
  teste('Família: só os marcos, nunca sintomas, e anotação não dá ponto', () => {
    const linhasN = [
      { ...nota('25', '08:00', { texto: 'primeira vez que comeu pera', categoria: 'Marco' }), quem: 'Vó Ana' },
      { ...nota('25', '09:00', { texto: 'tossiu à noite', categoria: 'Sintoma' }), quem: 'Vó Ana' }
    ];
    const p = montarPlacar(ctxRel(linhasN, t('25', '12:00')), Object.values(TIPOS), 1);
    igual(p.marcos.map((m) => m.texto), ['primeira vez que comeu pera']);
    igual(p.total, 0);
  });

  // ---------------------------------------------------------------------
  grupo('Resumo para a pediatra');
  // 20/10 a 25/10 (25 ao meio-dia = agora). Leite: 4 x 150 por dia; fraldas: 5 por dia, cocô só nos dias 20 e 23.
  const linhasR18 = [];
  for (const d of ['20', '21', '22', '23', '24', '25']) {
    for (const h of ['06:00', '10:00', '14:00', '18:00']) if (d !== '25' || h < '12:00') linhasR18.push(linha('alimentacao', T(d, h), { itens: ['leite'], ml: 150 }));
    for (const h of ['07:00', '09:00', '11:00', '15:00', '19:00']) if (d !== '25' || h < '12:00') linhasR18.push(linha('fralda', T(d, h), { conteudo: (d === '20' || d === '23') && h === '09:00' ? 'Cocô' : 'Xixi' }));
  }
  linhasR18.push(
    linha('febre', T('22', '20:00'), { temperatura: 38.5 }), linha('febre', T('23', '06:00'), { temperatura: 38.1 }),
    linha('febre', T('23', '14:00'), { temperatura: 37.2 }), linha('tylenol', T('22', '20:10'), { dose: '1,5 mL' }),
    linha('medidas', T('01', '10:00'), { peso: 6.5 }), linha('medidas', T('21', '10:00'), { peso: 7.0, altura: 66 }),
    linha('anotacao', T('24', '10:00'), { texto: 'Pode dar água?', categoria: 'Pergunta' }),
    linha('anotacao', T('21', '10:00'), { texto: 'Rolou sozinho', categoria: 'Marco' })
  );
  const ctxR18 = ctxRel(linhasR18, t('25', '12:00'));
  const ini18 = t('20', '00:00'), fim18 = t('25', '12:00');
  teste('Médias por dia só com dias inteiros (hoje fica de fora)', () => {
    igual(diasParaMedia(ini18, fim18), ['2026-10-20', '2026-10-21', '2026-10-22', '2026-10-23', '2026-10-24']);
    igual(diasParaMedia(t('25', '00:00'), fim18), ['2026-10-25']);
    igual(numerosDoDia(ctxR18, '2026-10-23'), { ml: 600, mamadeiras: 4, refeicoes: 0, frutas: 0, sonoMin: 0, trocas: 5, cocos: 1 });
  });
  teste('Resumo do período: leite, fraldas, maior intervalo sem cocô, febre, remédios, dúvidas', () => {
    const r = resumoPeriodo(ctxR18, Object.values(TIPOS), ini18, fim18);
    igual([r.alimentacao.mlDia, r.alimentacao.mamadeirasDia], [600, 4]);
    igual([r.fraldas.trocasDia, r.fraldas.cocosDia], [5, 0.4]);
    igual([Math.round(r.fraldas.maiorSemCoco.horas), r.fraldas.maiorSemCoco.emAberto], [72, false]); // 20 09:00 → 23 09:00
    const aberto = maiorSemCoco(ctxR18, t('24', '00:00'), fim18);
    igual([Math.round(aberto.horas), aberto.emAberto], [51, true]); // 23 09:00 → agora, ainda sem
    igual(r.febre.episodios.map((e) => [e.max, e.medicoes]), [[38.5, 2]]);
    igual(r.remedios.map((m) => [m.id, m.doses]), [['tylenol', 1]]);
    igual(r.perguntas.map((p) => p.texto), ['Pode dar água?']);
    igual(r.crescimento.map((m) => [m.id, m.atual.v, m.anterior && m.anterior.v, m.dias]), [['peso', 7, 6.5, 20], ['altura', 66, null, null]]);
  });
  teste('Blocos do resumo: ganho de peso por dia, seta só com mudança de 10% ou mais', () => {
    const r = resumoPeriodo(ctxR18, Object.values(TIPOS), ini18, fim18);
    const ant = { ...r, alimentacao: { ...r.alimentacao, mlDia: 500 }, fraldas: { ...r.fraldas, cocosDia: 0.42 } };
    const blocos = blocosResumo(r, ant);
    igual(blocos.map((b) => b.id), ['crescimento', 'alimentacao', 'fraldas', 'intercorrencias', 'vacinas']);
    igual(blocos[0].linhas[0], { rotulo: 'Peso', valor: '7,00 kg', detalhe: '+500 g em 20 dias · ~25 g por dia · medido em 21/10' });
    igual(blocos[1].linhas[0].comparacao, { seta: '↑', antes: '500 mL' });
    igual(blocos[2].linhas[0].comparacao, null); // 0,40 x 0,42: menos de 10%
    igual(blocos[3].linhas[0].valor, '1 episódio');
    igual(comparar(100, 0, String), null);
    // Período anterior com registros em menos de 70% dos dias: não compara.
    igual(blocosResumo(r, { ...ant, cobertura: 0.3 })[1].linhas[0].comparacao, null);
  });
  teste('Gráficos: por dia até 14 dias; por semana em 30 dias', () => {
    igual(seriesRelatorio(ctxR18, ini18, fim18).map((s) => [s.id, s.pontos.length]), [['leite', 5], ['cocos', 5], ['peso', 2]]);
    // 30 dias: leite e cocôs viram 1 ponto por semana; com dados numa semana só, não há linha (fica só o peso).
    igual(seriesRelatorio(ctxR18, t('25', '00:00') - 29 * 86400000, fim18).map((s) => s.id), ['peso']);
  });
  teste('Idade a partir da data de nascimento', () => {
    igual(['2026-10-13', '2026-05-13', '2026-05-31', '2025-08-25', '2026-11-01'].map((n) => idadeTexto(n, t('25', '12:00'))),
      ['12 dias', '5 meses e 12 dias', '4 meses e 25 dias', '1 ano e 2 meses', '']);
  });

  // ---------------------------------------------------------------------
  grupo('Tela inicial: o que importa agora');
  teste('Dormindo: o sono toma o card PRÓXIMO com o botão Acordou; esquecido aberto (14h+) não', () => {
    const agora = t('25', '20:35');
    const dormindo = ctxRel([linha('sono', T('25', '20:00'), {})], agora);
    igual(TIPOS.sono.regras.emCurso(dormindo), { titulo: 'Dormindo há 35 min', detalhe: 'desde 20:00', desde: t('25', '20:00'), botao: 'Acordou' });
    igual(TIPOS.sono.regras.emCurso(ctxRel([linha('sono', T('25', '04:00'), {})], agora)), null);
    igual(TIPOS.sono.regras.emCurso(ctxRel([linha('sono', T('25', '18:00'), { fim: T('25', '19:00') })], agora)), null);
  });
  teste('Faixa: aviso sobe; só se precisar sem uso recente vai para "Se precisar"', () => {
    const it = (id, st, quietoPossivel = false, recente = false) => ({ tipo: { id }, st, quietoPossivel, recente });
    const r = organizarFaixa([
      it('febre', { linhas: [] }, true), it('tylenol', { linhas: [] }, true, true), it('vacina', { aviso: true, linhas: [] }),
      it('consulta', { linhas: [] }), it('remedio_x', { alerta: true, linhas: [] })
    ]);
    igual(r.linhas.map((x) => x.tipo.id), ['remedio_x', 'vacina', 'tylenol', 'consulta']);
    igual(r.quietos.map((x) => x.tipo.id), ['febre']);
    // Aviso de configuração não sobe e não impede de ficar quieto.
    igual(organizarFaixa([it('vacina', { linhas: [] }), it('tylenol', { aviso: true, config: true, linhas: [] }, true)]).quietos.map((x) => x.tipo.id), ['tylenol']);
  });
  teste('Duração curta para o card', () => {
    igual([220, 120, 45, 61].map(fmtDuracaoCurta), ['3h40', '2h', '45 min', '1h01']);
  });

  // ---------------------------------------------------------------------
  grupo('Gamificação');
  const quem = (nome, l) => ({ ...l, quem: nome });
  teste('Dia completo: alimentação e fralda de manhã, à tarde e à noite, sem sono aberto', () => {
    const base = ['08:00', '14:00', '20:00'].flatMap((h) => [linha('alimentacao', T('24', h), { itens: ['leite'], ml: 150 }), linha('fralda', T('24', h), { conteudo: 'Xixi' })]);
    verdade(diaCompleto(ctxRel(base, t('25', '12:00')), '2026-10-24'), 'completo');
    verdade(!diaCompleto(ctxRel(base.slice(0, 4), t('25', '12:00')), '2026-10-24'), 'sem a noite');
    const aberto = [...base, linha('sono', T('24', '13:00'), {}), linha('sono', T('25', '09:00'), { fim: T('25', '10:00') })];
    verdade(!diaCompleto(ctxRel(aberto, t('25', '12:00')), '2026-10-24'), 'sono sem hora de acordar');
    igual(metaSemana(ctxRel(base, t('25', '12:00'))).completos, 1);
  });
  teste('Conquistas: estreia, banho, madrugada e semana inteira; remédio não conta', () => {
    const linhasG = [quem('Vó Ana', linha('fralda', T('18', '03:30'), { conteudo: 'Xixi' })), quem('Vó Ana', linha('banho', T('19', '19:00'), {})),
      ...['20', '21', '22', '23', '24'].map((d) => quem('Vó Ana', linha('fralda', T(d, '10:00'), { conteudo: 'Xixi' }))),
      quem('Pai', linha('tylenol', T('24', '10:00'), { dose: '1,5 mL' }))];
    const pessoas = conquistasPorPessoa(ctxRel(linhasG, t('25', '12:00')));
    igual(pessoas.map((p) => p.nome), ['Vó Ana']);
    igual(pessoas[0].medalhas.map((m) => m.id), ['estreia', 'madrugada', 'banho', 'semana']);
    igual(medalhasNovas(pessoas, t('24', '00:00'), t('25', '12:00')).map((m) => [m.nome, m.id]), [['Vó Ana', 'semana']]);
  });
  teste('Aniversário de mês (inclusive dia 31) e linha do tempo com a idade de cada marco', () => {
    igual(mesesHoje('2026-04-25', t('25', '12:00')), 6);
    igual(mesesHoje('2026-04-24', t('25', '12:00')), null);
    igual(diaDoMes('2026-08-31', 1), '2026-09-30');
    igual([textoMeses(6), textoMeses(12), textoMeses(14)], ['Hoje faz 6 meses!', 'Hoje faz 1 ano!', 'Hoje faz 1 ano e 2 meses!']);
    const lt = linhaDoTempo(ctxRel([linha('anotacao', T('20', '10:00'), { texto: 'Rolou sozinho', categoria: 'Marco' })], t('25', '12:00')), '2026-07-25');
    igual(lt.map((i) => [i.tipo, i.texto, i.idade]), [['mes', 'Fez 3 meses', ''], ['marco', 'Rolou sozinho', '2 meses e 25 dias'], ['mes', 'Fez 2 meses', ''], ['mes', 'Fez 1 mês', ''], ['nascimento', 'Nasceu', '']]);
  });
  teste('Retrospectiva: recorde de leite, noite mais longa, marcos; mês anterior', () => {
    const linhasR = [
      linha('alimentacao', T('10', '08:00'), { itens: ['leite'], ml: 200 }), linha('alimentacao', T('10', '12:00'), { itens: ['leite'], ml: 200 }),
      linha('alimentacao', T('12', '08:00'), { itens: ['leite'], ml: 150 }),
      linha('sono', T('11', '20:00'), { fim: '2026-10-12T06:30:00-03:00' }), linha('sono', T('13', '21:00'), { fim: '2026-10-14T05:00:00-03:00' }),
      linha('anotacao', T('15', '10:00'), { texto: 'Primeira papinha', categoria: 'Marco' }),
      linha('febre', T('16', '10:00'), { temperatura: 38.5 })
    ];
    const r = retrospectiva(ctxRel(linhasR, t('25', '12:00')), Object.values(TIPOS), '2026-10');
    igual([r.nome, r.recordeLeite, Math.round(r.noiteMaisLonga.min / 60 * 10) / 10, r.marcos.map((m) => m.texto), r.completo], ['outubro', { dia: '2026-10-10', ml: 400 }, 10.5, ['Primeira papinha'], false]);
    igual(mesAnterior('2026-01'), '2025-12');
  });

  // ---------------------------------------------------------------------
  grupo('Família participando');
  const rotinaF = ['alimentacao', 'sono', 'fralda', 'banho', 'febre', 'tylenol', 'vacina'].map((id) => TIPOS[id]);
  const de = (quem, l) => ({ ...l, quem });
  teste('Pai e Mãe com variações; qualquer outro apelido é família; vazio fica fora', () => {
    igual(['Mãe', 'mae', ' Mamãe ', 'MAMAE', 'Pai', 'papai', 'Vó Ana', 'Pai Zé', ''].map(papel),
      ['mae', 'mae', 'mae', 'mae', 'pai', 'pai', 'familia', 'familia', '']);
  });
  teste('Porcentagens inteiras somam 100', () => {
    igual(porcentagens({ mae: 1, pai: 1, familia: 1 }), { mae: 34, pai: 33, familia: 33 });
    igual(porcentagens({ mae: 0, pai: 0, familia: 0 }), { mae: 0, pai: 0, familia: 0 });
    igual(porcentagens({ mae: 2, pai: 0, familia: 1 }), { mae: 67, pai: 0, familia: 33 });
  });
  teste('Placar: só rotina conta; remédio, febre e vacina não; ranking só da família', () => {
    const linhasF = [
      de('Mãe', linha('alimentacao', T('25', '08:00'), { itens: ['leite'], ml: 120 })),
      de('Mãe', linha('fralda', T('25', '09:00'), { conteudo: 'Xixi' })),
      de('Pai', linha('sono', T('25', '10:00'), {})),
      de('Vó Ana', linha('fralda', T('25', '11:00'), { conteudo: 'Xixi' })),
      de('vó ana', linha('banho', T('24', '18:00'), {})),
      de('Tia Bia', linha('alimentacao', T('24', '12:00'), { itens: ['fruta'] })),
      de('Tia Bia', linha('tylenol', T('25', '07:00'), { dose: '1,5 mL' })),   // remédio: não conta
      de('Tia Bia', linha('febre', T('25', '07:00'), { temperatura: 38 })),    // febre: não conta
      de('Vô Zé', linha('fralda', T('20', '11:00'), { conteudo: 'Xixi' }))     // fora do período
    ];
    const p = montarPlacar(ctxRel(linhasF, t('25', '12:00')), rotinaF, 3);
    igual(p.total, 6);
    igual(p.grupos.map((g) => [g.id, g.pontos, g.pct]), [['mae', 2, 33], ['pai', 1, 17], ['familia', 3, 50]]);
    igual(p.ranking, [{ nome: 'Vó Ana', pontos: 2, pos: 1 }, { nome: 'Tia Bia', pontos: 1, pos: 2 }]);
    igual(p.numeros.map((n) => `${n.n} ${n.rotulo}`), ['1 mamadeira', '1 outra refeição', '2 fraldas', '1 sono', '1 banho']);
  });
  teste('Ranking: empate divide a posição', () => {
    const linhasF = ['Vó Ana', 'Vó Ana', 'Tia Bia', 'Vô Zé', 'Mãe'].map((q, i) =>
      de(q, linha('fralda', T('25', `0${i + 1}:00`), { conteudo: 'Xixi' })));
    const p = montarPlacar(ctxRel(linhasF, t('25', '12:00')), rotinaF, 1);
    igual(p.ranking.map((r) => `${r.pos} ${r.nome}`), ['1 Vó Ana', '2 Tia Bia', '2 Vô Zé']);
  });
  teste('Corrigido: o ponto fica com quem registrou primeiro; desfeito não conta', () => {
    const orig = de('Vó Ana', linha('sono', T('25', '08:00'), {}, { id: 'sono-1' }));
    const fim = de('Pai', linha('sono', T('25', '08:00'), { fim: T('25', '09:00') }, { substitui_id: 'sono-1', criado_em: T('25', '09:00') }));
    const errada = de('Mãe', linha('fralda', T('25', '10:00'), {}, { id: 'fr-1' }));
    const desfeita = de('Mãe', linha('fralda', T('25', '10:00'), {}, { substitui_id: 'fr-1', apagado: true, criado_em: T('25', '10:01') }));
    const p = montarPlacar(ctxRel([orig, fim, errada, desfeita], t('25', '12:00')), rotinaF, 1);
    igual(p.grupos.map((g) => g.pontos), [0, 0, 1]);
    igual(p.ranking, [{ nome: 'Vó Ana', pontos: 1, pos: 1 }]);
  });

  teste('Histórico de ajustes descreve a escolha pelos nomes', () => {
    const nomes = { alimentacao: 'Alimentação', sono: 'Sono', fralda: 'Fralda', banho: 'Banho' };
    const d = descreverAjuste({ chave: 'config:inicio_botoes', antes: '', depois: '{"ordem":["sono","alimentacao","fralda","banho"],"ocultos":["banho"]}' }, nomes);
    igual(d, { rotulo: 'Botões da tela inicial', antes: 'padrão', depois: 'Sono, Alimentação, Fralda · escondido: Banho' });
  });

  grupo('Comidas novas');
  teste('Reconhece os alimentos no texto, compostos antes dos simples', () => {
    igual(alimentosDe({ quantidade: 'Dois cubos de feijão, um de batata-doce e couve-flor' }), ['feijão', 'batata-doce', 'couve-flor']);
    igual(alimentosDe({ quantidade: 'Batata, couve e carne moída' }), ['batata', 'couve', 'carne']);
    igual(alimentosDe({ quantidade: 'Macarrão com maçã' }), ['macarrão', 'maçã']);
    igual(alimentosDe({ quantidade: 'Sopa de legumes' }), []);
    igual(alimentosDe({ quantidade: 'Ovos e banana, banana de novo' }), ['ovo', 'banana']);
  });
  teste('Outros alimentos: lista separada e aprendida para o texto', () => {
    igual(lerOutros('Quiabo, lentilha e jiló'), ['quiabo', 'lentilha', 'jiló']);
    igual(alimentosDe({ quantidade: 'Sopa de jiló', alimentos: '' }, ['jiló']), ['jiló']);
    igual(alimentosDe({ quantidade: 'Arroz', alimentos: 'Feijão, jiló' }), ['arroz', 'feijão', 'jiló']);
  });
  teste('Primeira vez, novidades do período, prévia e Explorador', () => {
    const com = (dia, hora, texto, extra = {}) => linha('alimentacao', T(dia, hora), { itens: ['refeicao'], ml: null, quantidade: texto, observacao: '', ...extra }, { schema_version: '2' });
    const linhasC = [
      linha('alimentacao', '2026-10-01T08:00:00-03:00', { itens: ['leite'], ml: 120, quantidade: '', observacao: '' }, { schema_version: '2' }),
      com('25', '11:00', 'Feijão e arroz', { }),
      linha('alimentacao', T('25', '12:00'), { itens: ['leite'], ml: 180, quantidade: '', observacao: '' }, { schema_version: '2' }),
      com('26', '11:00', 'Feijão e ovo'),
      com('27', '11:00', 'Sopa de jiló', { alimentos: 'jiló' }),
      com('28', '11:00', 'Feijão, jiló'),
      com('30', '11:00', 'Banana') // depois de "agora": não conta
    ];
    const c = montar(linhasC, t('29', '12:00'));
    const r = comidas(c);
    igual(r.lista.map((x) => [x.nome, x.vezes]), [['jiló', 2], ['ovo', 1], ['feijão', 3], ['arroz', 1]]);
    const novosPorDia = [...r.porEvento.values()].map((v) => v.novos.join('+'));
    igual(novosPorDia, ['feijão+arroz', 'ovo', 'jiló', '']);
    // Comida já na primeira semana de registros: ele já comia antes, não é "1ª vez".
    const doComeco = montar([com('25', '08:00', 'Banana'), com('27', '11:00', 'Banana e pera'), com('29', '11:00', 'Pera e ovo')], t('29', '12:00'));
    igual([...comidas(doComeco).porEvento.values()].map((v) => v.novos.join('+')), ['', '', '']);
    igual(novidadesEntre(doComeco, 0, t('29', '12:00')), []);
    const depoisDaSemana = montar([com('25', '08:00', 'Banana'), linha('alimentacao', '2026-11-03T11:00:00-03:00', { itens: ['fruta'], quantidade: 'Kiwi' }, { schema_version: '2' })], Date.parse('2026-11-04T12:00:00-03:00'));
    igual(novidadesEntre(depoisDaSemana, 0, Date.parse('2026-11-04T12:00:00-03:00')).map((n) => n.nome), ['kiwi']);
    igual(novidadesEntre(c, t('26', '00:00'), t('27', '23:59')).map((n) => n.nome), ['ovo', 'jiló']);
    igual(previa(c, t('29', '11:00'), { itens: ['refeicao'], quantidade: 'Ovo e abóbora' }).novos, ['abóbora']);
    igual(previa(c, t('25', '10:00'), { itens: ['refeicao'], quantidade: 'Ovo' }).novos, ['ovo'], 'antes da primeira vez, ainda é novo');
    igual(previa(doComeco, t('26', '10:00'), { itens: ['refeicao'], quantidade: 'Kiwi' }).novos, [], 'primeira semana: não marca');
    igual(explorador(c), []);
    igual(juntar(['ovo', 'jiló', 'arroz']), 'ovo, jiló e arroz');
  });

  grupo('Temas');
  teste('Lista de temas completa e sem repetir', () => {
    igual(TEMAS.length, 10);
    igual(new Set(TEMAS.map((x) => x.id)).size, 10);
    for (const x of TEMAS) for (const modo of ['claro', 'escuro']) {
      verdade(x[modo].length === 7 && x[modo].every((c) => /^#[0-9a-f]{6}$/.test(c)), `${x.id} ${modo}`);
    }
    igual(PADRAO, 'areia');
  });
  teste('Automático: um por dia, em sequência, e volta ao primeiro', () => {
    const dias = Array.from({ length: 11 }, (_, n) => `2026-12-${String(20 + n).padStart(2, '0')}`).concat(['2027-01-01']);
    const ids = dias.map((d) => temaDoDia(d).id);
    igual(new Set(ids.slice(0, 10)).size, 10, 'dez dias seguidos, dez temas');
    igual(ids[10], ids[0], 'no 11º dia volta');
    igual(temaDoDia('2026-12-31').id !== temaDoDia('2027-01-01').id, true, 'virada de ano também troca');
    igual(temaEmUso(AUTOMATICO, '2026-12-20').id, ids[0]);
    igual(temaEmUso('lavanda', '2026-12-20').id, 'lavanda');
    igual(temaEmUso('nao-existe', '2026-12-20').id, 'areia');
    igual([null, '', 'nao-existe'].map(escolhaValida), [AUTOMATICO, AUTOMATICO, AUTOMATICO], 'nunca escolheu: Automático');
    igual(['areia', 'lavanda', AUTOMATICO].map(escolhaValida), ['areia', 'lavanda', AUTOMATICO], 'escolha guardada fica');
  });
  teste('CSS do tema: só na tela, com claro e escuro; o padrão não precisa', () => {
    igual(cssDoTema(TEMAS[0]), '');
    const css = cssDoTema(TEMAS.find((x) => x.id === 'grafite'));
    verdade(css.startsWith('@media screen{:root{--fundo:#f4f4f2;'), css);
    verdade(css.includes('(prefers-color-scheme:dark){:root{--fundo:#0b0b0b;'), css);
    verdade(css.includes('--primaria-texto:#0b0b0b') && css.includes('--titulo-peso:700') && css.includes('--raio:0.5rem'), css);
  });

  grupo('O que os registros mostram');
  {
    const BASE = Date.parse('2026-09-01T00:00:00-03:00');
    const em = (d, h, m = 0) => isoSP(BASE + d * 86400000 + (h * 60 + m) * 60000);
    const DIA0 = '2026-09-01';
    const ctxI = (linhasI, dAgora, h = 12) => criarContexto({ eventos: resolverEventos(linhasI, TIPOS), planos: {}, config: {}, agora: Date.parse(em(dAgora, h)), tipos: TIPOS });
    const sono = (d, h, m, durMin) => linha('sono', em(d, h, m), { fim: isoSP(Date.parse(em(d, h, m)) + durMin * 60000) });

    teste('Noites: hora de dormir pelo primeiro sono de 2h ou mais; banho do mesmo dia', () => {
      const ls = [sono(0, 18, 30, 40), sono(0, 21, 0, 300), sono(1, 2, 30, 240), linha('banho', em(0, 17, 0)), sono(1, 20, 45, 600)];
      const ns = noites(ctxI(ls, 3), DIA0, '2026-09-03');
      igual(ns.map((n) => [n.dia, n.dorme, n.maior, n.despertares, n.banhoAteDormir]),
        [['2026-09-01', 21, 300, 1, 240], ['2026-09-02', 20.75, 600, 0, null]]);
    });
    teste('Hora de dormir: a faixa de uma hora em que as noites renderam mais', () => {
      const ls = [];
      for (let d = 0; d < 10; d++) ls.push(sono(d, 21, 0, 540));
      for (let d = 10; d < 20; d++) ls.push(sono(d, 22, 45, 300));
      const r = sonoPorHoraDeDormir(noites(ctxI(ls, 21), DIA0, '2026-09-20'));
      igual([r.de, r.ate, r.maior, r.resto, r.noites, r.total], [20.5, 21.5, 540, 300, 10, 20]);
      igual(sonoPorHoraDeDormir(noites(ctxI(ls.slice(0, 10), 21), DIA0, '2026-09-20')), null, 'poucas noites: nada');
    });
    teste('Do banho até dormir: mediana com pelo menos 7 noites', () => {
      const ls = [];
      for (let d = 0; d < 8; d++) ls.push(linha('banho', em(d, 17, 0)), sono(d, 20, 30, 540));
      const r = banhoAteDormir(noites(ctxI(ls, 9), DIA0, '2026-09-08'));
      igual([r.minutos, r.banho, r.dorme, r.noites], [210, 17, 20.5, 8]);
    });
    teste('Semana fora do padrão: só o que saiu da faixa das 4 semanas e com diferença que importa', () => {
      const ls = [];
      for (let d = 0; d < 35; d++) {
        const n = d >= 28 ? 9 : 6;
        for (let k = 0; k < n; k++) ls.push(linha('fralda', em(d, 8 + k), { conteudo: 'Xixi' }));
      }
      const r = semanaForaDoPadrao(ctxI(ls, 35));
      igual(r.mudancas.map((m) => m.id), ['fraldas']);
      igual(r.semanas, 4);
      const igualSempre = ls.filter((l) => Date.parse(l.horario) < Date.parse(em(28, 0)));
      for (let d = 28; d < 35; d++) for (let k = 0; k < 6; k++) igualSempre.push(linha('fralda', em(d, 8 + k), { conteudo: 'Xixi' }));
      igual(semanaForaDoPadrao(ctxI(igualSempre, 35)).mudancas, []);
    });
    teste('Comida e leite: 28 dias contra os 28 anteriores', () => {
      const ls = [];
      for (let d = 0; d < 56; d++) {
        ls.push(linha('alimentacao', em(d, 12), { itens: ['refeicao'], quantidade: '' }, { schema_version: '2' }));
        if (d >= 28) ls.push(linha('alimentacao', em(d, 18), { itens: ['refeicao'], quantidade: '' }, { schema_version: '2' }));
        ls.push(linha('alimentacao', em(d, 9), { itens: ['leite'], ml: 180 }, { schema_version: '2' }));
      }
      const r = tendencias(ctxI(ls, 56));
      igual(r.linhas.map((l) => [l.rotulo, l.valor, l.antes, l.muda]), [
        ['Refeições', '2,0 por dia', '1,0 por dia', true],
        ['Leite', '~180 mL por dia', '~180 mL por dia', false]
      ]);
      verdade(insights(ctxI(ls, 56)).some((x) => x.id === 'tendencias'));
    });
  }

  grupo('Lembrete da dose do Tylenol com peso novo');
  {
    const med = TIPOS.medidas.regras;
    const ajusteDose = (dia, chave, depois) => linha('ajuste', T(dia, '10:00'), { chave: `config:${chave}`, antes: '', depois });
    teste('Peso novo: mostra a dose em uso e quando ela foi definida (sem calcular nada)', () => {
      const ctx = montar([ajusteDose('20', 'tylenol_dose_ml', '1.2')], t('25', '12:00'), { tylenol_dose_ml: '1.2' }, []);
      const a = med.avisos(ctx, t('25', '12:00'), { peso: 7.3 }, '').find((x) => x.info);
      igual(a.texto, 'A dose do Tylenol em Ajustes (1,2 mL) foi definida em 20/10. Com o peso novo, confira com a pediatra se ainda vale.');
    });
    teste('Gotas: usa a dose em gotas e a mudança dela', () => {
      const ctx = montar([ajusteDose('18', 'tylenol_dose_gotas', '7'), ajusteDose('22', 'tylenol_dose_ml', '1.5')], t('25', '12:00'),
        { tylenol_apresentacao: 'gotas', tylenol_dose_gotas: '7' }, []);
      verdade(lembreteTylenol(ctx).includes('(7 gotas) foi definida em 18/10'), lembreteTylenol(ctx));
    });
    teste('Sem data no histórico: lembra sem data; sem dose, sem peso ou editando: nada', () => {
      const ctx = montar([], t('25', '12:00'), { tylenol_dose_ml: '1.2' }, []);
      igual(lembreteTylenol(ctx), 'Com o peso novo, confira com a pediatra se a dose do Tylenol em Ajustes (1,2 mL) ainda vale.');
      igual(lembreteTylenol(montar([], t('25', '12:00'), {}, [])), '');
      verdade(!med.avisos(ctx, t('25', '12:00'), { altura: 70 }, '').some((x) => x.info), 'sem peso');
      verdade(!med.avisos(ctx, t('25', '12:00'), { peso: 7.3 }, 'ev-x').some((x) => x.info), 'editando');
    });
  }
}
