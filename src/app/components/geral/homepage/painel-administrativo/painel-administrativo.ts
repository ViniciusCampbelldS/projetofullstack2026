import { CommonModule } from '@angular/common';
import { Component, input } from '@angular/core';
import { HeroAdministrativo } from './hero-administrativo/hero-administrativo';
import { PainelConformidade } from './painel-conformidade/painel-conformidade';
import { PainelPendencias } from './painel-pendencias/painel-pendencias';

@Component({
  selector: 'app-painel-administrativo',
  standalone: true,
  imports: [CommonModule, HeroAdministrativo, PainelConformidade, PainelPendencias],
  templateUrl: './painel-administrativo.html',
  styleUrl: './painel-administrativo.scss',
})
export class PainelAdministrativo {
  exibirEpis = false;
  exibirTreinamentos = false;
  carregandoEpis = input.required<boolean>();
  treinosAgendados = input.required<number>();
  pendenciasTreinamentos = input.required<any[]>();
  dataHoje = input.required<string>();
  saudacao = input.required<string>();
  percentualEpisValidos = input.required<number>();
  possuiDadosTreinamento = input.required<boolean>();
  percentualTreinamentosValidos = input.required<number>();
  totalTreinamentos = input.required<number>();
  treinamentosEmDia = input.required<number>();
  treinamentosProximos = input.required<number>();
  treinamentosVencidos = input.required<number>();
  carregandoTreinamentos = input.required<boolean>();
  erroTreinamentos = input.required<string>();
  totalEpis = input.required<number>();
  episEmDia = input.required<any[]>();
  episProximos = input.required<any[]>();
  episVencidos = input.required<any[]>();
  episDentroDaValidade = input.required<any[]>();
  totalPendencias = input.required<number>();
  mensagemPrioridade = input.required<string>();
  episComNotificacao = input.required<any[]>();
  estaVencido = input.required<(epi: any) => boolean>();
  textoVencimento = input.required<(epi: any) => string>();
}
