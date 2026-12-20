// Telas e navegação: início do app, atualização automática, desenho da tela e ações (toques e formulários).
// Cada tela fica em js/telas/; o que é comum a elas, em js/telas/comum.js. Dados só pelo store.js.

import * as store from './store.js';
import { lerRemedios, tipoDoRemedio } from './tipos/remedio.js';
import { PERIODO_PADRAO } from './relatorio.js';
import { PERIODO_FAMILIA } from './familia.js';
import { lerEscolha, aplicarTema, escolherTema } from './temas.js';
import { comidas } from './comidas.js';
import { fmtHora, fmtDataLonga, chaveDia } from './regras.js';
import { aoRedesenhar, app, folha, estado, ctx, vista, urlDoConfig, TIPOS, ICONES, esc, maiuscula, contexto, toast, CONFERIR_ANTES_MS, ESPERA_CONFERIR_MS, VERSAO, instalado, ultimoHtml, textoSyncDetalhado, textoVersaoBackend, textoAgenda, blocosAbertos, definirEstado, definirVista, definirUrlDoConfig, definirUltimoHtml, atualizarContexto } from './telas/comum.js';
import { vistaInicio } from './telas/inicio.js';
import { vistaHistorico, depoisDeDesenhar, definirFiltroHistorico, definirFiltroDesenhado } from './telas/historico.js';
import { imprimindo, vistaResumo, vistaComidas, vistaMarcos, compartilharMarcos, vistaFamilia, compartilharRetrospectiva, compartilharFamilia, vistaRelatorio, imprimirRelatorio, compartilharRelatorio, definirDetalhesAbertos, definirDiasRelatorio, definirDiasFamilia } from './telas/resumo.js';
import { vistaAjustes, salvarBotoesInicio, salvarPlanoComAjuste, voltarAjuste, salvarRemedios, mascarar, salvarFormAjustes, copiarLink, compartilharLink, mostrarMaisAjustes } from './telas/ajustes.js';
import { abrirFolha } from './telas/folha.js';

function lerLink() {
  const p = new URLSearchParams(location.hash.slice(1));
  const k = p.get('k');
  const u = p.get('u');
  if (k) store.salvarChave(k.trim());
  if (u) store.salvarUrlBackend(u.trim());
  // Limpa a chave, o ?v= (prévia do WhatsApp) e o ?atualizar= da barra de endereço.
  const busca = new URLSearchParams(location.search);
  busca.delete('v');
  busca.delete('atualizar');
  const resto = busca.toString();
  if (k || u || location.search !== (resto ? `?${resto}` : '')) {
    history.replaceState(null, '', location.pathname + (resto ? `?${resto}` : ''));
  }
}

// ---------------------------------------------------------------------------
// Atualização automática (versão vem da <meta name="versao">, gravada na publicação)
// ---------------------------------------------------------------------------

const CHECAR_VERSAO_MS = 5 * 60 * 1000;
let avisoAtualizacao = null;

const ssLer = (k) => { try { return sessionStorage.getItem(k); } catch { return null; } };
const ssGravar = (k, v) => { try { sessionStorage.setItem(k, v); } catch { /* sem armazenamento */ } };

async function versaoPublicada() {
  try {
    const r = await fetch(`versao.json?t=${Date.now()}`, { cache: 'no-store' });
    return r.ok ? (await r.json()).versao || null : null;
  } catch { return null; }
}

/** Recarrega por um endereço novo, para o celular não reaproveitar a página guardada. */
function recarregarPara(versao, forcar = false) {
  if (!forcar && ssLer('rb_atualizando') === versao) return false; // já tentou: evita repetir sem parar
  ssGravar('rb_atualizando', versao);
  location.replace(`${location.pathname}?atualizar=${encodeURIComponent(versao)}`);
  return true;
}

const ocupado = () => folha.open || /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || '');

/** silencioso: ao abrir ou voltar para o app, recarrega direto se ninguém estiver digitando. */
async function verificarAtualizacao(silencioso) {
  if (VERSAO === 'dev') return;
  const nova = await versaoPublicada();
  if (!nova || nova === VERSAO) return;
  if (silencioso && !ocupado() && recarregarPara(nova)) return;
  mostrarAvisoAtualizacao(nova);
}

function mostrarAvisoAtualizacao(versao) {
  if (!avisoAtualizacao) {
    avisoAtualizacao = document.createElement('button');
    avisoAtualizacao.className = 'atualizacao';
    avisoAtualizacao.innerHTML = `${ICONES.sync}<span>Nova versão disponível · <strong>Atualizar</strong></span>`;
    document.body.append(avisoAtualizacao);
  }
  avisoAtualizacao.onclick = () => recarregarPara(versao, true);
}

