import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Nr, NrRequest } from '../../../models/nr';
import { NrService } from '../../../services/nr.service';
import { AuthService } from '../../../services/auth/auth';

@Component({selector:'app-editar-nrs', standalone:true, imports:[FormsModule], templateUrl:'./editar-nrs.html', styleUrl:'./editar-nrs.scss'})
export class EditarNrs implements OnInit {
  private readonly service = inject(NrService);
  private readonly auth = inject(AuthService);
  nrs: Nr[] = []; busca = ''; id: number | null = null; numero: number | null = null; nome = ''; validade: number | null = null;
  edicao: { id: number; numero: number | null; nome: string; validade: number | null } | null = null; carregando = false; salvando = false; erro = ''; mensagem = '';
  get podeEditar() { return this.auth.podeEditarTreinamento(); }
  get filtradas() { const q = this.busca.toLocaleLowerCase('pt-BR').normalize('NFD').replace(/[\u0300-\u036f]/g, ''); return this.nrs.filter(n => `${n.numero} ${n.nome}`.toLocaleLowerCase('pt-BR').normalize('NFD').replace(/[\u0300-\u036f]/g, '').includes(q)); }
  ngOnInit() { this.carregar(); }
  carregar() { this.carregando = true; this.erro = ''; this.service.listar().subscribe({next: n => {this.nrs = n.sort((a,b)=>a.numero-b.numero); this.carregando=false;}, error: () => {this.erro='N\u00e3o foi poss\u00edvel carregar as NRs.'; this.carregando=false;}}); }
  editar(n: Nr) { this.edicao = {id:n.id,numero:n.numero,nome:n.nome,validade:n.validadeMeses ?? null}; this.erro=''; this.mensagem=''; }
  cancelar() { this.edicao=null; }
  private valido(numero: number | null, nome: string, validade: number | null): boolean {
    return numero !== null && Number.isInteger(numero) && numero >= 0 && !!nome.trim() && (validade === null || (Number.isFinite(validade) && validade > 0));
  }
  salvar() {
    if (!this.podeEditar || this.salvando) return;
    if (!this.valido(this.numero, this.nome, this.validade)) { this.erro='Informe número, nome e validade válidos.'; return; }
    this.enviar(this.service.cadastrar({numero:this.numero!,nome:this.nome.trim(),validadeMeses:this.validade}), false);
  }
  salvarEdicao() {
    const e=this.edicao;
    if (!e || !this.podeEditar || this.salvando) return;
    if (!this.valido(e.numero, e.nome, e.validade)) { this.erro='Informe número, nome e validade válidos.'; return; }
    this.enviar(this.service.atualizar(e.id,{numero:e.numero!,nome:e.nome.trim(),validadeMeses:e.validade}), true);
  }
  private enviar(req: import('rxjs').Observable<Nr>, edicao: boolean) {
    this.salvando=true; this.erro=''; this.mensagem='';
    req.subscribe({next:()=>{this.salvando=false;if(edicao)this.cancelar();else {this.numero=null;this.nome='';this.validade=null;}this.mensagem='NR salva com sucesso.';this.carregar();},error:e=>{this.salvando=false;this.erro=e?.error?.message ?? 'Não foi possível salvar a NR.';}});
  }
  excluir(n: Nr) { if (!this.podeEditar || this.salvando || !window.confirm(`Excluir ${n.nome}?`)) return; this.salvando=true;this.service.excluir(n.id).subscribe({next:()=>{this.salvando=false;this.mensagem='NR exclu\u00edda.';this.carregar();},error:e=>{this.salvando=false;this.erro=e?.error?.message ?? 'N\u00e3o foi poss\u00edvel excluir a NR; ela pode estar vinculada.';}}); }
}
