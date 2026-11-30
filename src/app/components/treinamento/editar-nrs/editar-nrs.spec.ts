import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { EditarNrs } from './editar-nrs';
import { NrService } from '../../../services/nr.service';
import { FuncionarioService } from '../../../services/funcionario.service';
import { AuthService } from '../../../services/auth/auth';

describe('edição de NR na lista', () => {
  it('preserva o formulário de criação e salva a edição pelo ID', () => {
    let recebido:any;
    TestBed.configureTestingModule({providers:[{provide:FuncionarioService,useValue:{}},{provide:NrService,useValue:{atualizar:(id:number,dados:any)=>{recebido={id,dados};return of({});},listar:()=>of([])}},{provide:AuthService,useValue:{podeEditarTreinamento:()=>true}}]});
    const c=TestBed.runInInjectionContext(()=>new EditarNrs());
    c.numero=20;c.nome='Nova';c.editar({id:4,numero:18,nome:'Antiga',validadeMeses:12});
    expect(c.numero).toBe(20);expect(c.nome).toBe('Nova');
    c.edicao!.numero=19;c.edicao!.validade=null;c.salvarEdicao();
    expect(recebido).toEqual({id:4,dados:{numero:19,nome:'Antiga',validadeMeses:null,diasAviso:30}});
    expect(c.nome).toBe('Nova');
  });
});
