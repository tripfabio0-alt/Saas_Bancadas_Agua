# Instruções e Cálculos do Dashboard de Ensaios

Este documento guarda o registro dos cálculos utilizados no sistema para métricas como Performance, OEE e Capacidade Teórica.

## 1. Cálculo da Performance Teórica

A performance teórica determina a capacidade máxima (ideal) de produção de acordo com as variáveis de ciclo de cada medidor.

### Passo a passo do cálculo (Exemplo G1.6)

1. **Tempo Total Disponível (Turno):**
   - 1 Turno = 540 minutos.

2. **Ciclo por Medidor:**
   - Exemplo para o modelo `G1.6` (ou similar): 56 minutos (tempo de ciclo da bancada).
   - Produção teórica por bancada: `540 minutos / 56 (tempo de ciclo)` = `9,64` bancadas (ciclos) por turno.
   
3. **Capacidade por Bancada:**
   - Quantidade de medidores por bancada (de acordo com o modelo, ex: G1.6 = 12 posições).
   - `9,64 ciclos * 12 medidores` = `~ 115,71` medidores por bancada por turno.

4. **Capacidade Total:**
   - O sistema possui 4 bancadas ativas.
   - Total por turno: `~ 115,71 * 4 bancadas * 1 turno` = **462 medidores teóricos/turno**.

Se a fábrica rodar 2 turnos:
- Total diário (2 turnos): `462 * 2` = **924 medidores teóricos/dia**.

## 2. Cálculo de Performance (%)

No dashboard, a **Performance** é o comparativo direto entre o que foi efetivamente produzido e a capacidade teórica ideal no mesmo período de tempo:

**Fórmula Básica:**
> **Performance por turno = Produzido / Ideal (%)**

**Aplicação no Dashboard:**
- O sistema captura os ensaios realizados (Produzido).
- Calcula o tempo ideal somando o tempo de ciclo de cada medidor aprovado/ensaiado.
- Divide o Tempo Ideal (Produzido * Tempo de Ciclo) pelo Tempo Operacional (tempo em que a bancada esteve ativa).

## 3. OEE (Overall Equipment Effectiveness)

O OEE no sistema é composto pela multiplicação de três fatores:

1. **Disponibilidade (Availability):**
   - `Tempo Operacional / Tempo Planejado`
   - Mede o quanto de tempo a bancada esteve operando em relação ao tempo que ela *deveria* estar operando.

2. **Performance:**
   - `Tempo Ideal Total / Tempo Operacional`
   - Onde o Tempo Ideal é baseado no cálculo detalhado acima (Produzido vs. Ideal).

3. **Qualidade (Quality):**
   - `Aprovados (OK) / Total Ensaiado`
   - Mede quantos medidores passaram no ensaio (sem falha mecânica, visual ou vazamento) em relação ao total processado.

**Fórmula Final OEE:**
> **OEE (%) = Disponibilidade * Performance * Qualidade**
