import { CommonModule, DatePipe } from '@angular/common';
import { Component, Input, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HistoricoEvento, HistoricoService } from '../../services/historico.service';

interface Detalhe { campo: string; antes?: string; depois: string; }
interface Linha { evento: HistoricoEvento; detalhes: Detalhe[]; }

@Component({
  selector: 'app-historico-lista',
  standalone: true,
  imports: [CommonModule, FormsModule, DatePipe],
  templateUrl: './historico-lista.html',
  styleUrl: './historico-lista.scss',
})
export class HistoricoLista implements OnInit {
  @Input() areas: string[] = [];
  @Input() treinamentos = false;
  linhas: Linha[] = [];
  area = '';
  pagina = 0;
  tamanho = 20;
  total = 0;
  carregando = false;
  erro = '';
  notaAbertaId: number | null = null;
  novaNota = '';

  constructor(private readonly service: HistoricoService) {}

  nomeArea(area: string): string {
    if (area === 'EPI' || area === 'NR') return area;
    if (area === 'NOTIFICACAO_EPI' || area === 'NOTIFICACAO_TREINAMENTO') return 'Dias de aviso prévio do vencimento';
    return area.charAt(0).toLocaleUpperCase('pt-BR') + area.slice(1).toLocaleLowerCase('pt-BR').replaceAll('_', ' ');
  }

  ngOnInit(): void {
    this.area = this.areas[0] ?? '';
    this.carregar();
  }

  filtrar(): void {
    this.pagina = 0;
    this.total = 0;
    this.carregar();
  }

  get totalPaginas(): number {
    return Math.max(1, Math.ceil(this.total / this.tamanho));
  }

  mudarPagina(delta: number): void {
    const destino = this.pagina + delta;
    if (this.carregando || destino < 0 || destino >= this.totalPaginas) return;
    this.pagina = destino;
    this.carregar();
  }

  carregar(): void {
    if (this.carregando || !this.area) return;
    this.carregando = true;
    this.erro = '';
    this.linhas = [];
    this.notaAbertaId = null;
    this.novaNota = '';
    this.service.listar(this.area, this.pagina, this.tamanho).subscribe({
      next: ({ itens, total }) => {
        this.linhas = this.agrupar(itens);
        this.total = total;
        this.carregando = false;
      },
      error: () => {
        this.erro = 'Não foi possível carregar o histórico.';
        this.carregando = false;
      },
    });
  }

  private agrupar(eventos: HistoricoEvento[]): Linha[] {
    return eventos.map(evento => ({ evento, detalhes: this.descrever(evento) }));
  }

  private descrever(evento: HistoricoEvento): Detalhe[] {
    const antes = evento.antes ?? {};
    const depois = evento.depois ?? {};
    const campos = Object.keys({ ...antes, ...depois });
    const detalhes: Detalhe[] = [];
    if (evento.acao === 'PRESENCA') {
      detalhes.push({ campo: 'Funcionário', depois: evento.funcionarioNome || '_' });
    }
    for (const campo of campos) {
      if (campo === 'funcionarioNome' || (campo === 'funcionarioId' && evento.funcionarioNome)) continue;
      if (JSON.stringify(antes[campo]) === JSON.stringify(depois[campo])) continue;
      detalhes.push({
        campo: this.nomeCampo(campo),
        ...(evento.antes ? { antes: this.texto(antes[campo]) } : {}),
        depois: this.texto(depois[campo]),
      });
    }
    return detalhes;
  }

  private nomeCampo(campo: string): string {
    const nomes: Record<string, string> = { ca: 'CA', nrId: 'ID da NR', funcionarioId: 'ID do funcionário', funcionarioIds: 'IDs dos funcionários', validadeMeses: 'Validade em meses', concluidoEm: 'Concluído em' };
    return nomes[campo] ?? campo.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^./, letra => letra.toLocaleUpperCase('pt-BR'));
  }
  private texto(valor: unknown): string {
    return valor === null || valor === undefined ? '_' : typeof valor === 'boolean' ? (valor ? 'Sim' : 'Não') : typeof valor === 'object' ? JSON.stringify(valor) : String(valor);
  }

  classe(acao: string): string {
    return /DESCARTE|INATIV|EXCLUS/.test(acao) ? 'danger' : /CRIACAO|ENTREGA/.test(acao) ? 'success' : 'warning';
  }

  abrirNota(l: Linha): void { this.notaAbertaId = this.notaAbertaId === l.evento.id ? null : l.evento.id; this.novaNota = ''; }

  salvarNota(l: Linha): void {
    const texto = this.novaNota.trim();
    if (!texto) return;
    this.service.comentar(l.evento.id, texto).subscribe({
      next: (comentarios) => { l.evento.comentarios = comentarios; this.notaAbertaId = null; this.novaNota = ''; },
      error: () => { this.erro = 'Não foi possível salvar a nota.'; },
    });
  }
}