import { Component, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  Router,
  NavigationEnd,
  RouterLink,
  RouterLinkActive,
  RouterOutlet,
} from '@angular/router';

import { NotificacaoService, EpiMonitorado, RegraAviso } from './services/notificacao';
import { AuthService } from './services/auth/auth';
import { TreinamentoService, ParticipacaoTreinamento, TreinamentoPortal } from './services/treinamento.service';
import { FuncionarioService } from './services/funcionario.service';
import { forkJoin } from 'rxjs';

@Component({
  selector: 'app-root',
  host: {
    '(window:scroll)': 'onWindowScroll()',
    '(document:click)': 'fecharNotificacoesSeClicarFora($event)',
  },
  imports: [
    RouterLink,
    RouterLinkActive,
    RouterOutlet,
    FormsModule,
  ],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {
  sair(): void { this.authService.logout(); }
	protected readonly title = signal('tst-gestao');
  readonly rotaMeusEpis = ['/funcionario/meus-epis'];
  readonly rotaMeusTreinamentos = ['/funcionario/meus-treinamentos'];
  readonly rotaEpiBusca = ['/epi/busca'];
  readonly rotaEpiCadastro = ['/epi/cadastro'];
  readonly rotaEpiEntrega = ['/epi/entrega'];
  readonly rotaEpiHistorico = ['/epi/historico'];

  estaNoTopo = true;

  notificacoesAbertas = false;
  configuracaoAberta = false;

  regraCaOuNr = '';
  isNorma = false;
  diasAviso = 30;
  erroConfiguracaoAviso = '';

  constructor(
    private readonly router: Router,
    private readonly notificacaoService: NotificacaoService,
    private readonly authService: AuthService,
    private readonly treinamentoService: TreinamentoService,
    private readonly funcionarioService: FuncionarioService,
  ) {
    if (this.authService.podeVerAdministracao()) this.notificacaoService.carregarRegrasAviso().subscribe({
      error: () => {
        this.erroConfiguracaoAviso = 'Não foi possível carregar as regras de aviso.';
      },
    });

    this.router.events.subscribe(event=>{if(event instanceof NavigationEnd && this.authService.isAuthenticated()){
      this.notificacaoService.carregarEpis().subscribe({error:()=>{}});
      this.carregarAvisosTreinamento();
      if(this.authService.podeVerAdministracao())this.notificacaoService.carregarRegrasAviso().subscribe({error:()=>{}});
    }});
    this.atualizarPosicaoScroll();
  }

  /* =========================================
     HEADER
  ========================================= */

  get showHeader(): boolean {
    return this.router.url !== '/login';
  }

  get isTst(): boolean {
    return ['tst','ADM'].includes(this.authService.usuario?.permissoes ?? '');
  }

  get isOperario(): boolean {
    return !this.isTst;
  }

  get isFuncionarioArea(): boolean {
    return this.router.url.startsWith('/funcionario');
  }

  get tituloArea(): string {
    if (this.isOperario) {
      return 'Portal do funcionário';
    }

    if (!this.isFuncionarioArea) {
      return 'Sistema de Gerenciamento';
    }

    return 'Minha área';
  }

  get subtituloArea(): string {
    return this.isFuncionarioArea || this.isOperario
      ? 'Área individual de segurança'
      : 'Segurança do Trabalho';
  }
 /* =========================================
     SOMENTE EPIs PRÓXIMOS DO VENCIMENTO
  ========================================= */

  get episProximosDoVencimento(): EpiMonitorado[] {
    return this.episComNotificacao.filter(
      (epi) =>
        !this.notificacaoService.estaVencido(
          epi.vencimento
        ) &&
        this.notificacaoService.deveAvisarEpi(
          epi.vencimento,
          epi.ca,
        )
    );
  }


  /* =========================================
     QUANTIDADE NO SINO
  ========================================= */

  avisosTreinamento: Array<{id:string; nome:string; nr:string; funcionario:string; dias:number}> = [];
  carregandoTreinamentos = true; erroTreinamentos = false; private consultaTreinos = 0;
  private diasTreinamento(vencimento: string | null | undefined): number | null {
    if (!vencimento) return null; const d = new Date(vencimento.slice(0,10)+'T12:00:00'); if (Number.isNaN(d.getTime())) return null;
    const agora = new Date(); return Math.round((Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())-Date.UTC(agora.getFullYear(),agora.getMonth(),agora.getDate()))/86400000);
  }
  carregarAvisosTreinamento(): void {
    const consulta=++this.consultaTreinos; this.carregandoTreinamentos=true; this.erroTreinamentos=false; this.avisosTreinamento=[];
    if (this.isTst) {
      forkJoin({turmas:this.treinamentoService.turmas(),funcionarios:this.funcionarioService.listar()}).subscribe({next:({turmas,funcionarios})=>{
        if(consulta!==this.consultaTreinos)return; const ativos=new Set(funcionarios.filter(f=>f.status==='At'||f.status==='Af').map(f=>f.id));
        this.avisosTreinamento=turmas.flatMap((t:ParticipacaoTreinamento)=>{
          if(!t.presente || !t.validadeMeses || !ativos.has(t.funcionarioId))return [];
          let data=t.vencimento; if(!data){const inicio=new Date(t.data+'T12:00:00');if(Number.isNaN(inicio.getTime()))return [];inicio.setDate(inicio.getDate()+Math.round(t.validadeMeses*30.436875));data=[inicio.getFullYear(),String(inicio.getMonth()+1).padStart(2,'0'),String(inicio.getDate()).padStart(2,'0')].join('-');}
          const dias=this.diasTreinamento(data);return dias!==null && dias<=30?[{id:t.id+':'+t.funcionarioId,nome:t.nrNome,nr:String(t.nrNumero),funcionario:t.funcionario,dias}]:[];
        });this.carregandoTreinamentos=false;
      },error:()=>{if(consulta===this.consultaTreinos){this.carregandoTreinamentos=false;this.erroTreinamentos=true;}}});
    } else {
      this.treinamentoService.meusTreinamentos().subscribe({next:(turmas:TreinamentoPortal[])=>{if(consulta!==this.consultaTreinos)return;this.avisosTreinamento=turmas.flatMap(t=>{const dias=this.diasTreinamento(t.vencimento);return t.presente && dias!==null && dias<=(t.diasAviso ?? 30)?[{id:String(t.id),nome:t.nome ?? 'Treinamento',nr:t.nr,funcionario:this.authService.usuario?.nome ?? '',dias}]:[];});this.carregandoTreinamentos=false;},error:()=>{if(consulta===this.consultaTreinos){this.carregandoTreinamentos=false;this.erroTreinamentos=true;}}});
    }
  }
  get carregandoNotificacoes(): boolean { return this.notificacaoService.carregandoEpis() || this.carregandoTreinamentos; }
  get erroNotificacoes(): boolean { return this.notificacaoService.erroEpis() || this.erroTreinamentos; }
  get totalNotificacoes(): number {
    return this.episComNotificacao.length + this.avisosTreinamento.length;
  }

  /* =========================================
     DIAS RESTANTES
  ========================================= */

  diasRestantes(
    epi: EpiMonitorado
  ): number | null {

    return this.notificacaoService
      .calcularDiasRestantes(
        epi.vencimento
      );
  }

  /* =========================================
     ABRIR / FECHAR NOTIFICAÇÕES
  ========================================= */

  alternarNotificacoes(event?: MouseEvent): void {
    event?.stopPropagation();

    this.notificacoesAbertas =
      !this.notificacoesAbertas;

    if (!this.notificacoesAbertas) {
      this.configuracaoAberta = false;
    }
  }


  /* =========================================
     ABRIR CONFIGURAÇÕES
  ========================================= */

  alternarConfiguracao(event?: MouseEvent): void {
 if(!this.authService.podeEditarEpi())return;
    event?.stopPropagation();

    this.configuracaoAberta =
      !this.configuracaoAberta;
  }


  /* =========================================
     SALVAR CONFIGURAÇÃO
  ========================================= */

  get regrasAviso(): RegraAviso[] {
    return this.notificacaoService.regrasAviso();
  }

  editarRegraAviso(regra: RegraAviso): void {
    this.regraCaOuNr = regra.caOuNr;
    this.isNorma = regra.isNorma;
    this.diasAviso = regra.diasAviso;
    this.erroConfiguracaoAviso = '';
  }

  salvarRegraAviso(event?: MouseEvent): void {
 if(!this.authService.podeEditarEpi())return;
    event?.stopPropagation();

    const caOuNr = this.regraCaOuNr.trim();
    if (!/^\d+$/.test(caOuNr) || Number(caOuNr)>2147483647 || Number(caOuNr)<(this.isNorma?0:1) || !Number.isInteger(this.diasAviso) || this.diasAviso <= 0) {
      this.erroConfiguracaoAviso = 'Informe CA/NR com até 15 caracteres e dias de aviso inteiro maior que zero.';
      return;
    }

    this.notificacaoService
      .salvarRegraAviso({ caOuNr, diasAviso: this.diasAviso, isNorma: this.isNorma })
      .subscribe({
        next: () => {
          this.regraCaOuNr = '';
          this.isNorma = false;
          this.diasAviso = 30;
          this.erroConfiguracaoAviso = '';
        },
        error: () => {
          this.erroConfiguracaoAviso = 'Não foi possível salvar a regra de aviso.';
        },
      });
  }

  excluirRegraAviso(regra: RegraAviso, event?: MouseEvent): void {
 if(!this.authService.podeEditarEpi())return;
    event?.stopPropagation();
    this.notificacaoService.excluirRegraAviso(regra.id, regra.isNorma).subscribe({
      error: () => {
        this.erroConfiguracaoAviso = 'Não foi possível excluir a regra de aviso.';
      },
    });
  }

  fecharNotificacoesSeClicarFora(event: MouseEvent): void {
    const target = event.target as HTMLElement | null;

    if (target?.closest('.notification-area')) {
      return;
    }

    this.notificacoesAbertas = false;
    this.configuracaoAberta = false;
  }

  onWindowScroll(): void {
    this.atualizarPosicaoScroll();
  }

  voltarAoTopo(): void {
    window.scrollTo({
      top: 0,
      behavior: 'smooth',
    });
  }

  irParaEpi(view: 'busca' | 'cadastro' | 'entrega' | 'historico'): void {
    void this.router.navigate(['/epi', view]);
  }

  // =====================================================
  // STATUS COMPARTILHADO DOS EPIs
  // =====================================================

  get todosEpis(): EpiMonitorado[] {
    return this.notificacaoService.todosEpis;
  }

  get totalEpis(): number {
    return this.notificacaoService.totalEpis;
  }

  get episComNotificacao(): EpiMonitorado[] {
    return this.notificacaoService.episComNotificacao;
  }

  get episVencidos(): EpiMonitorado[] {
    return this.notificacaoService.episVencidos;
  }

  get episProximos(): EpiMonitorado[] {
    return this.notificacaoService.episProximos;
  }

  get episEmDia(): EpiMonitorado[] {
    return this.notificacaoService.episEmDia;
  }

  get totalPendencias(): number {
    return this.notificacaoService.totalPendencias;
  }

  get percentualValidos(): number {
    return this.notificacaoService.percentualValidos;
  }

  get mensagemPrioridade(): string {
    return this.notificacaoService.mensagemPrioridade;
  }

  estaVencido(epi: EpiMonitorado): boolean {
    return this.notificacaoService.estaVencidoEpi(epi);
  }

  textoVencimento(epi: EpiMonitorado): string {
    return this.notificacaoService.textoVencimento(epi);
  }

  private atualizarPosicaoScroll(): void {
    this.estaNoTopo =
      typeof window === 'undefined' ||
      window.scrollY <= 8;
  }

  private formatarDataAtual(): string {
    return this.notificacaoService.obterDataAtualFormatada();
  }
};

