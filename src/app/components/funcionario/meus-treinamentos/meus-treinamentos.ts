import {HttpClient} from '@angular/common/http';
import {environment} from '../../../../environments/environment';
import { CommonModule } from '@angular/common';
import { Component } from '@angular/core';

interface EmployeeTraining {
  id: number | null;
  nrId: number;
  exigida: boolean;
  nr: string;
  trainingDate: string;
  dueDate: string;
  diasAviso:number;
  validadeMeses?: number | null;
  nome?: string;
  presente:boolean;
}

@Component({
  selector: 'app-meus-treinamentos',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './meus-treinamentos.html',
  styleUrl: './meus-treinamentos.scss',
})
export class MeusTreinamentos {
  employeeTrainings:EmployeeTraining[]=[];
  erro='';
  carregando=true;
  constructor(http:HttpClient){http.get<Array<{id:number|null;nrId:number;exigida:boolean;nr:string;nome?:string;validadeMeses?:number|null;data:string|null;vencimento:string|null;diasAviso:number;presente:boolean}>>(`${environment.apiUrl}/portal/meus-treinamentos`).subscribe({next:items=>{const br=(value:string|null)=>value?value.split('-').reverse().join('/'):'';this.employeeTrainings=items.map(t=>({id:t.id,nrId:t.nrId,exigida:t.exigida,nr:t.nr,nome:t.nome,validadeMeses:t.validadeMeses,trainingDate:br(t.data),dueDate:br(t.vencimento),diasAviso:t.diasAviso,presente:t.presente}));this.carregando=false;},error:()=>{this.erro='Não foi possível carregar seus treinamentos.';this.carregando=false;}});}

  get grupos() {
    const grupos = new Map<number, { nrId: number; nr: string; nome?: string; exigida: boolean; turmas: EmployeeTraining[] }>();
    for (const item of this.employeeTrainings) {
      let grupo = grupos.get(item.nrId);
      if (!grupo) {
        grupo = { nrId: item.nrId, nr: item.nr, nome: item.nome, exigida: item.exigida, turmas: [] };
        grupos.set(item.nrId, grupo);
      }
      if (item.id !== null) grupo.turmas.push(item);
    }
    return [...grupos.values()].filter(grupo => grupo.exigida || grupo.turmas.length > 0);
  }

  situacaoTreinamento(treinamento: EmployeeTraining): string {
    if(!treinamento.presente)return 'Não realizado';
    const vencimento = this.dataBrParaDate(treinamento.dueDate);
    if(Number.isNaN(vencimento.getTime()))return 'Em dia';
    const hoje = this.inicioDoDia(new Date());
    const limite = new Date(hoje);
    limite.setDate(limite.getDate() + (treinamento.diasAviso??30));

    if (vencimento < hoje) {
      return 'Vencido';
    }

    if (vencimento <= limite) {
      return 'Próximo do vencimento';
    }

    return 'Ativo';
  }

  classeTreinamento(treinamento: EmployeeTraining): string {
    const situacao = this.situacaoTreinamento(treinamento);

    if (situacao === 'Vencido') {
      return 'danger';
    }

    if (situacao === 'Próximo do vencimento') {
      return 'warning';
    }

    return situacao === 'Não realizado' || situacao === 'Sem vencimento informado' ? 'neutral' : 'good';
  }

  private dataBrParaDate(data: string): Date {
    const [dia, mes, ano] = data.split('/').map(Number);
    return new Date(ano, mes - 1, dia);
  }

  private inicioDoDia(data: Date): Date {
    return new Date(data.getFullYear(), data.getMonth(), data.getDate());
  }
}
