// Tela Ajustes: dados do bebê, remédios, tela inicial, aparência, este celular e o histórico de ajustes.

import * as store from '../store.js';
import { lerRemedios, tipoDoRemedio, corPara, MODOS, HORA_REF_PADRAO, horaValida } from '../tipos/remedio.js';
import { descreverAjuste } from '../tipos/ajuste.js';
import { TEMAS, AUTOMATICO, lerEscolha, temaEmUso, amostra } from '../temas.js';
import { fmtHora, fmtData, chaveDia, deDataHoraSP, numero, isoSP, lerBotoesInicio, aplicarBotoesInicio, textoBotoesInicio, idadeTexto } from '../regras.js';
import { app, estado, ctx, urlDoConfig, TIPOS, TODOS_TIPOS, ICONES, esc, quandoCurto, toast, VERSAO, instalado, textoSyncDetalhado, textoVersaoBackend, textoAgenda, estiloCor, blocosAbertos, bloco, cabecaBloco, decimal, render } from './comum.js';
import { botoesPadrao, idsPadraoInicio } from './inicio.js';

export let limiteAjustes = 10; // itens visíveis no Histórico de ajustes
export function vistaAjustes() {
  const c = estado.config;
  const nome = String(c.nome_bebe || '').trim();
  const limite = String(c.febre_limite_c || '37.8').replace('.', ',');
  const ajustes = ctx.eventos.filter((e) => e.tipo === 'ajuste');
  const ultimoAjuste = ajustes.at(-1);
  const emUso = remediosNaLista().emUso.length;
  return `
    <div class="blocos ajustes">
      ${bloco('bebe', cabecaBloco('Bebê', [nome || 'Sem nome', idadeTexto(c.nascimento, ctx.agora), `febre a partir de ${limite} °C`].filter(Boolean).join(' · ')), formBebe())}
      ${bloco('remedios', cabecaBloco('Remédios', emUso === 1 ? '1 em uso' : `${emUso} em uso`), conteudoRemedios())}
      ${bloco('inicio', cabecaBloco('Tela inicial', resumoBotoesInicio()), conteudoBotoesInicio())}
      ${bloco('historico-ajustes', cabecaBloco('Histórico de ajustes', ultimoAjuste
        ? `Última mudança: ${quandoCurto(ultimoAjuste.t, ctx.agora)}${ultimoAjuste.quem ? ` · ${ultimoAjuste.quem}` : ''}`
        : 'Nenhuma mudança ainda'), conteudoHistoricoAjustes())}
      ${bloco('aparencia', cabecaBloco('Aparência', textoAparencia()), conteudoAparencia())}
      ${bloco('celular', cabecaBloco('Este celular', [store.lerApelido(), textoSyncCurto()].filter(Boolean).join(' · ')), conteudoCelular())}
    </div>`;
}

/** Fase 27: tema deste celular (não vai para a planilha; cada um escolhe o seu). */
export function textoAparencia() {
  const escolha = lerEscolha();
  const tema = temaEmUso(escolha, chaveDia(Date.now()));
  return escolha === AUTOMATICO ? `Automático · hoje: ${tema.nome}` : tema.nome;
}

export function conteudoAparencia() {
  const escolha = lerEscolha();
  const hoje = temaEmUso(AUTOMATICO, chaveDia(Date.now()));
  const opcao = (valor, nome, detalhe, cores) => `
    <button type="button" class="tema-opcao ${escolha === valor ? 'tema-opcao--ativo' : ''}" data-acao="tema" data-tema="${esc(valor)}" aria-pressed="${escolha === valor}">
      <span class="tema-amostra" aria-hidden="true">${cores.map((c) => `<i style="background:${c}"></i>`).join('')}</span>
      <span class="tema-nome">${esc(nome)}${detalhe ? `<small>${esc(detalhe)}</small>` : ''}</span>
    </button>`;
  return `
    <p class="ajuda">Só neste celular: cada um escolhe o seu. O claro e o escuro continuam seguindo o celular.</p>
    <div class="temas">
      ${opcao(AUTOMATICO, 'Automático', `um por dia, em sequência · hoje: ${hoje.nome}`, amostra(hoje))}
      ${TEMAS.map((t) => opcao(t.id, t.nome, t.padrao ? 'o de sempre' : '', amostra(t))).join('')}
    </div>`;
}

export const textoSyncCurto = () => {
  const s = estado.sync;
  if (s.pendentes) return `${s.pendentes} esperando internet`;
  return s.ultima ? `sincronizado às ${fmtHora(s.ultima)}` : '';
};

