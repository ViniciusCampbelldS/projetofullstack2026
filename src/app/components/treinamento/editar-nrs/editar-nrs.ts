import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { forkJoin } from 'rxjs';
import { FuncionarioService } from '../../../services/funcionario.service';
import { EmployeeSelectorModal, FuncionarioTreinamento } from '../employee-selector-modal/employee-selector-modal';
import { Nr, NrRequest } from '../../../models/nr';
import { NrService } from '../../../services/nr.service';
import { AuthService } from '../../../services/auth/auth';

@Component({selector:'app-editar-nrs', standalone:true, imports:[FormsModule, EmployeeSelectorModal], templateUrl:'./editar-nrs.html', styleUrl:'./editar-nrs.scss'})
export class EditarNrs implements OnInit {
  private readonly service = inject(NrService);
  private readonly auth = inject(AuthService);
  private readonly funcionariosService = inject(FuncionarioService);
  nrs: Nr[] = []; busca = ''; id: number | null = null; numero: number | null = null; nome = ''; validade: number | null = null; diasAviso = 30;
  edicao: { id: number; numero: number | null; nome: string; validade: number | null; diasAviso: number } | null = null; carregando = false; salvando = false; erro = ''; mensagem = '';
  get podeEditar() { return this.auth.podeEditarTreinamento(); }
  get filtradas() { const q = this.busca.toLocaleLowerCase('pt-BR').normalize('NFD').replace(/[\u0300-\u036f]/g, ''); return this.nrs.filter(n => `${n.numero} ${n.nome}`.toLocaleLowerCase('pt-BR').normalize('NFD').replace(/[\u0300-\u036f]/g, '').includes(q)); }
  ngOnInit() { this.carregar(); }
  carregar() { this.carregando = true; this.erro = ''; this.service.listar().subscribe({next: n => {this.nrs = n.sort((a,b)=>a.numero-b.numero); this.carregando=false;}, error: () => {this.erro='N\u00e3o foi poss\u00edvel carregar as NRs.'; this.carregando=false;}}); }
  editar(n: Nr) { this.edicao = {id:n.id,numero:n.numero,nome:n.nome,validade:n.validadeMeses ?? null,diasAviso:n.diasAviso ?? 30}; this.erro=''; this.mensagem=''; }
  cancelar() { this.edicao=null; }
  private valido(numero: number | null, nome: string, validade: number | null): boolean {
    return numero !== null && Number.isInteger(numero) && numero >= 0 && !!nome.trim() && (validade === null || (Number.isFinite(validade) && validade > 0));
  }
  salvar() {
    if (!this.podeEditar || this.salvando) return;
    if (!Number.isInteger(this.diasAviso) || this.diasAviso < 0 || !this.valido(this.numero, this.nome, this.validade)) { this.erro='Informe número, nome e validade válidos.'; return; }
    this.enviar(this.service.cadastrar({numero:this.numero!,nome:this.nome.trim(),validadeMeses:this.validade,diasAviso:this.diasAviso}), false);
  }
  salvarEdicao() {
    const e=this.edicao;
    if (!e || !this.podeEditar || this.salvando) return;
    if (!Number.isInteger(e.diasAviso) || e.diasAviso < 0 || !this.valido(e.numero, e.nome, e.validade)) { this.erro='Informe número, nome e validade válidos.'; return; }
    this.enviar(this.service.atualizar(e.id,{numero:e.numero!,nome:e.nome.trim(),validadeMeses:e.validade,diasAviso:e.diasAviso}), true);
  }
  private enviar(req: import('rxjs').Observable<Nr>, edicao: boolean) {
    this.salvando=true; this.erro=''; this.mensagem='';
    req.subscribe({next:()=>{this.salvando=false;if(edicao)this.cancelar();else {this.numero=null;this.nome='';this.validade=null;this.diasAviso=30;}this.mensagem='NR salva com sucesso.';this.carregar();},error:e=>{this.salvando=false;this.erro=e?.error?.message ?? 'Não foi possível salvar a NR.';}});
  }
  nrVinculos: Nr | null = null; todosFuncionarios: FuncionarioTreinamento[] = []; idsVinculos = new Set<number>(); originalVinculos: number[] = []; seletorAberto = false; carregandoVinculos = false;
  abrirFuncionarios(n: Nr) {
    this.nrVinculos=n; this.carregandoVinculos=true; this.erro='';
    forkJoin({ids:this.service.vinculados(n.id), pessoas:this.funcionariosService.listar()}).subscribe({next:({ids,pessoas})=>{
      this.originalVinculos=ids; this.idsVinculos=new Set(ids);
      this.todosFuncionarios=pessoas.map((p:any)=>({id:p.id,nome:p.nome,cpf:p.cpf ?? '',cargo:p.cargo ?? '',area:p.setor ?? '',status:p.status==='At'?'Ativo':p.status==='Af'?'Afastado':'Inativo'}));
      this.carregandoVinculos=false;
    },error:()=>{this.carregandoVinculos=false;this.nrVinculos=null;this.erro='Não foi possível carregar os funcionários.';}});
  }
  get vinculados() { return this.todosFuncionarios.filter(f=>this.idsVinculos.has(f.id)); }
  definirVinculos(ids:number[]) { this.idsVinculos=new Set(ids);this.seletorAberto=false; }
  removerVinculo(id:number) { this.idsVinculos=new Set([...this.idsVinculos].filter(x=>x!==id)); }
  salvarVinculos() { if(!this.nrVinculos || this.salvando)return; this.salvando=true; this.erro=''; this.service.salvarVinculos(this.nrVinculos.id,[...this.idsVinculos],this.originalVinculos).subscribe({next:()=>{this.salvando=false;this.nrVinculos=null;this.mensagem='Funcionários atualizados.';},error:e=>{this.salvando=false;this.erro=e?.error?.message ?? 'Não foi possível salvar os vínculos.';}}); }
  excluir(n: Nr) { if (!this.podeEditar || this.salvando || !window.confirm(`Excluir ${n.nome}?`)) return; this.salvando=true;this.service.excluir(n.id).subscribe({next:()=>{this.salvando=false;this.mensagem='NR exclu\u00edda.';this.carregar();},error:e=>{this.salvando=false;this.erro=e?.error?.message ?? 'N\u00e3o foi poss\u00edvel excluir a NR; ela pode estar vinculada.';}}); }
}