function ligarAtualizacaoAutomatica() {
  if (VERSAO === 'dev') return;
  verificarAtualizacao(true);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') verificarAtualizacao(true);
  });
  setInterval(() => { if (document.visibilityState === 'visible') verificarAtualizacao(false); }, CHECAR_VERSAO_MS);
}

/** Guarda o app no celular para abrir sem internet (sw.js; só na versão publicada). */
function ligarModoSemInternet() {
  if (VERSAO === 'dev' || !('serviceWorker' in navigator)) return;
  navigator.serviceWorker.register('sw.js').catch((e) => console.warn('Sem modo offline:', e));
}

async function iniciar() {
  aplicarTema(lerEscolha(), chaveDia(Date.now()));
  ssGravar('rb_falhas', '0');
  lerLink();
  ligarModoSemInternet();
  ligarAtualizacaoAutomatica();
  try {
    const { CONFIG } = await import('../config.js');
    const url = CONFIG?.webAppUrl || '';
    if (/^https?:\/\//.test(url)) definirUrlDoConfig(url);
  } catch { /* sem config.js: o endereço pode vir no link */ }
  store.configurarBackend(urlDoConfig);
  seguir();
}

function seguir() {
  if (!store.lerChave()) return telaChave(seguir);
  if (!store.temBackend()) return telaAviso('Quase pronto', 'Falta ligar o aplicativo à planilha. Siga o passo “Preencher o config.js” do guia de instalação (SETUP.md).');
  if (!store.lerApelido()) return telaApelido(entrar);
  entrar();
}

/** Aceita o link inteiro (…#k=CHAVE) ou só a chave. Devolve true se achou uma chave. */
function lerChaveColada(texto) {
  const s = String(texto || '').trim();
  const i = s.indexOf('#');
  if (i >= 0) {
    const p = new URLSearchParams(s.slice(i + 1));
    if (p.get('u')) store.salvarUrlBackend(p.get('u').trim());
    if (p.get('k')) { store.salvarChave(p.get('k').trim()); return true; }
    return false;
  }
  if (/^[A-Za-z0-9_-]{16,}$/.test(s)) { store.salvarChave(s); return true; }
  return false;
}

/**
 * Sem chave. Acontece no primeiro acesso sem o link e no iPhone ao abrir pelo ícone da tela de início,
 * que guarda os dados separado do Safari: por isso dá para colar o link aqui.
 */
function telaChave(depois) {
  app.innerHTML = `
    <div class="entrada">
      <form class="entrada-cartao" id="form-chave">
        <span class="entrada-marca">${ICONES.lua}</span>
        <h1>Abra pelo link de acesso</h1>
        <p>${instalado()
          ? 'Falta só um passo: copie o link de acesso que você recebeu (na conversa ou em Ajustes no navegador) e cole aqui.'
          : 'Este aplicativo é aberto por um link próprio, enviado por quem cuida do bebê com você. Toque nele ou cole aqui.'}</p>
        <label class="campo">
          <span>Link de acesso</span>
          <input name="link" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Cole aqui o link">
        </label>
        <button class="botao botao--cheio botao--grande" type="submit">Entrar</button>
      </form>
      ${rodape()}
    </div>`;
  const form = document.getElementById('form-chave');
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!lerChaveColada(form.link.value)) return toast('Não reconheci o link. Copie a mensagem inteira com o link e cole de novo.', 4000);
    store.configurarBackend(urlDoConfig);
    depois();
  });
}

function telaAviso(titulo, texto) {
  app.innerHTML = `
    <div class="entrada">
      <div class="entrada-cartao">
        <span class="entrada-marca">${ICONES.lua}</span>
        <h1>${esc(titulo)}</h1>
        <p>${esc(texto)}</p>
      </div>
      ${rodape()}
    </div>`;
}

function telaApelido(depois, atual = '') {
  app.innerHTML = `
    <div class="entrada">
      <form class="entrada-cartao" id="form-apelido">
        <span class="entrada-marca">${ICONES.lua}</span>
        <h1>Quem está usando este celular?</h1>
        <p>O apelido aparece junto de cada registro, para vocês saberem quem anotou.</p>
        <div class="opcoes-grandes">
          <button type="button" class="opcao-grande" data-apelido="Pai">Pai</button>
          <button type="button" class="opcao-grande" data-apelido="Mãe">Mãe</button>
        </div>
        <label class="campo">
          <span>Ou escreva outro</span>
          <input name="apelido" maxlength="20" autocomplete="off" value="${esc(atual)}" placeholder="Ex.: Vó Lu">
        </label>
        <button class="botao botao--cheio botao--grande" type="submit">Continuar</button>
      </form>
    </div>`;
  const form = document.getElementById('form-apelido');
  const concluir = (nome) => {
    const limpo = String(nome || '').trim().slice(0, 20);
    if (!limpo) return toast('Escolha ou escreva um apelido');
    store.salvarApelido(limpo);
    depois();
  };
  form.addEventListener('click', (e) => {
    const b = e.target.closest('[data-apelido]');
    if (b) concluir(b.dataset.apelido);
  });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    concluir(form.apelido.value);
  });
}

