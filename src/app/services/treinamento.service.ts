import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../environments/environment';

export interface NrTreinamento { id:number; numero:number; nome:string; validadeMeses:number|null; diasAviso?:number; }
export interface TurmaTreinamento { id:number; nrId:number; data:string; horario:string; }
export interface ParticipacaoTreinamento extends TurmaTreinamento { nrNome:string; nrNumero:number; validadeMeses:number; funcionarioId:number; funcionario:string; presente:boolean; vencimento?:string|null; documentoNome?:string|null; }
export interface TreinamentoPortal { id:number; nr:string; nome?:string; data:string; vencimento:string; diasAviso:number; presente:boolean; }

export interface SituacaoTreinamento { funcionarioId:number; funcionario:string; nrId:number; numero:number; nome:string; data:string|null; vencimento:string|null; situacao:'em_dia'|'proximo'|'vencido'; dias:number|null; }
@Injectable({providedIn:'root'})
export class TreinamentoService {
  private readonly http=inject(HttpClient);
  private readonly api=`${environment.apiUrl}/treinamentos`;
  listar(){return this.http.get<NrTreinamento[]>(`${environment.apiUrl}/nrs`);}
  atualizarValidade(nr:NrTreinamento,validadeMeses:number){return this.http.put<NrTreinamento>(`${environment.apiUrl}/nrs/${nr.id}`,{numero:nr.numero,nome:nr.nome,validadeMeses});}
  turmas(){return this.http.get<ParticipacaoTreinamento[]>(`${this.api}/turmas`);}
  situacoes(todos=false){return this.http.get<SituacaoTreinamento[]>(`${environment.apiUrl}/portal/situacoes-treinamentos`,{params:{todos}});}
  meusTreinamentos(){return this.http.get<TreinamentoPortal[]>(`${environment.apiUrl}/portal/treinamentos`);}
  criarTurma(turma:{nrId:number;data:string;horario:string;funcionarioIds:number[]}){return this.http.post<TurmaTreinamento>(`${this.api}/turmas`,turma);}
  enviarDocumento(turmaId: number, arquivo: File) {
    const dados = new FormData();
    dados.append('arquivo', arquivo);
    return this.http.put<{ documentoNome: string }>(this.urlDocumento(turmaId), dados);
  }

  baixarDocumento(turmaId: number) {
    return this.http.get(this.urlDocumento(turmaId), { responseType: 'blob' });
  }

  excluirDocumento(turmaId: number) {
    return this.http.delete<void>(this.urlDocumento(turmaId));
  }

  private urlDocumento(turmaId: number): string {
    return `${this.api}/turmas/${turmaId}/documento`;
  }

  salvarParticipantes(turmaId:number,participantes:{funcionarioId:number;presente:boolean}[],original:{funcionarioId:number;presente:boolean}[],turma?:{nrId:number;data:string;horario:string},originalTurma?:{nrId:number;data:string;horario:string}){return this.http.put<void>(`${this.api}/turmas/${turmaId}/participantes`,{participantes,original,turma,originalTurma});}
  atualizarPresenca(turmaId:number,funcionarioId:number,presente:boolean){return this.http.patch<void>(`${this.api}/turmas/${turmaId}/participantes/${funcionarioId}`,{presente});}
}
