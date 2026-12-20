// Folha de registro e edição (o formulário que sobe por cima da tela).

import * as store from '../store.js';
import { fmtHora, fmtData, chaveDia, somarDias, deDataHoraSP, numero, fmtNumero, ms, isoSP, horaDepois } from '../regras.js';
import { folha, ctx, TIPOS, ICONES, esc, quandoCurto, DESFAZER_MS, oferecerDesfazer, dadosParaVoltar, nomeNaFrase, estiloCor, decimal, atualizarContexto } from './comum.js';

/** <option> de 00 até n-1 (horas e minutos sempre em 24h, independente do idioma do celular). */
export function opcoesNumero(n, selecionado) {
  return Array.from({ length: n }, (_, i) => {
    const v = String(i).padStart(2, '0');
    return `<option value="${v}" ${v === selecionado ? 'selected' : ''}>${v}</option>`;
  }).join('');
}

export function campoHtml(campo, dados) {
  const valor = dados ? dados[campo.id] : '';
  const nome = `c_${campo.id}`;
  if (campo.tipo === 'hora') {
    const t = ms(valor);
    const [h, m] = Number.isFinite(t) ? fmtHora(t).split(':') : ['', ''];
    return `
      <div class="campo">
        <span>${esc(campo.rotulo)}</span>
        <div class="hora">
          <select name="${nome}_h" aria-label="${esc(campo.rotulo)}: hora"><option value="">--</option>${opcoesNumero(24, h)}</select>
          <span aria-hidden="true">:</span>
          <select name="${nome}_m" aria-label="${esc(campo.rotulo)}: minuto"><option value="">--</option>${opcoesNumero(60, m)}</select>
          <button type="button" class="botao botao--leve botao--pequeno" data-acao="agora-campo" data-campo="${esc(campo.id)}">Agora</button>
        </div>
        ${campo.ajuda ? `<small>${esc(campo.ajuda)}</small>` : ''}
      </div>`;
  }
  if (campo.tipo === 'multiplas') {
    const marcados = Array.isArray(valor) ? valor : [];
    return `
      <div class="campo" data-campo="${esc(campo.id)}">
        <span>${esc(campo.rotulo)}</span>
        <div class="seg seg--multiplas">
          ${campo.opcoes.map((o) => `<label><input type="checkbox" name="${nome}" value="${esc(o.valor)}" ${marcados.includes(o.valor) ? 'checked' : ''}><span>${esc(o.rotulo)}</span></label>`).join('')}
        </div>
      </div>`;
  }
  if (campo.tipo === 'textolongo') {
    return `
      <div class="campo" data-campo="${esc(campo.id)}">
        <label class="campo-rotulo" for="${nome}">${esc(campo.rotulo)}</label>
        <textarea id="${nome}" name="${nome}" rows="4" placeholder="${esc(campo.placeholder || '')}">${esc(valor ?? '')}</textarea>
        ${campo.ajuda ? `<small>${esc(campo.ajuda)}</small>` : ''}
      </div>`;
  }
  if (campo.tipo === 'data') {
    // Dia do calendário (AAAA-MM-DD), ex. próxima dose da vacina. Vazio = sem data.
    const dia = /^\d{4}-\d{2}-\d{2}$/.test(String(valor || '')) ? valor : '';
    return `
      <div class="campo" data-campo="${esc(campo.id)}">
        <label class="campo-rotulo" for="${nome}">${esc(campo.rotulo)}</label>
        <div class="campo-data">
          <input id="${nome}" name="${nome}" type="date" value="${esc(dia)}">
          <button type="button" class="botao botao--leve botao--pequeno" data-acao="limpar-campo" data-campo="${esc(campo.id)}">Sem data</button>
        </div>
        ${campo.ajuda ? `<small>${esc(campo.ajuda)}</small>` : ''}
      </div>`;
  }
  if (campo.tipo === 'opcoes') {
    return `
      <div class="campo">
        <span>${esc(campo.rotulo)}</span>
        <div class="seg">
          ${campo.opcoes.map((o) => `<label><input type="radio" name="${nome}" value="${esc(o)}" ${valor === o ? 'checked' : ''}><span>${esc(o)}</span></label>`).join('')}
        </div>
      </div>`;
  }
  const v = campo.tipo === 'numero' ? (numero(valor) === null ? '' : fmtNumero(numero(valor), campo.casas ?? 1)) : valor ?? '';
  const modo = campo.tipo === 'numero' ? `inputmode="${campo.casas === 0 ? 'numeric' : 'decimal'}" class="input-numero"` : '';
  return `
    <div class="campo" data-campo="${esc(campo.id)}">
      <label class="campo-rotulo" for="${nome}">${esc(campo.rotulo)}</label>
      ${campo.atalhos ? `<div class="atalhos" data-atalhos="${esc(campo.id)}"></div>` : ''}
      <input id="${nome}" name="${nome}" type="text" ${modo} autocomplete="off" value="${esc(v)}" placeholder="${esc(campo.placeholder || '')}">
    </div>`;
}

