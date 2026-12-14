import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes, Navigate } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { GlobalSync } from "@/components/GlobalSync";
import { RequireAuth } from "@/components/RequireAuth";
import Index from "./pages/Index.tsx";
import NotFound from "./pages/NotFound.tsx";
import Login from "./pages/Login.tsx";
import Dashboard from "./pages/Dashboard.tsx";
import Monitor from "./pages/Monitor.tsx";
import Monitor2 from "./pages/Monitor2.tsx";
import Ensaios from "./pages/Ensaios.tsx";
import EnsaioDetalhe from "./pages/EnsaioDetalhe.tsx";
import Engenharia from "./pages/Engenharia.tsx";
import Op from "./pages/Op.tsx";
import Embalagem from "./pages/Embalagem.tsx";
import Ajuda from "./pages/Ajuda.tsx";
import ConsultaLote from "./pages/ConsultaLote.tsx";
import ConsultaInspecao from "./pages/ConsultaInspecao.tsx";
import ConsultaGeral from "./pages/ConsultaGeral.tsx";
import Inspecao from "./pages/Inspecao.tsx";
import DiarioProducao from "./pages/DiarioProducao.tsx";
import Paradas from "./pages/Paradas.tsx";
import Oee from "./pages/Oee.tsx";
import Indicadores from "./pages/Indicadores.tsx";

import { LanguageProvider } from "./i18n/LanguageContext";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <LanguageProvider>
      <GlobalSync />
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<Index />} />
            <Route path="/login" element={<Login />} />
            <Route path="/dashboard" element={<RequireAuth><Dashboard /></RequireAuth>} />
            <Route path="/monitor" element={<RequireAuth><Monitor2 /></RequireAuth>} />
            <Route path="/monitor-2" element={<RequireAuth><Monitor /></RequireAuth>} />
            <Route path="/indicadores" element={<RequireAuth><Indicadores /></RequireAuth>} />
            <Route path="/oee" element={<Navigate to="/indicadores" replace />} />
            <Route path="/ensaios" element={<RequireAuth><Ensaios /></RequireAuth>} />
            <Route path="/ensaio/:id" element={<RequireAuth><EnsaioDetalhe /></RequireAuth>} />
            <Route path="/engenharia" element={<RequireAuth><Engenharia /></RequireAuth>} />
            <Route path="/embalagem" element={<RequireAuth><Embalagem /></RequireAuth>} />
            <Route path="/op" element={<RequireAuth><Op /></RequireAuth>} />
            <Route path="/diario-producao" element={<RequireAuth><DiarioProducao /></RequireAuth>} />
            <Route path="/paradas" element={<RequireAuth><Paradas /></RequireAuth>} />
            <Route path="/inspecao" element={<RequireAuth><Inspecao /></RequireAuth>} />
            <Route path="/consulta-serial" element={<RequireAuth><ConsultaLote /></RequireAuth>} />
            <Route path="/consulta-inspecao" element={<RequireAuth><ConsultaInspecao /></RequireAuth>} />
            <Route path="/consulta-geral" element={<RequireAuth><ConsultaGeral /></RequireAuth>} />
            <Route path="/ajuda" element={<RequireAuth><Ajuda /></RequireAuth>} />
            <Route path="/tabelao" element={<Navigate to="/ensaios" replace />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </BrowserRouter>
      </TooltipProvider>
    </LanguageProvider>
  </QueryClientProvider>
);

export default App;