let entrou = false;
function entrar() {
  if (!entrou) {
    entrou = true;
    store.assinar((novo) => { definirEstado(novo); aoMudarEstado(); });
    store.carregar();
    store.iniciarSincronizacaoAutomatica();
    window.addEventListener('offline', aoMudarEstado);
    window.addEventListener('online', aoMudarEstado);
    setInterval(() => { if (vista === 'inicio' && document.visibilityState === 'visible') render(); }, 20 * 1000);
  }
  render();
}

function aoMudarEstado() {
  if (!entrou) return;
  if (vista === 'ajustes') {
    // Não redesenha a tela de ajustes para não apagar o que está sendo digitado.
    const pilula = document.getElementById('sync');
    if (pilula) pilula.outerHTML = pilulaSync();
    const status = document.getElementById('status-sync');
    if (status) status.textContent = textoSyncDetalhado();
    const versaoBackend = document.getElementById('versao-backend');
    if (versaoBackend) versaoBackend.textContent = textoVersaoBackend();
    const agenda = document.getElementById('agenda-google');
    if (agenda) agenda.textContent = textoAgenda();
    return;
  }
  // Dados iguais e mesmo dia: só a bolinha de sincronização muda (fase 22). A tela inicial tem o próprio relógio.
  if (estado.revisao === revisaoDesenhada && chaveDia(Date.now()) === diaDesenhado) {
    atualizarPilula();
    return;
  }
  render();
}

function atualizarPilula() {
  const pilula = document.getElementById('sync');
  const html = pilulaSync();
  if (pilula && pilula.outerHTML !== html) pilula.outerHTML = html;
}

// ---------------------------------------------------------------------------
// Estrutura
// ---------------------------------------------------------------------------

function render() {
  atualizarContexto();
  aplicarTema(lerEscolha(), chaveDia(ctx.agora)); // no Automático, troca sozinho quando vira o dia
  if (vista !== 'historico') definirFiltroDesenhado(null); // voltar ao Histórico começa de novo pelos primeiros dias
  const corpo = vista === 'historico' ? vistaHistorico() : vista === 'resumo' ? vistaResumo() : vista === 'marcos' ? vistaMarcos() : vista === 'comidas' ? vistaComidas() : vista === 'relatorio' ? vistaRelatorio()
    : vista === 'familia' ? vistaFamilia()
    : vista === 'ajustes' ? vistaAjustes() : vistaInicio();
  const html = `
    ${cabecalho()}
    <main class="conteudo">${corpo}${rodape()}</main>
    ${navegacao()}`;
  revisaoDesenhada = estado.revisao;
  diaDesenhado = chaveDia(ctx.agora);
  // Só troca o DOM quando algo mudou, para não "engolir" um toque no meio do redesenho.
  // Se a única diferença é a bolinha de sincronização, troca só ela.
  const semPilula = html.replace(pilulaSync(), '');
  if (semPilula === ultimoHtml && app.querySelector('#sync')) return atualizarPilula();
  definirUltimoHtml(semPilula);
  app.innerHTML = html;
  depoisDeDesenhar();
}
let revisaoDesenhada = null;
let diaDesenhado = '';

function cabecalho() {
  // Só o primeiro nome no topo (o completo continua em Ajustes), para não empurrar o card PRÓXIMO para baixo.
  const nome = String(estado.config.nome_bebe || '').trim().split(/\s+/)[0];
  return `
    <header class="topo">
      <div class="topo-texto">
        <p class="topo-data">${esc(maiuscula(fmtDataLonga(ctx.agora)))}</p>
        <h1 class="topo-nome">${nome ? esc(nome) : 'Rotina do bebê'}</h1>
      </div>
      ${pilulaSync()}
    </header>`;
}