/** horario: o do registro; um campo 'hora' vira o primeiro HH:MM a partir dele. */
export function lerCampos(form, tipo, horario) {
  const dados = {};
  for (const campo of tipo.campos || []) {
    if (campo.tipo === 'hora') {
      const h = form.elements[`c_${campo.id}_h`]?.value || '';
      const m = form.elements[`c_${campo.id}_m`]?.value || '00';
      dados[campo.id] = h && Number.isFinite(horario) ? isoSP(horaDepois(horario, `${h}:${m}`)) : '';
      continue;
    }
    if (campo.tipo === 'multiplas') {
      dados[campo.id] = [...form.querySelectorAll(`input[name="c_${campo.id}"]:checked`)].map((i) => i.value);
      continue;
    }
    const el = form.elements[`c_${campo.id}`];
    if (!el) continue;
    const bruto = el.value ?? '';
    dados[campo.id] = campo.tipo === 'numero' ? numero(bruto) : String(bruto).trim();
  }
  // Campo escondido (mostrarSe) não vale: ex. mL de leite quando Leite não está marcado.
  for (const campo of tipo.campos || []) {
    if (campo.mostrarSe && !campo.mostrarSe(dados)) dados[campo.id] = campo.tipo === 'numero' ? null : '';
  }
  return dados;
}

/**
 * Campos que dependem de outros (mostrarSe) e atalhos (valores prontos para tocar), refeitos a cada mudança.
 * Campo escondido continua com o valor, mas não é gravado (lerCampos zera abaixo).
 */
export function mostrarCampos(form, tipo, dados) {
  for (const campo of tipo.campos || []) {
    const caixa = form.querySelector(`[data-campo="${campo.id}"]`);
    if (!caixa) continue;
    if (campo.mostrarSe) caixa.hidden = !campo.mostrarSe(dados);
    const lugar = caixa.querySelector(`[data-atalhos="${campo.id}"]`);
    if (lugar && campo.atalhos) {
      const atual = String(form.elements[`c_${campo.id}`]?.value ?? '').trim();
      const lista = campo.atalhos(ctx, dados) || [];
      const html = lista.map((a) => `<button type="button" class="chip chip--pequeno ${atual === a.valor ? 'chip--ativo' : ''}" data-acao="atalho" data-campo="${esc(campo.id)}" data-valor="${esc(a.valor)}">${esc(a.rotulo)}</button>`).join('');
      if (lugar.innerHTML !== html) lugar.innerHTML = html;
      lugar.hidden = !lista.length;
    }
  }
}

