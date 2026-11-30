import {Subject, timer, of, switchMap, catchError, distinctUntilChanged, finalize} from 'rxjs';
import {takeUntilDestroyed} from '@angular/core/rxjs-interop';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
// EpiRequest é usado para cadastrar um único EPI.
// EpiCreateRequest fica reservado para cadastro em lote.
// Importa os modelos utilizados no cadastro individual/em lote e na edição.
import { EpiCreateRequest, EpiRequest, EpiResponse, EpiUpdateRequest } from '../../../models/epi';
import { EpiService } from '../../..//services/epi.service';
import { Component, OnInit, effect, inject, Input, DestroyRef, output } from '@angular/core';
import { NotificacaoService, EpiMonitorado } from '../../../services/notificacao';
import { AuthService } from '../../../services/auth/auth';

type StatusClass = 'status-expired' | 'status-warning' | 'status-good';

interface BuscaEpiForm {
  nome: string;
  ca: string;
  lote: string;
  validade: string;
  quantidade: number;
  funcionario: string;
  situacao: string;
}

interface BuscaEpiEditForm {
  nome: string;
  ca: string;
  lote: string;
  validade: string;
  substituido: boolean;
}

interface BuscaEpiRow {
  id: number;
  funcionario: string;
  // IDs preservados para o PUT.
  funcionarioIds?: number[];
  nome: string;
  ca: string;
  // Data de vencimento formatada.
  vencimento: string;
  lote?: string;
  substituido?: boolean;
  
  dataDescarte?:string|null;
  motivoDescarte?:string|null;
  responsavelDescarteId?:number|null;
  // Situação calculada de vencimento, como "Vencido", "Próximo do vencimento" ou "Distante do vencimento".
  status: string;
  // Classe visual.
  statusClass: StatusClass;
}

@Component({
  selector: 'app-busca-epi',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './busca-epi.html',
  styleUrl: './busca-epi.scss',
})
export class BuscaEpi implements OnInit {
  @Input() modoCadastro=false;
  @Input() somenteFormulario = false;
  readonly episCadastrados = output<void>();

  get prefixoCampos(): string {
    return this.somenteFormulario ? 'cadastro-epi-' : 'epi-';
  }