function pilulaSync() {
  const s = estado.sync;
  let classe = '';
  let texto = 'Sincronizando…';
  const semInternet = s.mensagem === 'Sem internet' || navigator.onLine === false;
  if (s.pendentes > 0) { classe = 'pendente'; texto = semInternet ? `Sem internet · ${s.pendentes} pendente${s.pendentes > 1 ? 's' : ''}` : `Pendente (${s.pendentes})`; }
  else if (s.estado === 'erro' && semInternet) { classe = 'pendente'; texto = 'Sem internet'; }
  else if (s.estado === 'erro') { classe = 'erro'; texto = 'Erro'; }
  else if (s.ultima && s.estado !== 'sem_config') { classe = 'ok'; texto = `Sincronizado às ${fmtHora(s.ultima)}`; }
  return `<button class="sync sync--${classe}" id="sync" data-acao="sync" aria-label="${esc(texto)}. Toque para sincronizar"><span class="sync-ponto"></span>${esc(texto)}</button>`;
}

function navegacao() {
  const aba = ['relatorio', 'familia', 'marcos', 'comidas'].includes(vista) ? 'resumo' : vista; // abrem de dentro do Resumo
  const item = (id, rotulo) => `
    <button class="nav-item ${aba === id ? 'nav-item--ativo' : ''}" data-acao="vista" data-vista="${id}" ${aba === id ? 'aria-current="page"' : ''}>
      ${ICONES[id]}<span>${rotulo}</span>
    </button>`;
  return `<nav class="nav">${item('inicio', 'Início')}${item('historico', 'Histórico')}${item('resumo', 'Resumo')}${item('ajustes', 'Ajustes')}</nav>`;
}

function rodape() {
  return '<footer class="rodape">Ferramenta de organização. Não substitui orientação médica.</footer>';
}

// O "toggle" do <details> não sobe pela árvore: escuta na captura.
app.addEventListener('toggle', (e) => {
  if (e.target.matches?.('[data-detalhes]') && !imprimindo) definirDetalhesAbertos(e.target.open);
}, true);

