// Helper para cálculo dinâmico e resolução de turnos baseados em turnos_config

export function formatHM(totalMinutes) {
  const h = Math.floor(Math.max(0, totalMinutes) / 60);
  const m = Math.floor(Math.max(0, totalMinutes) % 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00`;
}

/**
 * Resolve as configurações de turno vigentes para uma determinada data,
 * buscando o conjunto mais recente de turnos cadastrados com effective_date <= targetDate.
 */
export function resolveTurnosForDate(dateStr, allTurnosRows) {
  let target = String(dateStr || '').trim();
  if (target.length === 7) target = `${target}-31`; // Mês YYYY-MM
  else if (target.length === 4) target = `${target}-12-31`; // Ano YYYY
  else if (!target || target.length < 10) target = new Date().toISOString().slice(0, 10);
  else target = target.slice(0, 10);

  const eligible = (allTurnosRows || []).filter(r => r.effective_date && r.effective_date <= target);
  let effectiveDateUsed = null;
  let activeRows = [];

  if (eligible.length > 0) {
    // Ordenado por effective_date DESC, id DESC
    effectiveDateUsed = eligible[0].effective_date;
    activeRows = eligible.filter(r => r.effective_date === effectiveDateUsed);
  } else if (allTurnosRows && allTurnosRows.length > 0) {
    // Se a data do filtro for anterior a todos os cadastros, usa o mais antigo
    effectiveDateUsed = allTurnosRows[allTurnosRows.length - 1].effective_date;
    activeRows = allTurnosRows.filter(r => r.effective_date === effectiveDateUsed);
  }

  // Deduplicar e normalizar por turno
  const seenKeys = new Set();
  const activeTurnos = [];

  activeRows.sort((a, b) => String(a.hora_inicio || '').localeCompare(String(b.hora_inicio || ''))).forEach(row => {
    const rawNome = String(row.nome || '').trim();
    let key = 't1';
    let label = '1º Turno';
    let tag = '1ºT';

    if (rawNome.includes('1')) {
      key = 't1'; label = '1º Turno'; tag = '1ºT';
    } else if (rawNome.includes('2')) {
      key = 't2'; label = '2º Turno'; tag = '2ºT';
    } else if (rawNome.includes('3')) {
      key = 't3'; label = '3º Turno'; tag = '3ºT';
    } else {
      key = `t${row.id}`; label = rawNome; tag = rawNome;
    }

    if (seenKeys.has(key)) return;
    seenKeys.add(key);

    const horaInicio = String(row.hora_inicio || '05:42').trim();
    const horaFim = String(row.hora_fim || '15:00').trim();

    const [sh, sm] = horaInicio.split(':');
    const [eh, em] = horaFim.split(':');
    const startM = parseInt(sh || 0, 10) * 60 + parseInt(sm || 0, 10);
    let endM = parseInt(eh || 0, 10) * 60 + parseInt(em || 0, 10);

    // Tratamento de fim de dia (23:59, 24:00 ou 00:00 como fechamento do dia = 1440 min)
    if (horaFim === '23:59' || horaFim === '24:00' || (eh === '00' && em === '00' && startM > 0)) {
      endM = 1440;
    }

    let duracaoMin = 0;
    if (endM >= startM) {
      duracaoMin = endM - startM;
    } else {
      duracaoMin = (1440 - startM) + endM;
    }

    activeTurnos.push({
      id: row.id,
      nome: rawNome,
      key,
      label,
      tag,
      hora_inicio: horaInicio,
      hora_fim: horaFim,
      startMinutes: startM,
      endMinutes: endM,
      duracaoMin,
      duracaoFormatada: formatHM(duracaoMin),
      effective_date: row.effective_date
    });
  });

  // Fallback seguro caso não haja registros
  if (activeTurnos.length === 0) {
    activeTurnos.push(
      { id: 8, nome: 'Turno 1', key: 't1', label: '1º Turno', tag: '1ºT', hora_inicio: '05:42', hora_fim: '15:00', startMinutes: 342, endMinutes: 900, duracaoMin: 558, duracaoFormatada: '09:18:00', effective_date: '2026-09-01' },
      { id: 9, nome: 'Turno 2', key: 't2', label: '2º Turno', tag: '2ºT', hora_inicio: '15:00', hora_fim: '23:59', startMinutes: 900, endMinutes: 1440, duracaoMin: 540, duracaoFormatada: '09:00:00', effective_date: '2026-09-01' }
    );
  }

  function getTurnoFromTime(ts) {
    if (!ts) return 't1';
    let hour = 0;
    let minute = 0;
    const str = String(ts).trim();
    if (/^\d{10,12}$/.test(str)) {
      hour = parseInt(str.substring(6, 8), 10);
      minute = parseInt(str.substring(8, 10), 10);
    } else if (str.includes('T')) {
      const d = new Date(str);
      if (!isNaN(d.getTime())) { hour = d.getHours(); minute = d.getMinutes(); }
    } else if (str.includes(' ') && str.includes(':')) {
      const parts = str.split(' ')[1].split(':');
      hour = parseInt(parts[0], 10);
      minute = parseInt(parts[1], 10);
    }
    const totalM = hour * 60 + minute;

    for (let t of activeTurnos) {
      if (t.startMinutes <= t.endMinutes) {
        if (totalM >= t.startMinutes && totalM < t.endMinutes) return t.key;
      } else {
        if (totalM >= t.startMinutes || totalM < t.endMinutes) return t.key;
      }
    }
    if (totalM >= 342 && totalM < 900) return 't1';
    if (totalM >= 900) return 't2';
    return 'outros';
  }

  return {
    activeTurnos,
    effectiveDateUsed,
    getTurnoFromTime
  };
}