export function formBebe() {
  const c = estado.config;
  return `
    <form class="form" data-form="config">
      <label class="campo">
        <span>Nome do bebê</span>
        <input name="nome_bebe" maxlength="40" autocomplete="off" value="${esc(c.nome_bebe || '')}" placeholder="O primeiro nome aparece no topo da tela">
      </label>
      <label class="campo">
        <span>Data de nascimento</span>
        <input name="nascimento" type="date" max="${chaveDia(Date.now())}" value="${esc(/^\d{4}-\d{2}-\d{2}$/.test(c.nascimento || '') ? c.nascimento : '')}">
        <small>Para mostrar a idade no Relatório para a consulta.</small>
      </label>
      <label class="campo">
        <span>Febre a partir de (°C)</span>
        <input name="febre_limite_c" inputmode="decimal" value="${decimal(c.febre_limite_c)}" placeholder="37,8">
      </label>
      <button class="botao botao--cheio" type="submit">Salvar</button>
    </form>`;
}

/** Linha de cima do bloco Tela inicial. */
export function resumoBotoesInicio() {
  const prefs = lerBotoesInicio(estado.config);
  const existentes = new Set(idsPadraoInicio());
  const ocultos = prefs.ocultos.filter((id) => existentes.has(id)).length;
  const propria = textoBotoesInicio({ ordem: aplicarBotoesInicio([...existentes].map((id) => ({ id })), prefs, true).map((x) => x.id), ocultos: [] }, [...existentes]);
  const partes = [ocultos ? (ocultos === 1 ? '1 botão escondido' : `${ocultos} botões escondidos`) : 'Todos os botões aparecem'];
  if (propria) partes.push('ordem escolhida');
  return partes.join(' · ');
}

/** Ajustes → Tela inicial: mostrar/esconder e subir/descer cada botão (grandes e faixa, cada um no seu grupo). */
export function conteudoBotoesInicio() {
  const prefs = lerBotoesInicio(estado.config);
  const { grandes, faixa } = botoesPadrao();
  const linha = (t) => `
    <li class="ordem-item" data-id="${esc(t.id)}" ${estiloCor(t)}>
      <span class="icone icone--pequeno">${t.icone}</span>
      <span class="ordem-textos">
        <span class="ordem-nome">${esc(t.rotulo)}</span>
        ${t.naInicio && !t.naInicio(ctx) ? '<small class="ajuda">Só aparece durante o tratamento</small>' : ''}
      </span>
      <label class="ordem-mostrar"><input type="checkbox" name="mostrar" ${prefs.ocultos.includes(t.id) ? '' : 'checked'}><span>Mostrar</span></label>
      <span class="ordem-setas">
        <button type="button" class="ordem-mover" data-acao="mover" data-dir="-1" aria-label="Subir ${esc(t.rotulo)}">${ICONES.subir}</button>
        <button type="button" class="ordem-mover" data-acao="mover" data-dir="1" aria-label="Descer ${esc(t.rotulo)}">${ICONES.descer}</button>
      </span>
    </li>`;
  const grupo = (titulo, lista) => `
    <p class="ordem-titulo">${esc(titulo)}</p>
    <ul class="lista ordem">${aplicarBotoesInicio(lista, prefs, true).map(linha).join('')}</ul>`;
  return `
    <form class="form" data-form="inicio">
      <p class="ajuda">Escolha o que aparece na tela inicial e em que ordem. Vale para os dois celulares.
        O que ficar escondido continua no Histórico e no filtro, e os horários continuam no card PRÓXIMO.</p>
      ${grupo('Botões grandes', grandes)}
      ${grupo('Remédios e saúde', faixa)}
      <button class="botao botao--cheio" type="submit">Salvar</button>
      <button class="botao botao--leve" type="button" data-acao="inicio-padrao">Voltar ao padrão</button>
    </form>`;
}

/** Grava a escolha da tela inicial (texto da config) e registra o antes e o depois. */
export function salvarBotoesInicio(texto) {
  const antes = String(estado.config.inicio_botoes ?? '');
  if (antes === texto) return toast('Nada mudou');
  registrarAjuste('config:inicio_botoes', antes, texto);
  store.salvarConfig('inicio_botoes', texto);
  toast('Tela inicial atualizada');
  render();
}