app.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-acao]');
  if (!b) return;
  const acao = b.dataset.acao;
  if (acao === 'vista') {
    definirVista(b.dataset.vista);
    render();
    window.scrollTo({ top: 0 });
  } else if (acao === 'tema') {
    escolherTema(b.dataset.tema, chaveDia(Date.now()));
    render();
  } else if (acao === 'registrar') {
    const tipoId = b.dataset.tipo;
    // Tipos em que o botão depende do outro celular (ex. sono já iniciado lá): confere antes de abrir,
    // por no máximo alguns segundos (sem internet, abre com o que tem).
    if (TIPOS[tipoId]?.regras?.registrarComo && estado.sync.estado !== 'sem_config' && navigator.onLine !== false &&
        Date.now() - (estado.sync.ultima || 0) > CONFERIR_ANTES_MS) {
      await Promise.race([store.sincronizar(), new Promise((r) => setTimeout(r, ESPERA_CONFERIR_MS))]);
      if (folha.open) return; // tocaram em outra coisa enquanto conferia
    }
    const como = TIPOS[tipoId]?.regras?.registrarComo?.(contexto());
    if (como) abrirFolha(b.dataset.tipo, como.editarId, como);
    else abrirFolha(b.dataset.tipo);
  } else if (acao === 'ver-historico') {
    definirFiltroHistorico(b.dataset.tipo);
    definirVista('historico');
    render();
    window.scrollTo({ top: 0 });
    document.querySelector('.chip--ativo')?.scrollIntoView({ inline: 'center', block: 'nearest' });
  } else if (acao === 'editar') {
    const ev = ctx.eventos.find((x) => x.id === b.dataset.id);
    if (ev) abrirFolha(ev.tipo, ev.id);
  } else if (acao === 'periodo-relatorio') {
    definirDiasRelatorio(Number(b.dataset.dias) || PERIODO_PADRAO);
    render();
  } else if (acao === 'imprimir-relatorio') {
    imprimirRelatorio();
  } else if (acao === 'compartilhar-relatorio') {
    compartilharRelatorio(b);
  } else if (acao === 'periodo-familia') {
    definirDiasFamilia(Number(b.dataset.dias) || PERIODO_FAMILIA);
    render();
  } else if (acao === 'compartilhar-marcos') {
    compartilharMarcos(b);
  } else if (acao === 'compartilhar-retro') {
    compartilharRetrospectiva(b, b.dataset.mes);
  } else if (acao === 'compartilhar-familia') {
    compartilharFamilia(b);
  } else if (acao === 'filtro') {
    definirFiltroHistorico(b.dataset.tipo);
    render();
    if (b.classList.contains('total')) {
      // Veio de um total do dia: sobe para o topo, com o filtro escolhido à vista.
      window.scrollTo({ top: 0 });
      document.querySelector('.chip--ativo')?.scrollIntoView({ inline: 'center', block: 'nearest' });
    }
  } else if (acao === 'sync') {
    const r = await store.sincronizar();
    if (r.sync.estado === 'erro') toast(r.sync.mensagem || 'Não foi possível sincronizar');
    else if (r.sync.pendentes) toast(`${r.sync.pendentes} registro(s) esperando internet`);
    else toast('Tudo sincronizado');
  } else if (acao === 'mostrar-chave') {
    const el = document.getElementById('chave');
    const mostrando = el.textContent === el.dataset.chave;
    el.textContent = mostrando ? mascarar(el.dataset.chave) : el.dataset.chave;
    b.textContent = mostrando ? 'Mostrar' : 'Ocultar';
  } else if (acao === 'compartilhar') {
    compartilharLink();
  } else if (acao === 'copiar-link') {
    copiarLink();
  } else if (acao === 'encerrar-remedio') {
    if (b.dataset.armado !== '1') {
      b.dataset.armado = '1';
      b.textContent = 'Toque de novo para confirmar';
      return;
    }
    const lista = lerRemedios(estado.config);
    const r = lista.find((x) => x.id === b.dataset.id);
    if (!r) return;
    r.ativo = !r.ativo;
    salvarRemedios(lista);
    toast(r.ativo ? `${r.nome} voltou para a tela inicial` : `${r.nome} encerrado. As doses continuam no Histórico.`, 3500);
    render();
  } else if (acao === 'voltar-ajuste') {
    const ev = ctx.eventos.find((x) => x.id === b.dataset.id && x.tipo === 'ajuste');
    if (!ev) return;
    if (b.dataset.armado !== '1') {
      b.dataset.armado = '1';
      b.textContent = 'Confirmar';
      setTimeout(() => { if (b.isConnected) { b.dataset.armado = ''; b.textContent = 'Voltar'; } }, 4000);
      return;
    }
    voltarAjuste(ev);
  } else if (acao === 'mais-ajustes') {
    mostrarMaisAjustes();
    render();
  } else if (acao === 'excluir-remedio') {
    // Só existe para remédio sem doses: nenhum registro da aba eventos fica sem dono.
    const alvoR = lerRemedios(estado.config).find((x) => x.id === b.dataset.id);
    if (alvoR && ctx.doTipo(tipoDoRemedio(alvoR)).length) return toast('Esse remédio já tem doses. Use Encerrar.');
    if (b.dataset.armado !== '1') {
      b.dataset.armado = '1';
      b.textContent = 'Toque de novo para excluir';
      return;
    }
    const lista = lerRemedios(estado.config);
    const r = lista.find((x) => x.id === b.dataset.id);
    if (!r) return;
    salvarRemedios(lista.filter((x) => x !== r));
    toast(`${r.nome} excluído`);
    render();
  } else if (acao === 'mover') {
    // Ajustes → Tela inicial: troca de lugar com o vizinho, sem redesenhar (só grava no Salvar).
    const li = b.closest('.ordem-item');
    const vizinho = b.dataset.dir === '-1' ? li.previousElementSibling : li.nextElementSibling;
    if (!vizinho) return;
    if (b.dataset.dir === '-1') vizinho.before(li);
    else vizinho.after(li);
    // Mantém o foco na mesma seta; se o item chegou na ponta (seta escondida), passa para a outra.
    const naPonta = b.dataset.dir === '-1' ? !li.previousElementSibling : !li.nextElementSibling;
    li.querySelector(`[data-dir="${naPonta ? -b.dataset.dir : b.dataset.dir}"]`)?.focus();
  } else if (acao === 'inicio-padrao') {
    salvarBotoesInicio('');
  } else if (acao === 'desativar-plano') {
    const form = b.closest('form');
    if (b.dataset.armado !== '1') {
      b.dataset.armado = '1';
      b.textContent = 'Toque de novo para encerrar';
      return;
    }
    salvarPlanoComAjuste(form.dataset.tipo, []);
    toast('Plano encerrado');
    render();
  }
});

// Lembra quais blocos de Ajustes estão abertos ("toggle" não borbulha: escuta na captura).
app.addEventListener('toggle', (e) => {
  const d = e.target;
  if (!(d instanceof HTMLDetailsElement) || !d.dataset.bloco) return;
  if (d.open) blocosAbertos.add(d.dataset.bloco);
  else blocosAbertos.delete(d.dataset.bloco);
}, true);

app.addEventListener('submit', (e) => {
  const form = e.target.closest('form[data-form]');
  if (!form) return;
  e.preventDefault();
  salvarFormAjustes(form);
});

aoRedesenhar(render);
iniciar();
