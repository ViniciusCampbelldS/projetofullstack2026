import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { forkJoin } from 'rxjs';
import { EmployeeSelectorModal, FuncionarioTreinamento } from '../employee-selector-modal/employee-selector-modal';
import { FuncionarioService } from '../../../services/funcionario.service';
import { AuthService } from '../../../services/auth/auth';
import { ParticipacaoTreinamento, TreinamentoService } from '../../../services/treinamento.service';

interface Turma {
  id: number;
  nrNome: string;
  data: string;
  horario: string;
  participantes: ParticipacaoTreinamento[];
  documentoNome?: string | null;
}

@Component({
  selector: 'app-abre-treinamento',
  standalone: true,
  imports: [CommonModule, FormsModule, EmployeeSelectorModal],
  templateUrl: './presenca-treinamento.html',
  styleUrl: './presenca-treinamento.scss'
})
export class PresencaTreinamento implements OnInit {
  turmas: Turma[] = [];
  busca = ''; funcionarios: FuncionarioTreinamento[] = []; seletorAberto = false;
  rascunho: {funcionarioId:number;funcionario:string;presente:boolean}[] = [];
  original: {funcionarioId:number;presente:boolean}[] = [];
  selecionados = new Set<number>();
  get turmasFiltradas(): Turma[] { const q=this.busca.trim().toLocaleLowerCase('pt-BR').normalize('NFD').replace(/[\u0300-\u036f]/g,''); return this.turmas.filter(t=>`${t.id} ${t.nrNome} ${t.data}`.toLocaleLowerCase('pt-BR').normalize('NFD').replace(/[\u0300-\u036f]/g,'').includes(q)); }
  irParaEdicao(): void { document.getElementById('editar-turma')?.scrollIntoView({behavior:'smooth',block:'start'}); }
  voltarAoInicio(): void { document.getElementById('inicio-presenca')?.scrollIntoView({behavior:'smooth',block:'start'}); }
  turmaSelecionadaId: number | null = null;
  carregando = false;
  mensagem = '';

  documentoOcupado = false;
  documentoMensagem = '';
  documentoErro = '';
  confirmarExclusaoDocumento = false;
  presencasPendentes = new Map<string, boolean>();
  confirmandoPresencas = false;
  salvandoPresencas = false;

  constructor(private readonly service: TreinamentoService, private readonly auth: AuthService, private readonly funcionariosService: FuncionarioService) {}

  ngOnInit(): void {
    this.carregando = true;
    forkJoin({linhas:this.service.turmas(),funcionarios:this.funcionariosService.listar()}).subscribe({
      next: ({linhas,funcionarios}) => {
        this.funcionarios=funcionarios.map(f=>({id:f.id,nome:f.nome,cpf:f.cpf,cargo:f.cargo ?? '',area:f.setor ?? '',status:f.status==='In'?'Inativo':f.status==='Af'?'Afastado':'Ativo'}));
        const mapa = new Map<number, Turma>();
        for (const l of linhas) {
          const turma = mapa.get(l.id) ?? { id: l.id, nrNome: l.nrNome, data: l.data, horario: l.horario, documentoNome: l.documentoNome, participantes: [] };
          if (l.funcionarioId) turma.participantes.push(l);
          mapa.set(l.id, turma);
        }
        this.turmas = [...mapa.values()].sort((a, b) => b.data.localeCompare(a.data));
        if (!this.turmas.some(t=>t.id===this.turmaSelecionadaId)) this.turmaSelecionadaId = null;
        this.carregando = false;
      },
      error: () => { this.mensagem = 'Não foi possível carregar as turmas.'; this.carregando = false; },
    });
  }

  get podeEditar(): boolean { return this.auth.podeEditarTreinamento(); }

  get turma(): Turma | null { return this.turmas.find((t) => t.id === this.turmaSelecionadaId) ?? null; }

  selecionarTurma(id: number | null): void {
    if (id === this.turmaSelecionadaId) return;
    if (this.temAlteracoesPresenca && !window.confirm("Descartar alterações não salvas?")) return;
    this.turmaSelecionadaId = id;
    this.rascunho=(this.turma?.participantes ?? []).map(p=>({funcionarioId:p.funcionarioId,funcionario:p.funcionario,presente:p.presente}));
    this.original=this.rascunho.map(p=>({funcionarioId:p.funcionarioId,presente:p.presente}));
    this.selecionados=new Set(this.rascunho.map(p=>p.funcionarioId));
    this.presencasPendentes.clear();
    this.confirmandoPresencas = false;
    this.limparEstadoDocumento();
  }

  private chavePresenca(participante: ParticipacaoTreinamento): string {
    return `${participante.id}:${participante.funcionarioId}`;
  }

  presencaExibida(participante: ParticipacaoTreinamento): boolean {
    return this.presencasPendentes.get(this.chavePresenca(participante)) ?? participante.presente;
  }