/** Remédios em uso (Tylenol e cadastrados ativos) e encerrados. Um remédio antigo do código sem doses nem plano não aparece. */
export function remediosNaLista() {
  const cadastrados = lerRemedios(estado.config)
    .filter((r) => !r.tipo || ctx.doTipo(r.tipo).length || ctx.plano(r.tipo))
    .map((r) => ({ id: tipoDoRemedio(r), r }));
  return {
    emUso: [...cadastrados.filter((x) => x.r.ativo), { id: 'tylenol' }],
    encerrados: cadastrados.filter((x) => !x.r.ativo)
  };
}

export function conteudoRemedios() {
  const { emUso, encerrados } = remediosNaLista();
  const item = (x) => blocoRemedio(x);
  return `
    <p class="ajuda">Toque num remédio para ver e mudar a dose, o jeito de dar e os horários.</p>
    <div class="blocos blocos--dentro">
      ${emUso.map(item).join('')}
      ${bloco('rem:novo', cabecaBloco('+ Adicionar remédio', 'Vitamina, antibiótico, xarope…'), formRemedio(null), 'bloco--novo')}
      ${encerrados.length ? bloco('encerrados', cabecaBloco('Tratamentos encerrados', `${encerrados.length} · as doses continuam no Histórico`),
        `<div class="blocos blocos--dentro">${encerrados.map(item).join('')}</div>`, 'bloco--encerrados') : ''}
    </div>`;
}

export const num = (v) => (v === null || v === undefined ? '' : String(v).replace('.', ','));
export const descricaoRemedio = (x) => [
  x.modo === 'intervalo' && x.cadaH ? `A cada ${num(x.cadaH)}h` : x.modo === 'diario' ? `1 vez por dia (até ${x.horaRef})` : MODOS[x.modo],
  x.dose
].filter(Boolean).join(' · ');

/** Um remédio da lista: linha com nome e resumo; dentro, tudo dele. */
export function blocoRemedio({ id, r }) {
  const tipo = TIPOS[id];
  if (!tipo) return '';
  const c = estado.config;
  let detalhe = '';
  let conteudo = '';
  if (r) {
    detalhe = descricaoRemedio(r);
    conteudo = formRemedio(r) + (r.modo === 'fixo' && r.ativo ? formPlano(tipo) : '');
  } else if (id === 'tylenol') {
    const gotas = c.tylenol_apresentacao === 'gotas';
    const dose = gotas ? (c.tylenol_dose_gotas ? `${c.tylenol_dose_gotas} gotas` : '') : (c.tylenol_dose_ml ? `${num(c.tylenol_dose_ml)} mL` : '');
    detalhe = ['Só se precisar', gotas ? 'Paracetamol gotas' : 'Tylenol Bebê', dose].filter(Boolean).join(' · ');
    conteudo = formTylenol();
  }
  return bloco(`rem:${id}`, cabecaBloco(tipo.rotulo, detalhe, tipo.icone), conteudo, 'bloco--remedio', estiloCor(tipo));
}

export function formTylenol() {
  const c = estado.config;
  return `
    <form class="form" data-form="config">
      <div class="campo">
        <span>Remédio em uso</span>
        <div class="seg seg--largo">
          <label><input type="radio" name="tylenol_apresentacao" value="suspensao" ${c.tylenol_apresentacao === 'gotas' ? '' : 'checked'}><span>Tylenol Bebê</span></label>
          <label><input type="radio" name="tylenol_apresentacao" value="gotas" ${c.tylenol_apresentacao === 'gotas' ? 'checked' : ''}><span>Paracetamol gotas</span></label>
        </div>
        <small>As concentrações são diferentes (100 mg/mL e 200 mg/mL): a dose de um não vale para o outro. Ao trocar de remédio, troque aqui.</small>
      </div>
      <label class="campo">
        <span>Tylenol Bebê (100 mg/mL): dose em mL</span>
        <input name="tylenol_dose_ml" inputmode="decimal" value="${decimal(c.tylenol_dose_ml)}" placeholder="Como orientado pelo pediatra">
        <small>Para bebês com menos de 11 kg ou 2 anos, a bula pede orientação médica.</small>
      </label>
      <label class="campo">
        <span>Paracetamol em gotas (200 mg/mL): dose em gotas</span>
        <input name="tylenol_dose_gotas" inputmode="numeric" value="${esc(c.tylenol_dose_gotas || '')}" placeholder="Como na receita do pediatra">
        <small>A dose do remédio em uso já vem preenchida ao registrar.</small>
      </label>
      <label class="campo">
        <span>Máximo de doses em 24 horas</span>
        <input name="tylenol_max_24h" inputmode="numeric" value="${esc(c.tylenol_max_24h || '')}" placeholder="${c.tylenol_apresentacao === 'gotas' ? 'Conforme a bula das gotas' : 'A bula do Tylenol Bebê diz 5'}">
        <small>${c.tylenol_max_24h ? 'Confira sempre com a bula do remédio em uso ou a orientação médica.' : 'Ainda não preenchido. Preencha conforme a bula ou a orientação médica.'}</small>
      </label>
      <button class="botao botao--cheio" type="submit">Salvar</button>
    </form>`;
}

