import { useQuery, keepPreviousData } from "@tanstack/react-query";
import { type GlobalUniaoRow } from "@/lib/mockData";

export interface ColumnDef {
  key: string;
  label: string;
  group: "ID" | "Data" | "Full Data" | "Relatório" | "Tempos e Etapas";
}

export const useColumns = () => {
  return useQuery({
    queryKey: ["database_columns"],
    queryFn: async () => {
      const res = await fetch('/api/columns');
      if (!res.ok) {
        throw new Error('Erro ao buscar colunas do servidor local');
      }
      return (await res.json()) as ColumnDef[];
    },
    staleTime: 1000 * 60 * 5, // 5 min cache
  });
};

export interface LayoutConfig {
  visibleCols: string[] | null;
  columnOrder: string[] | null;
}

export const useLayoutConfig = () => {
  return useQuery({
    queryKey: ["layout_config"],
    queryFn: async () => {
      const res = await fetch('/api/config/layout');
      if (!res.ok) {
        throw new Error('Erro ao buscar configuração de layout');
      }
      return (await res.json()) as LayoutConfig;
    },
  });
};

export const useOpLayoutConfig = () => {
  return useQuery({
    queryKey: ["op_layout_config"],
    queryFn: async () => {
      const res = await fetch('/api/config/op_layout');
      if (!res.ok) {
        throw new Error('Erro ao buscar configuração do layout de OP');
      }
      return (await res.json()) as LayoutConfig;
    },
  });
};

interface FetchParams {
  page: number;
  pageSize: number;
  search: string;
  bancadaFilter: string;
  resultadoFilter: string;
  orderBy?: string;
  orderDirection?: "ASC" | "DESC";
}

export const useGlobalUniao = ({
  page,
  pageSize,
  search,
  bancadaFilter,
  resultadoFilter,
  orderBy = "Save time",
  orderDirection = "DESC",
}: FetchParams) => {
  return useQuery({
    queryKey: ["global_uniao", page, pageSize, search, bancadaFilter, resultadoFilter, orderBy, orderDirection],
    queryFn: async () => {
      const queryParams = new URLSearchParams({
        page: page.toString(),
        pageSize: pageSize.toString(),
        search,
        bancadaFilter,
        resultadoFilter,
        orderBy,
        orderDirection
      });

      const res = await fetch(`/api/global_uniao?${queryParams}`);
      if (!res.ok) {
        throw new Error('Erro ao buscar dados do servidor local');
      }

      const { data, count } = await res.json();
      return {
        data: data as GlobalUniaoRow[],
        count: count || 0,
      };
    },
    placeholderData: keepPreviousData,
  });
};
