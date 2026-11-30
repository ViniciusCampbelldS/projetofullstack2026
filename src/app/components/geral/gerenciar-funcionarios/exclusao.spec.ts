import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { of } from 'rxjs';
import { GerenciarFuncionarios } from './gerenciar-funcionarios';
import { FuncionarioService } from '../../../services/funcionario.service';
import { NrService } from '../../../services/nr.service';
import { EpiService } from '../../../services/epi.service';
import { TreinamentoService } from '../../../services/treinamento.service';
import { AuthService } from '../../../services/auth/auth';

describe('Confirmação de exclusão', () => {
  it('aguarda três segundos e reinicia a contagem ao abrir novamente', () => {
    vi.useFakeTimers();
    try {
      let exclusoes=0;
      TestBed.configureTestingModule({providers:[
        {provide:FuncionarioService,useValue:{excluir:()=>{exclusoes++;return of(null);}}},
        {provide:NrService,useValue:{}},{provide:EpiService,useValue:{}},{provide:TreinamentoService,useValue:{}},
        {provide:AuthService,useValue:{podeCadastrarFuncionario:()=>true}},
      ]});
      const c=TestBed.runInInjectionContext(()=>new GerenciarFuncionarios());
      const f={id:1,nome:'Pessoa',cpf:'',cargo:'',setor:'',permissoes:'field',status:'At',nRs:[]};
      c.abrirModalStatus(f);c.abrirConfirmacaoExclusao();c.excluirFuncionario(f);
      expect(exclusoes).toBe(0);vi.advanceTimersByTime(2000);expect(c.segundosExclusao).toBe(1);
      c.fecharConfirmacaoExclusao();c.abrirConfirmacaoExclusao();expect(c.segundosExclusao).toBe(3);
      vi.advanceTimersByTime(3000);c.excluirFuncionario(f);expect(exclusoes).toBe(1);c.ngOnDestroy();
    } finally { vi.useRealTimers(); }
  });
});