/** Horários fixos de um remédio (aba planos). */
export function formPlano(tipo) {
  const plano = ctx.plano(tipo.id);
  const linhas = plano ? plano.horarios.map((t) => `${fmtData(t)}/${chaveDia(t).slice(0, 4)} ${fmtHora(t)}`).join('\n') : '';
  const resumo = plano && plano.horarios.length
    ? `${plano.horarios.length} horários · de ${quandoCurto(plano.horarios[0])} a ${quandoCurto(plano.horarios.at(-1))}`
    : 'Nenhum plano ativo';
  return `
    <form class="form form--plano" data-form="plano" data-tipo="${tipo.id}">
      <strong>Horários do plano</strong>
      <p class="ajuda">${esc(resumo)}</p>
      <label class="campo">
        <span>Um horário por linha (dia/mês/ano hora)</span>
        <textarea name="horarios" rows="6" spellcheck="false" placeholder="25/10/2026 08:00">${esc(linhas)}</textarea>
      </label>
      <p class="ajuda">Os horários ficam fixos: uma dose atrasada não muda as próximas.</p>
      <div class="botoes">
        <button class="botao botao--cheio" type="submit">Salvar plano</button>
        ${plano ? '<button class="botao botao--leve" type="button" data-acao="desativar-plano">Encerrar plano</button>' : ''}
      </div>
    </form>`;
}

export function conteudoCelular() {
  const chave = store.lerChave();
  return `
    <form class="form" data-form="apelido">
      <label class="campo">
        <span>Seu apelido</span>
        <input name="apelido" maxlength="20" autocomplete="off" value="${esc(store.lerApelido())}">
        <small>Aparece no Histórico ao lado do que você registrar.</small>
      </label>
      <button class="botao botao--cheio" type="submit">Salvar apelido</button>
    </form>
    <div class="form form--separado">
      <div class="linha-chave">
        <div>
          <span class="rotulo-pequeno">Chave de acesso</span>
          <code id="chave" data-chave="${esc(chave)}">${esc(mascarar(chave))}</code>
        </div>
        <button class="botao botao--leve" type="button" data-acao="mostrar-chave">Mostrar</button>
      </div>
      <button class="botao botao--cheio" type="button" data-acao="compartilhar">${ICONES.compartilhar} Compartilhar link de acesso</button>
      <button class="botao botao--leve" type="button" data-acao="copiar-link">Copiar link</button>
      <p class="ajuda">Quem tiver o link consegue ver e registrar. Envie só para quem cuida do bebê.</p>
    </div>
    ${instalado() ? '' : `
    <div class="form form--separado instalar">
      <strong>Instalar na tela de início</strong>
      <p class="ajuda"><b>iPhone (Safari):</b> toque em <b>Copiar link</b> acima. Depois toque em Compartilhar
        <span class="simbolo">${ICONES.compartilhar}</span> → <b>Adicionar à Tela de Início</b> → <b>Adicionar</b>.
        Abra pelo ícone novo e cole o link quando pedir (o iPhone guarda o app separado do Safari).</p>
      <p class="ajuda"><b>Android (Chrome):</b> menu <b>⋮</b> → <b>Adicionar à tela inicial</b> (ou <b>Instalar app</b>).</p>
    </div>`}
    <div class="form form--separado">
      <p class="ajuda" id="status-sync">${esc(textoSyncDetalhado())}</p>
      <button class="botao botao--leve" type="button" data-acao="sync">${ICONES.sync} Sincronizar agora</button>
      <p class="ajuda versao">Versão ${esc(VERSAO)} · o app se atualiza sozinho</p>
      <p class="ajuda versao" id="versao-backend">${esc(textoVersaoBackend())}</p>
      <p class="ajuda versao" id="agenda-google">${esc(textoAgenda())}</p>
    </div>`;
}

/** Horários de meia em meia hora (05:00 a 23:00), sempre em 24h; inclui o atual se for "quebrado". */
export function opcoesHoraRef(atual) {
  const lista = [];
  for (let m = 5 * 60; m <= 23 * 60; m += 30) lista.push(`${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`);
  if (!lista.includes(atual)) lista.push(atual), lista.sort();
  return lista.map((h) => `<option value="${h}" ${h === atual ? 'selected' : ''}>${h}</option>`).join('');
}