  salvando=false;
  carregando=false;
  sugestoesCa:Array<{ca:number;nome:string}>=[];
  carregandoSugestoes=false;
  erroSugestoes='';
  indiceSugestao=-1;
  private caSelecionado='';
  get nomeDoCaBloqueado(): boolean { return this.modoCadastro && !!this.caSelecionado && Number(this.caSelecionado) === Number(this.form.ca); }
  private readonly caBusca=new Subject<string>();
  private readonly destroyRef=inject(DestroyRef);
  constructor(){
    this.caBusca.pipe(distinctUntilChanged(),switchMap(ca=>{
      this.sugestoesCa=[];this.indiceSugestao=-1;this.erroSugestoes='';
      if(!/^\d+$/.test(ca)){this.carregandoSugestoes=false;return of([]);}
      this.carregandoSugestoes=true;
      return timer(250).pipe(switchMap(()=>this.epiService.sugestoes(ca)),catchError(()=>{this.erroSugestoes='Não foi possível verificar o CA. Tente novamente antes de salvar.';return of([]);}),finalize(()=>this.carregandoSugestoes=false));
    }),takeUntilDestroyed(this.destroyRef)).subscribe(items=>{
      this.sugestoesCa=items;
      const exato=items.find(item=>Number(item.ca)===Number(this.form.ca) && !!item.nome?.trim());
      if(exato){ this.form.nome=exato.nome; this.caSelecionado=String(exato.ca); if(!this.modoCadastro)this.aplicarFiltros(); }
    });
  }
  alterarCa(){
    if(this.caSelecionado && Number(this.caSelecionado)!==Number(this.form.ca)){this.form.nome='';this.caSelecionado='';}
    const ca=this.form.ca.trim();
    this.caBusca.next(/^\d+$/.test(ca) && Number(ca)>0 && Number(ca)<=2147483647 ? String(Number(ca)) : '');
    if(!this.modoCadastro)this.aplicarFiltros();
  }
  tentarConsultarCa(){ this.caBusca.next(''); this.alterarCa(); }
  selecionarSugestao(s:{ca:number;nome:string}){this.caBusca.next('');this.form.ca=String(s.ca);this.form.nome=s.nome;this.caSelecionado=this.form.ca;this.sugestoesCa=[];this.indiceSugestao=-1;if(!this.modoCadastro)this.aplicarFiltros();}
  navegarSugestoes(e:KeyboardEvent){
    if(e.key==='Escape'){this.caBusca.next('');return;}
    if(!this.sugestoesCa.length)return;
    if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();const d=e.key==='ArrowDown'?1:-1;this.indiceSugestao=(this.indiceSugestao+d+this.sugestoesCa.length)%this.sugestoesCa.length;}
    if(e.key==='Enter'&&this.indiceSugestao>=0){e.preventDefault();this.selecionarSugestao(this.sugestoesCa[this.indiceSugestao]);}
  }
  private readonly epiService = inject(EpiService);
  private notificacaoService = inject(NotificacaoService);
  private authService = inject(AuthService);

  epis: BuscaEpiRow[] = [];
  resultados: BuscaEpiRow[] = [];
  linhasPorPagina = 20;
  pagina = 0;
  get totalPaginas(): number { return Math.max(1, Math.ceil(this.resultados.length / this.linhasPorPagina)); }
  get resultadosDaPagina(): BuscaEpiRow[] {
    const inicio = this.pagina * this.linhasPorPagina;
    return this.resultados.slice(inicio, inicio + this.linhasPorPagina);
  }
  exportMessage = '';
  modalDescarteAberto = false;
  modalEdicaoAberto = false;
  itemSelecionado: BuscaEpiRow | null = null;
  itemEditando: BuscaEpiRow | null = null;
  motivoDescarte = '';
  dataDescarte=this.hoje();
  incluirDescartados=false;
  modalSubstituicaoAberto=false;
  itemSubstituindo:BuscaEpiRow|null=null;
  alternativas:EpiResponse[]=[];
  novoEpiId:number|null=null;
  motivoSubstituicao='';dataSubstituicao=this.hoje();
  carregandoAlternativas=false;enviandoAcao=false;erroAcao='';
  incluirSubstituidos = false;
  form: BuscaEpiForm = this.criarFormVazio();
  editForm: BuscaEpiEditForm = this.criarEditFormVazio();
  epiEditandoId: number | null = null;
  mensagem = '';
  erro = '';
  private readonly observarRegrasAviso = effect(() => {
    this.notificacaoService.regrasAviso();
    this.recalcularStatuses();
    this.aplicarFiltros();
  });

  get podeEditar(): boolean {
    return this.authService.podeEditarEpi();
  }

  get perfilAtual(): string {
    return this.authService.obterPerfil();
  }

  get podeSalvar(): boolean {
    return Boolean(
      (!this.modoCadastro || (!this.carregandoSugestoes && !this.erroSugestoes)) &&
      this.form.nome.trim() &&
      /^\d+$/.test(this.form.ca.trim()) && Number(this.form.ca)>0 && Number(this.form.ca)<=2147483647 &&
      this.form.lote.trim() &&
      this.form.validade &&
      Number.isInteger(this.form.quantidade) &&
      this.form.quantidade > 0 && this.form.quantidade <= 1000,
    );
  }

  carregarEpis(): void {
    this.carregando=true;this.erro="";this.epis=[];this.resultados=[];
    this.epiService.listar().pipe(finalize(()=>this.carregando=false)).subscribe({
      next: (epis) => {
        this.epis = this.extrairListaEpis(epis).map((epi) => this.mapearEpiParaLinha(epi));
        this.recalcularStatuses();
        this.aplicarFiltros();
      },
      error: () => {
        this.erro = 'Não foi possível carregar os epis.';
      },
    });
  }

  ngOnInit(): void {
    if (!this.somenteFormulario) {
      this.carregarEpis();
    }
  }

  async exportarRelatorio(formato: 'pdf' | 'odf' | 'xlsx' | 'xml'): Promise<void> {
    const linhas = this.resultados.map(item => ({
      funcionario: item.funcionario, epi: item.nome, ca: item.ca,
      vencimento: item.vencimento, status: item.status,
    }));
    try {
      const { gerarRelatorio } = await import('../../../services/exportar-relatorio');
      const arquivo = await gerarRelatorio(linhas, formato);
      const url = URL.createObjectURL(arquivo.blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `relatorio-epis.${arquivo.extensao}`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      this.exportMessage = `Relatório .${arquivo.extensao} gerado localmente.`;
    } catch {
      this.exportMessage = 'Não foi possível gerar o relatório. Tente novamente.';
    }
  }

  /*
   * Cadastra um ou mais EPIs usando a API Java.
   *
   * O formulário possui um campo de quantidade.
   * Por isso, utiliza POST /epis/bulk.
   *
   * A data do HTML chega em yyyy-MM-dd e é enviada
   * diretamente no campo vencimento, esperado pelo Java.
   */
  salvarEpi(): void {
    // Verifica se o usuário pode cadastrar EPIs.
    if (this.salvando)return;
    if (!this.podeEditar) {
      this.exportMessage = `Perfil ${this.perfilAtual} não possui permissão para cadastrar EPIs.`;
      return;
    }

    // Verifica os campos obrigatórios.
    if (!this.podeSalvar) {
      this.exportMessage = 'Preencha todos os campos obrigatórios antes de salvar.';
      return;
    }

    /*
     * Monta os dados de um único EPI.
     *
     * Atenção:
     * Monta o payload correspondente ao POST /epis.
     */
    const epiBase: EpiRequest = {
      nome: this.form.nome.trim(),
      ca: Number(this.form.ca),
      lote: this.form.lote.trim(),
      // O input type="date" fornece yyyy-MM-dd.
      // Não converter para dd/MM/yyyy.
      vencimento: this.form.validade,
      substituido: false,
      // Cadastra inicialmente sem vincular funcionários.
      funcionarioIds: [],
    };

    /*
     * Gera a quantidade de registros solicitada.
     *
     * No modelo atual, cada unidade criada será um registro
     * independente na tabela epis.
     */
    const payload: EpiCreateRequest = {
      epis: Array.from(
        { length: this.form.quantidade },
        () => ({
          ...epiBase,
          // Cada registro recebe sua própria lista de IDs.
          funcionarioIds: [...epiBase.funcionarioIds],
        })
      ),
    };

    // Envia os registros para POST /epis/bulk.
    this.salvando=true;
    this.epiService.cadastrarEmLote(payload).pipe(finalize(()=>this.salvando=false)).subscribe({
      // Executado quando o cadastro for concluído.
      next: (response) => {// A resposta em lote contém a propriedade "items".
        // Cada item é um EpiResponse individual.
        if (this.somenteFormulario) {
          this.episCadastrados.emit();
        } else {
          const novosEpis = response.items.map(epi => this.mapearEpiParaLinha(epi));
          this.epis = [...novosEpis, ...this.epis];
          this.recalcularStatuses();
          this.aplicarFiltros();
        }

        // Limpa o formulário após o sucesso.
        this.limparCadastro();

        // Informa quantos registros foram criados.
        this.exportMessage =
          `${response.items.length} EPI(s) cadastrado(s) com sucesso.`;
      },

				// Executado quando o backend rejeita a requisição.
				error: (erro) => {

					// Exibe os detalhes para facilitar o diagnóstico.
					console.error(
						'Erro ao cadastrar EPI:',
						erro
					);

					// Usa a mensagem retornada pela API quando disponível.
					this.exportMessage =
						erro?.error?.detail ??
						erro?.error?.message ??
						'Não foi possível cadastrar o EPI. Verifique os dados e a data de validade.';
				},
			});
	}

	limpar(): void {
		this.caBusca.next('');
		this.caSelecionado = '';
		this.form = this.criarFormVazio();
		this.resultados = [...this.epis];
		this.exportMessage = '';
	}

  aplicarFiltros(): void {
    this.pagina = 0;
    if(this.modoCadastro){this.resultados=[...this.epis];return;}
    const nomeFiltro = this.normalizarTexto(this.form.nome);
    const caFiltro = this.normalizarTexto(this.form.ca);
    const loteFiltro=this.normalizarTexto(this.form.lote);
    const validadeFiltro = this.normalizarTexto(this.form.validade);
    const funcionarioFiltro = this.normalizarTexto(this.form.funcionario);
    const situacaoFiltro = this.normalizarTexto(this.form.situacao);

    this.resultados = this.epis.filter((item) => {
      const nome = this.normalizarTexto(item.nome);
      const ca = this.normalizarTexto(item.ca);
      const vencimento = this.normalizarTexto(item.vencimento);
      const funcionario = this.normalizarTexto(item.funcionario);
      const situacao = this.normalizarTexto(item.status);

      return (
        (!nomeFiltro || nome.includes(nomeFiltro)) &&
        (!caFiltro || ca.includes(caFiltro)) &&
        (!loteFiltro || this.normalizarTexto(item.lote).includes(loteFiltro)) &&
        (!validadeFiltro || vencimento.includes(validadeFiltro)) &&
        (!funcionarioFiltro || funcionario.includes(funcionarioFiltro)) &&
        (!situacaoFiltro || situacao.includes(situacaoFiltro)) &&
        (this.incluirSubstituidos || item.substituido === false) && (this.incluirDescartados || !item.dataDescarte)
      );
    });
  }

  abrirEdicao(item: BuscaEpiRow): void {
    if (!this.podeEditar) {
      this.exportMessage = `Perfil ${this.perfilAtual} não possui permissão para editar EPIs.`;
      return;
    }

    this.erroAcao='';
    this.itemEditando = item;
    this.editForm = {
      nome: item.nome,
      ca: item.ca,
      lote: item.lote ?? '',
      validade: this.dataParaInput(item.vencimento),
      substituido: item.substituido ?? false,
    };
    this.modalEdicaoAberto = true;
  }

  salvarEdicao(): void {
    if (!this.podeEditar || !this.itemEditando || this.enviandoAcao) {
      return;
    }

    if (
      !this.editForm.nome.trim() ||
      !/^\d+$/.test(this.editForm.ca.trim()) || Number(this.editForm.ca)<=0 || Number(this.editForm.ca)>2147483647 ||
      !this.editForm.lote.trim() ||
      !this.editForm.validade
    ) {
      this.exportMessage = 'Preencha todos os campos do EPI antes de salvar a edição.';
      return;
    }

    // Monta o objeto completo (todos os campos) exigido pelo PUT /epis/{id}.
    const payload: EpiUpdateRequest = {
      nome: this.editForm.nome.trim(),
      ca: Number(this.editForm.ca),
      lote: this.editForm.lote.trim(),
      // O backend Java utiliza "vencimento", não validade.
      vencimento: this.editForm.validade,
      // Mantém a situação de substituição.
      substituido: this.editForm.substituido,
      // Preserva os funcionários que já estavam vinculados.
      funcionarioIds: this.itemEditando.funcionarioIds ?? [],
    };

    this.enviandoAcao=true;
    this.epiService.atualizar(this.itemEditando.id, payload).pipe(finalize(()=>this.enviandoAcao=false)).subscribe({
      next: (epi) => {
        this.epis = this.epis.map((item) =>
          item.id === epi.id ? this.mapearEpiParaLinha(epi) : item,
        );
        this.recalcularStatuses();
        this.aplicarFiltros();
        this.exportMessage = `EPI ${epi.nome} atualizado com sucesso.`;
        this.fecharModais(true);
      },
      error: () => {
        this.erroAcao = 'Não foi possível atualizar o EPI.';
      },
    });
  }

  abrirDescarte(item: BuscaEpiRow): void {
    if (!this.podeEditar) {
      this.exportMessage = `Perfil ${this.perfilAtual} não possui permissão para descarte.`;
      return;
    }

    this.itemSelecionado = item;
    if(item.dataDescarte)return;
    this.motivoDescarte = '';this.dataDescarte=this.hoje();this.erroAcao='';
    this.modalDescarteAberto = true;
  }

  get podeDescartar(){return this.podeEditar&&!this.enviandoAcao&&!!this.itemSelecionado&&!this.itemSelecionado.dataDescarte&&this.motivoDescarte.trim().length>0&&this.dataValida(this.dataDescarte);}
  confirmarDescarte():void{
    if(!this.podeDescartar)return;const item=this.itemSelecionado!;this.enviandoAcao=true;this.erroAcao='';
    this.epiService.descartar(item.id,this.motivoDescarte.trim(),this.dataDescarte).pipe(finalize(()=>this.enviandoAcao=false),takeUntilDestroyed(this.destroyRef)).subscribe({next:()=>{
      this.exportMessage=`Descarte do EPI físico #${item.id} registrado. O cadastro foi preservado.`;this.fecharModais(true);this.carregarEpis();
    },error:e=>this.erroAcao=e?.error?.detail??e?.error?.message??'Não foi possível registrar o descarte.'});
  }
  abrirSubstituicao(item:BuscaEpiRow){
    if(!this.podeEditar||item.substituido||item.dataDescarte||!item.funcionarioIds?.length)return;
    this.itemSubstituindo=item;this.novoEpiId=null;this.motivoSubstituicao='';this.dataSubstituicao=this.hoje();this.erroAcao='';this.alternativas=[];this.modalSubstituicaoAberto=true;this.carregandoAlternativas=true;
    this.epiService.listarDisponiveis().pipe(finalize(()=>this.carregandoAlternativas=false),takeUntilDestroyed(this.destroyRef)).subscribe({next:items=>this.alternativas=items.filter(e=>e.id!==item.id&&!e.substituido&&!e.dataDescarte),error:()=>this.erroAcao='Não foi possível carregar os objetos disponíveis.'});
  }
  get podeSubstituir(){return this.podeEditar&&!this.enviandoAcao&&!this.carregandoAlternativas&&!!this.itemSubstituindo&&this.alternativas.some(e=>e.id===this.novoEpiId)&&this.motivoSubstituicao.trim().length>0&&this.dataValida(this.dataSubstituicao);}
  confirmarSubstituicao(){
    if(!this.podeSubstituir)return;const item=this.itemSubstituindo!;this.enviandoAcao=true;this.erroAcao='';
    this.epiService.substituir(item.id,this.novoEpiId!,this.motivoSubstituicao.trim(),this.dataSubstituicao).pipe(finalize(()=>this.enviandoAcao=false),takeUntilDestroyed(this.destroyRef)).subscribe({next:()=>{
      this.exportMessage=`EPI físico #${item.id} substituído pelo #${this.novoEpiId}, mantendo o funcionário responsável.`;this.fecharModais(true);this.carregarEpis();
    },error:e=>this.erroAcao=e?.error?.detail??e?.error?.message??'Não foi possível registrar a substituição.'});
  }
  private hoje(){const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;}
  private dataValida(data:string){return /^\d{4}-\d{2}-\d{2}$/.test(data)&&data<=this.hoje();}

  fecharModais(force=false): void {
    if(this.enviandoAcao&&!force)return;
    this.modalSubstituicaoAberto=false;this.itemSubstituindo=null;this.novoEpiId=null;this.erroAcao='';
    this.modalDescarteAberto = false;
    this.modalEdicaoAberto = false;
    this.itemSelecionado = null;
    this.itemEditando = null;
    this.editForm = this.criarEditFormVazio();
  }

  private recalcularStatuses(): void {
    this.epis = this.epis.map((item) => this.atualizarStatusDoItem(item));
  }

  private atualizarStatusDoItem(item: BuscaEpiRow): BuscaEpiRow {
    if(item.dataDescarte)return {...item,status:'Descartado',statusClass:'status-expired'};
    if(item.substituido)return {...item,status:'Substituído',statusClass:'status-warning'};
    const statusInfo = this.calcularStatus(
      this.toDate(item.vencimento),
      this.notificacaoService.obterDiasAviso(item.ca, false),
    );

    return {
      ...item,
      status: statusInfo.status,
      statusClass: statusInfo.statusClass,
    };
  }

  private statusClassPorTexto(status: string): StatusClass {
    if (status === 'Vencido' || status === 'Danificado') {
      return 'status-expired';
    }

    if (status === 'Atenção' || status === 'Próximo do vencimento') {
      return 'status-warning';
    }

    return 'status-good';
  }

  private extrairListaEpis(epis: unknown): EpiResponse[] {
    if (Array.isArray(epis)) {
      return epis as EpiResponse[];
    }

    const episComValue = epis as { value?: unknown } | null;

    if (Array.isArray(episComValue?.value)) {
      return episComValue.value as EpiResponse[];
    }

    return [];
  }

  private carregarFallbackLocal(): void {
    const episLocais = this.notificacaoService.todosEpis;
    this.epis = episLocais.map((epi) => this.mapearMonitoradoParaLinha(epi));
    this.recalcularStatuses();
    this.aplicarFiltros();
  }

  private mapearMonitoradoParaLinha(epi: EpiMonitorado): BuscaEpiRow {
    return this.atualizarStatusDoItem({
      id: epi.id,
      funcionario: epi.funcionario,
      nome: epi.nome,
      ca: String(epi.ca),
      vencimento: this.formatarData(this.toDate(epi.vencimento)),
      substituido: false,
      status: 'Distante do vencimento',
      statusClass: 'status-good',
    });
  }

  private mapearEpiParaLinha(epi: EpiResponse): BuscaEpiRow {
    // Recupera os nomes dos funcionários vinculados.
    const nomesFuncionarios = epi.funcionarios?.map((funcionario) => funcionario.nome).join(', ');

    // Monta a linha usada pela interface.
    return this.atualizarStatusDoItem({
      id: epi.id,
      // Mostra os funcionários vinculados.
      funcionario: nomesFuncionarios || 'Não vinculado',
      // Guarda os IDs para futuras atualizações.
      funcionarioIds: epi.funcionarios?.map((funcionario) => funcionario.id) ?? [],
      nome: epi.nome,
      ca: String(epi.ca),
      lote: epi.lote ?? '',
      vencimento: this.formatarData(this.toDate(epi.vencimento)),
      // Situação de substituição.
      // A API devolve vencimento no formato ISO.
      // A tabela transforma a data para exibição pt-BR.
      substituido: epi.substituido ?? false,
      dataDescarte:epi.dataDescarte,motivoDescarte:epi.motivoDescarte,responsavelDescarteId:epi.responsavelDescarteId,
      // Valor inicial; será recalculado logo abaixo.
      status: 'Próximo do vencimento',
      statusClass: 'status-warning',
    });
  }

  private toDate(value: Date | string | null): Date | null {
    if (value instanceof Date) {
      return Number.isNaN(value.getTime()) ? null : value;
    }

    if (typeof value === 'string' && value.trim()) {
      const isoMatch = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
      if (isoMatch) {
        const [, year, month, day] = isoMatch;
        const parsed = new Date(Number(year), Number(month) - 1, Number(day));
        return Number.isNaN(parsed.getTime()) ? null : parsed;
      }

      const brMatch = value.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
      if (brMatch) {
        const [, day, month, year] = brMatch;
        const parsed = new Date(Number(year), Number(month) - 1, Number(day));
        return Number.isNaN(parsed.getTime()) ? null : parsed;
      }

      const parsed = new Date(value);
      return Number.isNaN(parsed.getTime()) ? null : parsed;
    }

    return null;
  }

  private formatarData(value: Date | null): string {
    if (!value) {
      return '-';
    }

    return new Intl.DateTimeFormat('pt-BR').format(value);
  }

  private calcularStatus(
    vencimento: Date | null,
    diasAvisoEpi: number,
  ): { status: string; statusClass: StatusClass } {
    if (!vencimento) {
      return {
        status: 'Distante do vencimento',
        statusClass: 'status-good',
      };
    }

    const diasRestantes = this.notificacaoService.calcularDiasRestantes(vencimento);

    if (diasRestantes === null) {
      return {
        status: 'Distante do vencimento',
        statusClass: 'status-good',
      };
    }

    if (diasRestantes < 0) {
      return {
        status: 'Vencido',
        statusClass: 'status-expired',
      };
    }

    if (diasRestantes <= diasAvisoEpi) {
      return {
        status: 'Próximo do vencimento',
        statusClass: 'status-warning',
      };
    }

    return {
      status: 'Distante do vencimento',
      statusClass: 'status-good',
    };
  }

  private criarFormVazio(): BuscaEpiForm {
    return {
      nome: '',
      ca: '',
      lote: '',
      validade: '',
      quantidade: 1,
      funcionario: '',
      situacao: '',
    };
  }

  private criarEditFormVazio(): BuscaEpiEditForm {
    return {
      nome: '',
      ca: '',
      lote: '',
      validade: '',
      substituido: false,
    };
  }

  private dataParaInput(valor: string): string {
    const data = this.toDate(valor);

    if (!data) {
      return '';
    }

    const ano = data.getFullYear();
    const mes = String(data.getMonth() + 1).padStart(2, '0');
    const dia = String(data.getDate()).padStart(2, '0');

    return `${ano}-${mes}-${dia}`;
  }

  private limparCadastro(): void {
    this.caBusca.next('');this.caSelecionado='';
    this.form = {
      ...this.form,
      nome: '',
      ca: '',
      lote: '',
      validade: '',
      quantidade: 1,
    };
  }

  private normalizarTexto(value: string | undefined): string {
    return (value ?? '').trim().toLocaleLowerCase('pt-BR');
  }
}
