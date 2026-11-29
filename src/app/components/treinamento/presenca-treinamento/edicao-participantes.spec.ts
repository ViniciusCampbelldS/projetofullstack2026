import { of, throwError } from 'rxjs';
import { PresencaTreinamento } from './presenca-treinamento';

describe('Edição de participantes da turma', () => {
  it('aguarda salvar e envia juntos participantes e presenças com estado original', () => {
    let enviado:any = null;
    const service={turmas:()=>of([{id:1,nrNome:'NR',data:'2026-01-01',horario:'08:00',funcionarioId:2,funcionario:'Ana',presente:false}]),salvarParticipantes:(id:number,participantes:any,original:any)=>{enviado={id,participantes,original};return of(null);}};
    const pessoas={listar:()=>of([{id:2,nome:'Ana',cpf:'',cargo:'',setor:'',status:'At'},{id:3,nome:'Bia',cpf:'',cargo:'',setor:'',status:'At'}])};
    const c=new PresencaTreinamento(service as any,{podeEditarTreinamento:()=>true} as any,pessoas as any);
    c.ngOnInit();expect(c.turma).toBeNull();c.selecionarTurma(1);c.alterar(c.rascunho[0],true);c.definirSelecionados([2,3]);
    expect(enviado).toBeNull();expect(c.temAlteracoesPresenca).toBe(true);c.salvarPresencas();
    expect(enviado).toEqual({id:1,participantes:[{funcionarioId:2,presente:true},{funcionarioId:3,presente:false}],original:[{funcionarioId:2,presente:false}]});
    expect(c.temAlteracoesPresenca).toBe(false);
  });
  it('preserva as alterações quando houver conflito', () => {
    const service={salvarParticipantes:()=>throwError(()=>({status:409}))};
    const c=new PresencaTreinamento(service as any,{podeEditarTreinamento:()=>true} as any,{} as any);
    c.turmas=[{id:1,nrNome:'NR',data:'2026-01-01',horario:'08:00',participantes:[]}];c.selecionarTurma(1);
    c.rascunho=[{funcionarioId:2,funcionario:'Ana',presente:true}];c.salvarPresencas();
    expect(c.mensagem).toContain('outra pessoa');expect(c.rascunho.length).toBe(1);expect(c.temAlteracoesPresenca).toBe(true);
  });
});