/** Formulário de um remédio cadastrado (config.remedios); r = null para um remédio novo. */
export function formRemedio(r) {
  const modo = r?.modo || 'intervalo';
  return `
    <form class="form" data-form="remedio" data-id="${esc(r?.id || '')}">
      <label class="campo">
        <span>Nome</span>
        <input name="nome" maxlength="40" autocomplete="off" value="${esc(r?.nome || '')}" placeholder="Ex.: Vitamina D">
      </label>
      <label class="campo">
        <span>Dose</span>
        <input name="dose" maxlength="40" autocomplete="off" value="${esc(r?.dose || '')}" placeholder="Como na receita, ex. 4 mL ou 2 gotas">
        <small>Já vem preenchida ao registrar.</small>
      </label>
      <div class="campo">
        <span>Como dar</span>
        <div class="seg seg--largo">
          ${Object.entries(MODOS).map(([id, rotulo]) => `<label><input type="radio" name="modo" value="${id}" ${modo === id ? 'checked' : ''}><span>${esc(rotulo.replace('A cada X horas', 'A cada X h'))}</span></label>`).join('')}
        </div>
        <small class="so-fixo">Horários fixos: depois de salvar, os horários do plano aparecem logo abaixo deste formulário.</small>
        <small class="so-se_precisar">Só se precisar: nunca aparece como próximo; o app só mostra quando está liberado.</small>
        <small class="so-diario">1 vez por dia: mostra se já foi dada hoje. Passando da hora abaixo sem registro, aparece como próximo.</small>
      </div>
      <label class="campo so-diario">
        <span>Avisar se não for dada até</span>
        <select name="horaRef">${opcoesHoraRef(r?.horaRef || HORA_REF_PADRAO)}</select>
      </label>
      <label class="campo so-intervalo">
        <span>A cada quantas horas</span>
        <input name="cadaH" inputmode="decimal" value="${esc(num(r?.cadaH))}" placeholder="Ex.: 8">
      </label>
      <label class="campo">
        <span>Intervalo mínimo entre doses (horas)</span>
        <input name="minimoH" inputmode="decimal" value="${esc(num(r?.minimoH))}" placeholder="Opcional">
        <small>Avisa se alguém registrar antes disso.</small>
      </label>
      <label class="campo">
        <span>Máximo de doses em 24 horas</span>
        <input name="maxDia" inputmode="numeric" value="${esc(num(r?.maxDia))}" placeholder="Opcional, conforme a bula">
      </label>
      <label class="campo">
        <span>Lembrete na hora de registrar</span>
        <input name="lembrete" maxlength="200" autocomplete="off" value="${esc(r?.lembrete || '')}" placeholder="Opcional, ex. dar depois de mamar">
      </label>
      <button class="botao botao--cheio" type="submit">${r ? 'Salvar alterações' : 'Adicionar remédio'}</button>
      ${r ? `<button class="botao botao--perigo" type="button" data-acao="encerrar-remedio" data-id="${esc(r.id)}">${r.ativo ? 'Encerrar remédio' : 'Reativar remédio'}</button>
      <p class="ajuda">${r.ativo ? 'Encerrar tira o remédio da tela inicial. As doses continuam no Histórico.' : 'Reativar volta o remédio para a tela inicial.'}</p>
      ${ctx.doTipo(tipoDoRemedio(r)).length ? '' : `<button class="botao botao--perigo" type="button" data-acao="excluir-remedio" data-id="${esc(r.id)}">Excluir remédio</button>
      <p class="ajuda">Só aparece para remédio sem nenhuma dose registrada (ex. cadastrado por engano).</p>`}` : ''}
    </form>`;
}

// ---------------------------------------------------------------------------
// Histórico de ajustes (tipo interno "ajuste" na aba eventos; ver js/tipos/ajuste.js)
// ---------------------------------------------------------------------------

/** Registra uma mudança de Ajustes com o antes e o depois (crus). Nada é gravado se não mudou. */
export function registrarAjuste(chave, antes, depois) {
  if (String(antes ?? '') === String(depois ?? '')) return;
  store.adicionarEvento('ajuste', Date.now(), { chave, antes: String(antes ?? ''), depois: String(depois ?? '') });
}

/** Horários (ms ou ISO) → JSON de ISO em ordem, ou '' sem plano. */
export const planoTexto = (horarios) => {
  const lista = (horarios || []).map((t) => (typeof t === 'number' ? t : Date.parse(t))).filter(Number.isFinite).sort((a, b) => a - b);
  return lista.length ? JSON.stringify(lista.map((t) => isoSP(t))) : '';
};

