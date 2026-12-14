// Mock de dados — simula a view global_uniao do Supabase com TODAS as colunas
// das 3 fontes: Data (Access) + Full Data (Access) + Relatorio.csv

export interface GlobalUniaoRow {
  // === Identificadores / Composite ===
  composite_id: string;        // bancada_id + ID Mark
  bancada_id: string;
  "ID Mark": number;           // chave técnica original
  
  // Suporte a qualquer coluna vinda do banco (Nomes Originais)
  [key: string]: any;
}

const bancadas = ["BC-01", "BC-02", "BC-03", "BC-04", "BC-05"];
const operadores = ["F. Barros", "M. Souza", "J. Lima", "A. Costa", "R. Pereira"];
const modelos = ["MTR-Y200", "MTR-Y400", "MTR-X150", "MTR-Z80"];
const clientes = ["Sabesp", "Copasa", "Cedae", "Sanepar", "Embasa"];
const resultados: GlobalUniaoRow["data_resultado"][] = ["Aprovado", "Aprovado", "Aprovado", "Aprovado", "Reprovado", "Em análise"];

const seed = (n: number) => {
  let s = n * 9301 + 49297;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
};

export function generateMockRows(count = 250): GlobalUniaoRow[] {
  const rng = seed(42);
  const rows: GlobalUniaoRow[] = [];
  const now = Date.now();
  for (let i = 0; i < count; i++) {
    const bancada = bancadas[Math.floor(rng() * bancadas.length)];
    const idMark = 100000 + i;
    const lote = `LT-2024-${String(2000 + Math.floor(i / 4)).padStart(5, "0")}`;
    const meterNumber = lote; // chave industrial
    const ts = new Date(now - i * 1000 * 60 * 17).toISOString();
    rows.push({
      composite_id: `${bancada}::${idMark}`,
      bancada_id: bancada,
      id_mark: idMark,
      data_serie: `SR${String(700000 + i).padStart(7, "0")}`,
      data_meter_number: meterNumber,
      data_save_time: ts,
      data_operator: operadores[Math.floor(rng() * operadores.length)],
      data_resultado: resultados[Math.floor(rng() * resultados.length)],
      data_modelo: modelos[Math.floor(rng() * modelos.length)],
      data_classe: ["B", "C", "D"][Math.floor(rng() * 3)],
      data_diametro: ["DN15", "DN20", "DN25"][Math.floor(rng() * 3)],
      data_temperatura: +(20 + rng() * 6).toFixed(1),
      data_pressao: +(2.5 + rng() * 1.2).toFixed(2),
      fd_qmax: +(2500 + rng() * 200).toFixed(1),
      fd_qmin: +(20 + rng() * 10).toFixed(2),
      fd_qn: +(1500 + rng() * 100).toFixed(1),
      fd_qt: +(200 + rng() * 40).toFixed(1),
      fd_perda_carga: +(0.15 + rng() * 0.4).toFixed(3),
      fd_erro_qmax: +((rng() - 0.5) * 4).toFixed(2),
      fd_erro_qmin: +((rng() - 0.5) * 8).toFixed(2),
      fd_erro_qn: +((rng() - 0.5) * 3).toFixed(2),
      fd_volume_total: +(100 + rng() * 50).toFixed(2),
      fd_tempo_ensaio: Math.floor(180 + rng() * 60),
      fd_pulsos: Math.floor(8000 + rng() * 2000),
      fd_sensor_temp: +(22 + rng() * 4).toFixed(1),
      fd_sensor_vazao: +(1450 + rng() * 120).toFixed(1),
      fd_status_payload: rng() > 0.05 ? "OK" : "WARN",
      rel_lote_produto: meterNumber, // Vinculado ao Meter Number
      rel_lacre_inmetro: `INM-${String(900000 + i).padStart(7, "0")}`,
      rel_data_fabricacao: new Date(now - (i + 30) * 86400000).toISOString().slice(0, 10),
      rel_cliente: clientes[Math.floor(rng() * clientes.length)],
      rel_nota_fiscal: `NF-${String(45000 + i).padStart(6, "0")}`,
      rel_observacao: rng() > 0.7 ? "Reensaio solicitado" : "—",
      rel_lote_fabricacao: `FAB-${String(120 + Math.floor(i / 10)).padStart(4, "0")}`,
    });
  }
  return rows;
}


export interface BancadaStatus {
  id: string;
  nome: string;
  status: "online" | "offline" | "instavel";
  ultimoSync: string;
  ensaiosHoje: number;
  pathData: string;
  pathFullData: string;
}

export const BANCADAS_STATUS: BancadaStatus[] = [
  { id: "BC-01", nome: "Bancada 1", status: "online", ultimoSync: "há 1 min", ensaiosHoje: 87, pathData: "C:\\Users\\User\\Documents\\BD\\database1\\Data.accdb", pathFullData: "C:\\Users\\User\\Documents\\BD\\database1\\FullData.accdb" },
  { id: "BC-02", nome: "Bancada 2 (Unidade D)", status: "online", ultimoSync: "há 3 min", ensaiosHoje: 64, pathData: "C:\\Users\\User\\Documents\\BD\\database2\\Data.accdb", pathFullData: "C:\\Users\\User\\Documents\\BD\\database2\\FullData.accdb" },
  { id: "BC-03", nome: "Bancada 2 (Unidade E)", status: "instavel", ultimoSync: "há 1h 47min", ensaiosHoje: 12, pathData: "C:\\Users\\User\\Documents\\BD\\database3\\Data.accdb", pathFullData: "C:\\Users\\User\\Documents\\BD\\database3\\FullData.accdb" },
  { id: "BC-04", nome: "Bancada 3", status: "online", ultimoSync: "há 6 min", ensaiosHoje: 45, pathData: "C:\\Users\\User\\Documents\\BD\\database4\\Data.accdb", pathFullData: "C:\\Users\\User\\Documents\\BD\\database4\\FullData.accdb" },
  { id: "BC-05", nome: "Bancada 4", status: "offline", ultimoSync: "há 5h 12min", ensaiosHoje: 0, pathData: "C:\\Users\\User\\Documents\\BD\\database5\\Data.accdb", pathFullData: "C:\\Users\\User\\Documents\\BD\\database5\\FullData.accdb" },
];