/** extra: { dados, titulo } para abrir já preenchido (ex. marcar o despertar de um sono). */
export function abrirFolha(tipoId, eventoId = null, extra = {}) {
  atualizarContexto();
  const tipo = TIPOS[tipoId];
  if (!tipo) return;
  const evento = eventoId ? ctx.eventos.find((e) => e.id === eventoId) : null;
  const padroes = !evento && tipo.padroes ? tipo.padroes(ctx) : {};
  const dadosIniciais = { ...padroes, ...(evento?.dados || {}), ...(extra.dados || {}) };
  const inicial = evento ? evento.t : Date.now();
  const hoje = chaveDia(Date.now());
  // Agendável (ex. consulta): marca dia e hora à frente; os outros registram o que já aconteceu.
  const agendavel = !!tipo.agendavel;
  const dias = agendavel ? [hoje, somarDias(hoje, 1)] : [hoje, somarDias(hoje, -1)];
  const diaInicial = chaveDia(inicial);
  if (!dias.includes(diaInicial)) dias.push(diaInicial);
  const [horaInicial, minutoInicial] = fmtHora(inicial).split(':');
  const rotDia = (d) => (d === hoje ? 'Hoje' : d === somarDias(hoje, -1) ? 'Ontem' : d === somarDias(hoje, 1) ? 'Amanhã'
    : fmtData(Date.parse(`${d}T12:00:00-03:00`)));
  const titulo = extra.titulo || (!evento && tipo.tituloNovo) || `${evento ? 'Editar' : 'Registrar'} ${nomeNaFrase(tipo)}`;
  const lembrete = typeof tipo.lembrete === 'function' ? tipo.lembrete(ctx) : tipo.lembrete;

  folha.innerHTML = `
    <form class="folha-corpo" id="form-registro" ${estiloCor(tipo)} novalidate>
      <div class="folha-alca" aria-hidden="true"></div>
      <header class="folha-topo">
        <span class="icone">${tipo.icone}</span>
        <div class="folha-titulos">
          <h2>${esc(titulo)}</h2>
          <p class="folha-info" id="folha-info"></p>
        </div>
        <button type="button" class="fechar" data-acao="fechar" aria-label="Fechar">${ICONES.fechar}</button>
      </header>
      ${lembrete ? `<p class="lembrete">${esc(lembrete)}</p>` : ''}
      <div class="campo">
        <span>${agendavel ? 'Dia e hora' : 'Horário'}</span>
        <div class="quando">
          <div class="seg">
            ${dias.map((d) => `<label><input type="radio" name="dia" value="${d}" ${d === diaInicial ? 'checked' : ''}><span>${esc(rotDia(d))}</span></label>`).join('')}
            <label><input type="radio" name="dia" value="outro"><span>Outro dia</span></label>
          </div>
          ${agendavel ? '' : '<button type="button" class="botao botao--leve botao--pequeno" data-acao="agora">Agora</button>'}
        </div>
        <input type="date" name="dia_outro" class="dia-outro" ${agendavel ? '' : `max="${hoje}"`} value="${diaInicial}" aria-label="Dia" hidden>
        <div class="hora">
          <select name="h" aria-label="Hora">${opcoesNumero(24, horaInicial)}</select>
          <span aria-hidden="true">:</span>
          <select name="m" aria-label="Minuto">${opcoesNumero(60, minutoInicial)}</select>
        </div>
      </div>
      ${(tipo.campos || []).map((c) => campoHtml(c, dadosIniciais)).join('')}
      <div class="avisos" id="avisos" aria-live="polite"></div>
      <label class="confirmar" id="confirmar" hidden>
        <input type="checkbox" name="confirmo">
        <span>Li o aviso e quero registrar mesmo assim</span>
      </label>
      <button class="botao botao--cheio botao--grande" type="submit" id="salvar">${evento && !extra.titulo ? 'Salvar alteração' : 'Registrar'}</button>
      ${evento ? `
        <button type="button" class="botao botao--perigo" data-acao="apagar" data-id="${esc(evento.id)}">Apagar registro</button>
        <p class="folha-quem">${evento.quem ? `Registrado por ${esc(evento.quem)}` : ''}</p>` : ''}
    </form>`;

  const form = folha.querySelector('form');
  const horario = () => {
    let dia = form.elements.dia.value || hoje;
    if (dia === 'outro') dia = /^\d{4}-\d{2}-\d{2}$/.test(form.elements.dia_outro.value) ? form.elements.dia_outro.value : hoje;
    return deDataHoraSP(dia, `${form.elements.h.value}:${form.elements.m.value}`);
  };

  const atualizar = () => {
    form.elements.dia_outro.hidden = form.elements.dia.value !== 'outro';
    const h = horario();
    const dados = lerCampos(form, tipo, h);
    mostrarCampos(form, tipo, dados);
    const info = tipo.regras?.infoRegistro ? tipo.regras.infoRegistro(ctx, h, evento?.id || '') : '';
    form.querySelector('#folha-info').textContent = info || (evento ? quandoCurto(evento.t) : '');
    const avisos = [...(tipo.regras?.avisos ? tipo.regras.avisos(ctx, h, dados, evento?.id || '') : [])];
    if (!agendavel && h > Date.now() + 5 * 60 * 1000) avisos.unshift({ texto: 'Esse horário está no futuro. Confira o dia e a hora.', confirmar: true });
    for (const campo of tipo.campos || []) {
      const v = dados[campo.id];
      if (campo.tipo === 'numero' && v !== null && ((campo.min !== undefined && v < campo.min) || (campo.max !== undefined && v > campo.max))) {
        avisos.push({ texto: `Confira ${campo.rotulo.toLowerCase()}: ${fmtNumero(v)} parece fora do normal.`, confirmar: true });
      }
    }
    form.querySelector('#avisos').innerHTML = avisos.map((a) => `
      <p class="aviso ${a.confirmar ? 'aviso--forte' : a.info ? 'aviso--info' : ''}">${a.info ? '' : ICONES.alerta}<span>${esc(a.texto)}</span></p>`).join('');
    const precisa = avisos.some((a) => a.confirmar);
    const confirmar = form.querySelector('#confirmar');
    confirmar.hidden = !precisa;
    if (!precisa) form.elements.confirmo.checked = false;
    form.querySelector('#salvar').disabled = precisa && !form.elements.confirmo.checked;
  };

  form.addEventListener('input', atualizar);
  form.addEventListener('change', atualizar);
  form.addEventListener('click', (e) => {
    const b = e.target.closest('[data-acao]');
    if (!b) return;
    if (b.dataset.acao === 'agora') {
      [form.elements.h.value, form.elements.m.value] = fmtHora(Date.now()).split(':');
      form.querySelector(`input[name="dia"][value="${hoje}"]`).checked = true;
      atualizar();
    } else if (b.dataset.acao === 'atalho') {
      const input = form.elements[`c_${b.dataset.campo}`];
      input.value = b.dataset.valor;
      atualizar();
    } else if (b.dataset.acao === 'limpar-campo') {
      form.elements[`c_${b.dataset.campo}`].value = '';
      atualizar();
    } else if (b.dataset.acao === 'agora-campo') {
      const nome = `c_${b.dataset.campo}`;
      [form.elements[`${nome}_h`].value, form.elements[`${nome}_m`].value] = fmtHora(Date.now()).split(':');
      atualizar();
    } else if (b.dataset.acao === 'fechar') {
      folha.close();
    } else if (b.dataset.acao === 'apagar') {
      if (b.dataset.armado !== '1') {
        b.dataset.armado = '1';
        b.textContent = 'Toque de novo para apagar';
        setTimeout(() => { if (b.isConnected) { b.dataset.armado = ''; b.textContent = 'Apagar registro'; } }, 4000);
        return;
      }
      const idApagado = store.apagarEvento(b.dataset.id);
      folha.close();
      oferecerDesfazer('Registro apagado', () => store.editarEvento(idApagado, {}));
    }
  });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (form.querySelector('#salvar').disabled) return;
    const h = horario();
    const dados = lerCampos(form, tipo, h);
    if (evento) {
      const novoId = store.editarEvento(evento.id, { horario: h, dados });
      folha.close();
      oferecerDesfazer(extra.titulo ? 'Registrado' : 'Alteração salva',
        () => store.editarEvento(novoId, { horario: evento.horario, dados: dadosParaVoltar(evento.dados, dados) }));
      return;
    }
    const novoId = store.adicionarEvento(tipo.id, h, dados);
    folha.close();
    const depois = tipo.regras?.aposRegistrar ? tipo.regras.aposRegistrar(ctx, h, dados) : '';
    oferecerDesfazer(depois ? `Registrado. ${depois}` : 'Registrado', () => store.apagarEvento(novoId), depois ? 10000 : DESFAZER_MS);
  });

  atualizar();
  folha.showModal();
  folha.scrollTop = 0;
}

folha.addEventListener('click', (e) => {
  // Toque fora da folha fecha.
  if (e.target === folha) folha.close();
});

// ---------------------------------------------------------------------------
// Ações (delegação de eventos)
// ---------------------------------------------------------------------------