/** Salva um plano de horários e registra o antes e o depois. Devolve false se nada mudou. */
export function salvarPlanoComAjuste(tipo, horarios) {
  const antes = planoTexto(ctx.plano(tipo)?.horarios);
  const depois = planoTexto(horarios);
  if (antes === depois) return false;
  registrarAjuste(`plano:${tipo}`, antes, depois);
  store.salvarPlano(tipo, horarios);
  return true;
}

export function conteudoHistoricoAjustes() {
  // ctx.eventos já vem em ordem (horário, criação; empates na ordem em que foram gravados): basta inverter.
  const lista = ctx.eventos.filter((e) => e.tipo === 'ajuste').reverse();
  const nomes = Object.fromEntries(TODOS_TIPOS.map((t) => [t.id, t.rotulo]));
  const itens = lista.slice(0, limiteAjustes).map((e) => {
    const d = descreverAjuste(e.dados, nomes);
    return `
      <li class="ajuste-item">
        <p class="ajuste-quando">${esc(quandoCurto(e.t, ctx.agora))}${e.quem ? ` · ${esc(e.quem)}` : ''}</p>
        <p class="ajuste-rotulo">${esc(d.rotulo)}</p>
        <p class="ajuste-valores"><span class="ajuste-antes">${esc(d.antes)}</span> <span aria-label="mudou para">→</span> <span>${esc(d.depois)}</span></p>
        <button class="botao botao--leve botao--pequeno" type="button" data-acao="voltar-ajuste" data-id="${esc(e.id)}" aria-label="Voltar ao valor anterior">Voltar</button>
      </li>`;
  }).join('');
  return `
      ${lista.length ? `
        <ul class="lista ajustes-lista">${itens}</ul>
        ${lista.length > limiteAjustes ? `<button class="botao botao--leve" type="button" data-acao="mais-ajustes">Ver mais (${lista.length - limiteAjustes})</button>` : ''}
      ` : '<p class="ajuda">As mudanças feitas aqui em Ajustes aparecem nesta lista, com quem mudou, quando, o valor de antes e o de depois.</p>'}`;
}

/** Volta ao valor de antes de um ajuste. A volta também fica registrada. */
export function voltarAjuste(evento) {
  const { chave = '', antes = '' } = evento.dados || {};
  const [grupo, ...resto] = chave.split(':');
  const alvo = resto.join(':');
  if (grupo === 'config') {
    const atual = String(estado.config[alvo] ?? '');
    if (atual === antes) return toast('Já está com esse valor');
    registrarAjuste(chave, atual, antes);
    store.salvarConfig(alvo, antes);
  } else if (grupo === 'remedio') {
    const lista = lerRemedios(estado.config);
    const i = lista.findIndex((x) => x.id === alvo);
    let def = null;
    try { def = antes ? JSON.parse(antes) : null; } catch { return toast('Não foi possível voltar este ajuste'); }
    if (!def) {
      if (i < 0) return toast('Já está assim');
      if (ctx.doTipo(tipoDoRemedio(lista[i])).length) return toast('Esse remédio já tem doses. Em vez de excluir, use Encerrar.', 4000);
      lista.splice(i, 1);
    } else if (i >= 0) lista[i] = def;
    else lista.push(def);
    if (JSON.stringify(lerRemedios({ remedios: JSON.stringify(lista) })) === JSON.stringify(lerRemedios(estado.config))) {
      return toast('Já está com esse valor');
    }
    salvarRemedios(lista);
  } else if (grupo === 'plano') {
    let horarios = [];
    try { horarios = antes ? JSON.parse(antes) : []; } catch { return toast('Não foi possível voltar este ajuste'); }
    if (!salvarPlanoComAjuste(alvo, horarios)) return toast('Já está com esse valor');
  } else {
    return toast('Não foi possível voltar este ajuste');
  }
  toast('Voltou ao valor anterior');
  render();
}

/** Grava a lista inteira de remédios (aba config, chave "remedios") e registra o que mudou em cada um. */
export function salvarRemedios(lista) {
  const antes = new Map(lerRemedios(estado.config).map((r) => [r.id, JSON.stringify(r)]));
  const depois = new Map(lerRemedios({ remedios: JSON.stringify(lista) }).map((r) => [r.id, JSON.stringify(r)]));
  for (const id of new Set([...antes.keys(), ...depois.keys()])) {
    registrarAjuste(`remedio:${id}`, antes.get(id) || '', depois.get(id) || '');
  }
  store.salvarConfig('remedios', JSON.stringify(lista));
}

