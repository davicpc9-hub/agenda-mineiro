// Comunicação com o backend (Apps Script). Sem API_URL, usa uma simulação local
// com as mesmas regras, para demonstrar o sistema sem precisar da planilha.
(function () {
  const C = window.CONFIG || {};
  const DEMO = !C.API_URL;

  async function real(action, body) {
    if (action === 'slots') {
      const r = await fetch(C.API_URL + '?action=slots&t=' + Date.now());
      return r.json();
    }
    // Sem cabeçalhos: o navegador envia como text/plain e o Google aceita sem bloqueio de CORS.
    const r = await fetch(C.API_URL, { method: 'POST', body: JSON.stringify(Object.assign({ action }, body)) });
    return r.json();
  }

  /* ----------------------------- DEMO ------------------------------ */
  const KEY = 'agenda_demo_v1';
  const DIAS_NOME = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
  const demoCfg = {
    nome: C.NOME || 'Barbearia',
    whatsapp: '',
    endereco: 'Endereço de exemplo, 123',
    mensagem: 'Chegue no horário. Cliente agendado tem prioridade!',
    duracao: 30, dias: 7, lead: 30, pin: '1234',
    // índice = getDay() (0 domingo)
    grade: ['', '', '09:00-12:00,13:30-19:00', '09:00-12:00,13:30-19:00', '09:00-12:00,13:30-19:00', '09:00-12:00,13:30-19:00', '08:00-13:00']
  };
  const demoServ = [
    { nome: 'Corte masculino', preco: '40' }, { nome: 'Barba', preco: '30' },
    { nome: 'Corte + barba', preco: '60' }, { nome: 'Corte feminino', preco: '50' },
    { nome: 'Corte infantil', preco: '35' }
  ];
  const pad = n => String(n).padStart(2, '0');
  const iso = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const toMin = hm => { const [h, m] = hm.split(':').map(Number); return h * 60 + m; };
  const toHM = m => pad(Math.floor(m / 60)) + ':' + pad(m % 60);
  const rotuloData = d => DIAS_NOME[d.getDay()] + ' ' + pad(d.getDate()) + '/' + pad(d.getMonth() + 1);

  function grade(d, st) {
    if (st.bloqueios.includes(iso(d) + ' *')) return [];
    const f = demoCfg.grade[d.getDay()];
    const out = [];
    if (!f) return out;
    f.split(',').forEach(fx => {
      const [a, b] = fx.split('-').map(toMin);
      for (let m = a; m + demoCfg.duracao <= b; m += demoCfg.duracao) out.push(toHM(m));
    });
    return out;
  }

  function load() {
    let st = null;
    try { st = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
    if (!st) {
      // semeia alguns agendamentos fictícios para a agenda não parecer vazia
      st = { ags: [], bloqueios: [] };
      const nomes = ['Carlos', 'Rafael', 'Ana Paula', 'João Pedro', 'Marcos', 'Juliana', 'Thiago', 'Bruno', 'Fernanda', 'Lucas'];
      let k = 0;
      for (let i = 0; i < 5; i++) {
        const d = new Date(); d.setDate(d.getDate() + i);
        grade(d, st).forEach((h, j) => {
          if ((j * 7 + i * 3) % 5 < 2) {
            st.ags.push({ id: 'd' + (k++), data: iso(d), hora: h, nome: nomes[k % nomes.length],
              telefone: '119' + String(90000000 + k * 1371).slice(0, 8), servico: demoServ[k % demoServ.length].nome,
              status: 'confirmado', origem: 'site' });
          }
        });
      }
      save(st);
    }
    return st;
  }
  function save(st) { localStorage.setItem(KEY, JSON.stringify(st)); }
  const ativos = st => st.ags.filter(a => a.status === 'confirmado' || a.status === 'atendido');
  const fail = m => ({ ok: false, erro: m });

  async function demo(action, b) {
    await new Promise(r => setTimeout(r, 250)); // simula a rede
    const st = load();
    const agora = new Date();
    const hoje = iso(agora);
    const agoraMin = agora.getHours() * 60 + agora.getMinutes();

    if (action === 'slots') {
      const ocup = new Set(ativos(st).map(a => a.data + ' ' + a.hora));
      const dias = [];
      for (let i = 0; i < demoCfg.dias; i++) {
        const d = new Date(); d.setDate(d.getDate() + i);
        const data = iso(d);
        const horarios = grade(d, st)
          .filter(h => !(data === hoje && toMin(h) < agoraMin + demoCfg.lead))
          .map(h => ({ hora: h, livre: !ocup.has(data + ' ' + h) && !st.bloqueios.includes(data + ' ' + h) }));
        dias.push({ data, rotulo: i === 0 ? 'Hoje' : i === 1 ? 'Amanhã' : rotuloData(d), horarios });
      }
      return { ok: true, negocio: { nome: demoCfg.nome, whatsapp: demoCfg.whatsapp, endereco: demoCfg.endereco, mensagem: demoCfg.mensagem }, servicos: demoServ, dias };
    }

    const pinOk = b.pin && String(b.pin) === demoCfg.pin;

    if (action === 'agendar') {
      const tel = String(b.telefone || '').replace(/\D/g, '');
      const nome = String(b.nome || '').trim();
      if (nome.length < 2) return fail('Digite seu nome.');
      if (!pinOk && (tel.length < 10 || tel.length > 13)) return fail('Digite um WhatsApp válido com DDD.');
      const d = new Date(b.data + 'T12:00:00');
      if (!grade(d, st).includes(b.hora) || st.bloqueios.includes(b.data + ' ' + b.hora)) return fail('Esse horário não está disponível.');
      if (ativos(st).some(a => a.data === b.data && a.hora === b.hora)) return fail('Opa! Alguém acabou de pegar esse horário. Escolha outro.');
      if (!pinOk && ativos(st).some(a => a.data === b.data && a.telefone === tel)) return fail('Você já tem um horário marcado nesse dia.');
      const id = Math.random().toString(36).slice(2, 10);
      const ag = { id, data: b.data, hora: b.hora, nome, telefone: tel, servico: b.servico || '', status: 'confirmado', origem: pinOk ? 'painel' : 'site' };
      st.ags.push(ag); save(st);
      return { ok: true, agendamento: { id, data: ag.data, hora: ag.hora, nome, servico: ag.servico } };
    }

    if (action === 'cancelar') {
      const ag = st.ags.find(a => a.id === b.id);
      if (!ag) return fail('Agendamento não encontrado.');
      if (ag.telefone !== String(b.telefone || '').replace(/\D/g, '')) return fail('Telefone não confere.');
      ag.status = 'cancelado'; save(st);
      return { ok: true };
    }

    if (!pinOk) return fail('PIN incorreto. (No modo demonstração o PIN é 1234.)');

    if (action === 'painel') {
      const data = b.data || hoje;
      const d = new Date(data + 'T12:00:00');
      const ags = st.ags.filter(a => a.data === data && a.status !== 'cancelado');
      const g = grade(d, { bloqueios: [] });
      const diaBloq = st.bloqueios.includes(data + ' *');
      const horarios = g.map(h => ({ hora: h, bloqueado: diaBloq || st.bloqueios.includes(data + ' ' + h), agendamento: ags.find(a => a.hora === h) || null }));
      ags.filter(a => !g.includes(a.hora)).forEach(a => horarios.push({ hora: a.hora, bloqueado: false, agendamento: a }));
      horarios.sort((x, y) => x.hora.localeCompare(y.hora));
      return { ok: true, nome: demoCfg.nome, data, rotulo: rotuloData(d), diaBloqueado: diaBloq, fechado: g.length === 0, horarios };
    }
    if (action === 'status') {
      const ag = st.ags.find(a => a.id === b.id);
      if (!ag) return fail('Agendamento não encontrado.');
      ag.status = b.status; save(st);
      return { ok: true };
    }
    if (action === 'bloquear') {
      const k = b.data + ' ' + (b.hora || '*');
      st.bloqueios = st.bloqueios.filter(x => x !== k);
      if (!b.desbloquear) st.bloqueios.push(k);
      save(st);
      return { ok: true };
    }
    return fail('Ação inválida.');
  }

  window.API = {
    demo: DEMO,
    call(action, body) {
      return (DEMO ? demo(action, body || {}) : real(action, body || {}))
        .catch(() => ({ ok: false, erro: 'Sem conexão. Verifique a internet e tente de novo.' }));
    },
    resetDemo() { localStorage.removeItem(KEY); }
  };
})();