  get temAlteracoesPresenca(): boolean { const chave=(a:{funcionarioId:number;presente:boolean}[])=>JSON.stringify([...a].map(p=>({funcionarioId:p.funcionarioId,presente:p.presente})).sort((x,y)=>x.funcionarioId-y.funcionarioId)); return chave(this.rascunho)!==chave(this.original); }
  definirSelecionados(ids:number[]): void { const antigo=new Map(this.rascunho.map(p=>[p.funcionarioId,p])); this.rascunho=ids.map(id=>antigo.get(id) ?? {funcionarioId:id,funcionario:this.funcionarios.find(f=>f.id===id)?.nome ?? '',presente:false}); this.selecionados=new Set(ids); this.seletorAberto=false; }
  remover(id:number):void { this.rascunho=this.rascunho.filter(p=>p.funcionarioId!==id); this.selecionados=new Set(this.rascunho.map(p=>p.funcionarioId)); }
  alterar(p:{presente:boolean},presente:boolean):void { p.presente=presente; }


  limparEstadoDocumento(): void {
    this.documentoMensagem = '';
    this.documentoErro = '';
    this.confirmarExclusaoDocumento = false;
  }

  enviarDocumento(turmaId: number, campo: HTMLInputElement): void {
    const arquivo = campo.files?.[0];
    campo.value = '';
    if (!arquivo || !this.podeEditar || this.documentoOcupado) return;
    this.limparEstadoDocumento();
    if (!['application/pdf', 'image/png', 'image/jpeg'].includes(arquivo.type) || !arquivo.size) {
      this.documentoErro = 'Selecione um arquivo PDF, PNG ou JPEG.';
      return;
    }
    if (arquivo.size > 5 * 1024 * 1024) {
      this.documentoErro = 'O documento deve ter até 5 MB.';
      return;
    }
    this.documentoOcupado = true;
    this.service.enviarDocumento(turmaId, arquivo).subscribe({
      next: (documento) => {
        this.atualizarNomeDocumento(turmaId, documento.documentoNome);
        this.concluirDocumento('Documento salvo.');
      },
      error: (erro) => this.falhaDocumento(erro.status, 'enviar'),
    });
  }

  baixarDocumento(turmaId: number): void {
    if (this.documentoOcupado) return;
    this.limparEstadoDocumento();
    this.documentoOcupado = true;
    this.service.baixarDocumento(turmaId).subscribe({
      next: (arquivo) => {
        const extensao = arquivo.type === 'image/png' ? 'png' : arquivo.type === 'image/jpeg' ? 'jpg' : 'pdf';
        const url = URL.createObjectURL(arquivo);
        const link = document.createElement('a');
        link.href = url;
        link.download = this.turma?.documentoNome || 'documento-turma-' + turmaId + '.' + extensao;
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        this.concluirDocumento('Download iniciado.');
      },
      error: (erro) => this.falhaDocumento(erro.status, 'baixar'),
    });
  }

  excluirDocumento(turmaId: number): void {
    if (!this.podeEditar || !this.confirmarExclusaoDocumento || this.documentoOcupado) return;
    this.limparEstadoDocumento();
    this.documentoOcupado = true;
    this.service.excluirDocumento(turmaId).subscribe({
      next: () => {
        this.atualizarNomeDocumento(turmaId, null);
        this.concluirDocumento('Documento excluído.');
      },
      error: (erro) => this.falhaDocumento(erro.status, 'excluir'),
    });
  }

  private atualizarNomeDocumento(turmaId: number, nome: string | null): void {
    const turma = this.turmas.find((item) => item.id === turmaId);
    if (turma) turma.documentoNome = nome;
  }

  private concluirDocumento(mensagem: string): void {
    this.documentoOcupado = false;
    this.documentoMensagem = mensagem;
  }

  private falhaDocumento(status: number, acao: string): void {
    this.documentoOcupado = false;
    if (status === 404) this.documentoErro = 'Documento ou turma não encontrado.';
    else if (status === 403) this.documentoErro = 'Você não tem permissão para esta operação.';
    else if (status === 413) this.documentoErro = 'O documento deve ter até 5 MB.';
    else this.documentoErro = 'Não foi possível ' + acao + ' o documento.';
  }

  marcar(p: ParticipacaoTreinamento, presente: boolean): void {
    if (!this.podeEditar || this.salvandoPresencas) return;
    const chave = this.chavePresenca(p);
    if (presente === p.presente) this.presencasPendentes.delete(chave);
    else this.presencasPendentes.set(chave, presente);
    this.confirmandoPresencas = false;
  }

  pedirConfirmacaoPresencas(): void {
    if (this.temAlteracoesPresenca && !this.salvandoPresencas) this.confirmandoPresencas = true;
  }

  cancelarSalvarPresencas(): void { this.confirmandoPresencas = false; }

  salvarPresencas(): void {
    const turma=this.turma; if(!turma || !this.temAlteracoesPresenca || this.salvandoPresencas || !this.podeEditar)return;
    const participantes=this.rascunho.map(p=>({funcionarioId:p.funcionarioId,presente:p.presente}));
    this.salvandoPresencas=true; this.mensagem='';
    this.service.salvarParticipantes(turma.id,participantes,this.original).subscribe({next:()=>{
      turma.participantes=this.rascunho.map(p=>({...p,id:turma.id,nrNome:turma.nrNome,data:turma.data,horario:turma.horario} as ParticipacaoTreinamento));
      this.original=participantes.map(p=>({...p}));this.confirmandoPresencas=false;this.salvandoPresencas=false;this.mensagem='Participantes e presenças salvos.';
    },error:e=>{this.salvandoPresencas=false;this.confirmandoPresencas=false;this.mensagem=e.status===409?'A turma foi alterada por outra pessoa. Recarregue a página antes de salvar.':'Não foi possível salvar os participantes.';}});
  }

}