export function salvarFormRemedio(form) {
  const lista = lerRemedios(estado.config);
  const nome = form.nome.value.trim().slice(0, 40);
  const modo = MODOS[form.modo.value] ? form.modo.value : 'intervalo';
  const ler = (campo) => (form[campo].value.trim() ? numero(form[campo].value) : null);
  const cadaH = ler('cadaH');
  const minimoH = ler('minimoH');
  const maxDia = ler('maxDia');
  if (!nome) return toast('Escreva o nome do remédio');
  if (lista.some((x) => x.nome.toLowerCase() === nome.toLowerCase() && x.id !== form.dataset.id)) return toast('Já existe um remédio com esse nome');
  if (modo === 'intervalo' && (cadaH === null || cadaH < 0.5 || cadaH > 72)) return toast('Diga de quantas em quantas horas (ex.: 8)');
  if (form.cadaH.value.trim() && cadaH === null) return toast('Confira as horas (ex.: 8)');
  if (form.minimoH.value.trim() && (minimoH === null || minimoH <= 0 || minimoH > 72)) return toast('Confira o intervalo mínimo em horas (ex.: 6)');
  if (form.maxDia.value.trim() && (maxDia === null || !Number.isInteger(maxDia) || maxDia < 1 || maxDia > 24)) return toast('O máximo em 24 horas precisa ser um número inteiro');
  const dados = {
    nome,
    dose: form.dose.value.trim().slice(0, 40),
    modo,
    cadaH: modo === 'intervalo' ? cadaH : null,
    horaRef: modo === 'diario' ? (horaValida(form.horaRef.value) ? form.horaRef.value : HORA_REF_PADRAO) : null,
    minimoH,
    maxDia,
    lembrete: form.lembrete.value.trim().slice(0, 200)
  };
  const atual = lista.find((x) => x.id === form.dataset.id);
  if (atual) Object.assign(atual, dados);
  else {
    const novo = { id: Date.now().toString(36), ativo: true, cor: corPara(lista.length), ...dados };
    lista.push(novo);
    // Fecha o "Adicionar" e abre o remédio novo (para um de horários fixos, os horários do plano estão nele).
    blocosAbertos.delete('rem:novo');
    blocosAbertos.add(`rem:${tipoDoRemedio(novo)}`);
  }
  salvarRemedios(lista);
  toast(atual ? 'Remédio salvo' : modo === 'fixo' ? 'Remédio adicionado. Preencha os horários do plano logo abaixo.' : 'Remédio adicionado', modo === 'fixo' && !atual ? 4500 : 2800);
  render();
}

export const mascarar = (k) => (k ? `••••••••${k.slice(-4)}` : '—');

/** "25/10/2026 01:30" ou "25/10 01:30" → milissegundos. */
export function lerLinhaHorario(linha, anoPadrao) {
  const m = linha.trim().match(/^(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\s+(?:às\s+)?(\d{1,2})[:h](\d{2})$/i);
  if (!m) return NaN;
  let [, d, mes, ano, h, min] = m;
  ano = ano ? (ano.length === 2 ? `20${ano}` : ano) : anoPadrao;
  const dia = `${ano}-${mes.padStart(2, '0')}-${d.padStart(2, '0')}`;
  if (Number(h) > 23 || Number(min) > 59) return NaN;
  return deDataHoraSP(dia, `${h.padStart(2, '0')}:${min}`);
}

export function salvarFormAjustes(form) {
  const tipoForm = form.dataset.form;
  if (tipoForm === 'config') {
    // Cada bloco de Ajustes tem só alguns campos: grava só os que estão neste formulário.
    const CHAVES = ['nome_bebe', 'nascimento', 'febre_limite_c', 'tylenol_max_24h', 'tylenol_apresentacao', 'tylenol_dose_ml',
      'tylenol_dose_gotas'];
    const valores = {};
    for (const chave of CHAVES) if (form.elements[chave]) valores[chave] = String(form.elements[chave].value ?? '').trim();
    if ('tylenol_apresentacao' in valores) valores.tylenol_apresentacao = valores.tylenol_apresentacao === 'gotas' ? 'gotas' : 'suspensao';
    for (const chave of ['tylenol_dose_ml']) {
      if (!(chave in valores)) continue;
      const dose = numero(valores[chave]);
      if (valores[chave] && (dose === null || dose <= 0 || dose > 10)) {
        return toast('Confira a dose em mL (ex.: 1,2)');
      }
      valores[chave] = valores[chave] ? String(dose) : '';
    }
    if (valores.tylenol_dose_gotas && !(/^\d+$/.test(valores.tylenol_dose_gotas) && Number(valores.tylenol_dose_gotas) >= 1 && Number(valores.tylenol_dose_gotas) <= 60)) {
      return toast('A dose em gotas precisa ser um número inteiro (ex.: 7)');
    }
    if (valores.nascimento && (!/^\d{4}-\d{2}-\d{2}$/.test(valores.nascimento) || valores.nascimento > chaveDia(Date.now()))) {
      return toast('Confira a data de nascimento');
    }
    if (valores.febre_limite_c && (numero(valores.febre_limite_c) === null || numero(valores.febre_limite_c) < 36 || numero(valores.febre_limite_c) > 40)) {
      return toast('Confira o limite de febre (ex.: 37,8)');
    }
    if (valores.tylenol_max_24h && !/^\d+$/.test(valores.tylenol_max_24h)) {
      return toast('O máximo de doses precisa ser um número inteiro');
    }
    if ('febre_limite_c' in valores) valores.febre_limite_c = valores.febre_limite_c ? String(numero(valores.febre_limite_c)) : '';
    let mudou = 0;
    for (const [chave, valor] of Object.entries(valores)) {
      const antes = String(estado.config[chave] ?? '');
      if (antes !== valor) {
        registrarAjuste(`config:${chave}`, antes, valor);
        store.salvarConfig(chave, valor);
        mudou++;
      }
    }
    toast(mudou ? 'Ajustes salvos' : 'Nada mudou');
    render();
  } else if (tipoForm === 'inicio') {
    const itens = [...form.querySelectorAll('.ordem-item')];
    salvarBotoesInicio(textoBotoesInicio({
      ordem: itens.map((li) => li.dataset.id),
      ocultos: itens.filter((li) => !li.querySelector('[name="mostrar"]').checked).map((li) => li.dataset.id)
    }, idsPadraoInicio()));
  } else if (tipoForm === 'remedio') {
    salvarFormRemedio(form);
  } else if (tipoForm === 'plano') {
    const ano = chaveDia(Date.now()).slice(0, 4);
    const linhas = form.horarios.value.split('\n').map((l) => l.trim()).filter(Boolean);
    const invalidas = [];
    const horarios = linhas.map((l) => {
      const t = lerLinhaHorario(l, ano);
      if (!Number.isFinite(t)) invalidas.push(l);
      return t;
    });
    if (invalidas.length) return toast(`Não entendi: “${invalidas[0]}”. Use 25/10/2026 08:00`, 4500);
    if (!horarios.length) return toast('Escreva pelo menos um horário');
    salvarPlanoComAjuste(form.dataset.tipo, [...new Set(horarios)].sort((a, b) => a - b));
    toast('Plano salvo');
    render();
  } else if (tipoForm === 'apelido') {
    const nome = form.apelido.value.trim().slice(0, 20);
    if (!nome) return toast('Escreva um apelido');
    store.salvarApelido(nome);
    toast('Apelido salvo');
  }
}

export function linkDeAcesso() {
  let hash = `k=${encodeURIComponent(store.lerChave())}`;
  if (!urlDoConfig && store.urlBackendDoLink()) hash += `&u=${encodeURIComponent(store.urlBackendDoLink())}`;
  // ?v= diferente a cada envio: o WhatsApp trata como link novo e monta a prévia com imagem de novo.
  return `${location.origin}${location.pathname}?v=${Date.now().toString(36)}#${hash}`;
}

export async function copiarLink() {
  const link = linkDeAcesso();
  try {
    await navigator.clipboard.writeText(link);
    toast('Link copiado');
  } catch {
    prompt('Copie o link:', link);
  }
}

export async function compartilharLink() {
  const link = linkDeAcesso();
  const nome = String(estado.config.nome_bebe || '').trim();
  const texto = nome ? `Rotina de ${nome}` : 'Rotina do bebê';
  try {
    if (navigator.share) {
      await navigator.share({ title: texto, text: `${texto} — abra este link no celular:`, url: link });
      return;
    }
  } catch (e) {
    if (e.name === 'AbortError') return;
  }
  try {
    await navigator.clipboard.writeText(link);
    toast('Link copiado. Cole na conversa com quem vai usar.');
  } catch {
    prompt('Copie o link:', link);
  }
}

// ---------------------------------------------------------------------------
// Folha de registro / edição
// ---------------------------------------------------------------------------


export const mostrarMaisAjustes = () => { limiteAjustes += 20; };
