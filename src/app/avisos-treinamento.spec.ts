import { of, Subject } from 'rxjs';
import { App } from './app';
import { NavigationEnd } from '@angular/router';

describe('avisos de treinamento', () => {
  it('inclui somente presenças vencidas de funcionários elegíveis e ignora NR sem validade', () => {
    const events = new Subject<any>();
    const router = {events, url:'/'} as any;
    const notif = {carregarRegrasAviso:()=>of([]), carregarEpis:()=>of([]), carregandoEpis:()=>false, erroEpis:()=>false} as any;
    const auth = {podeVerAdministracao:()=>true,isAuthenticated:()=>true,usuario:{permissoes:'ADM'}} as any;
    const treinos = {turmas:()=>of([
      {id:1,funcionarioId:1,presente:true,validadeMeses:12,vencimento:'2000-01-01',nrNome:'Vencido',nrNumero:18},
      {id:2,funcionarioId:2,presente:true,validadeMeses:12,vencimento:'2000-01-01'},
      {id:3,funcionarioId:1,presente:true,validadeMeses:null,vencimento:'2000-01-01'},
      {id:4,funcionarioId:1,presente:false,validadeMeses:12,vencimento:'2000-01-01'},
    ])} as any;
    const funcionarios = {listar:()=>of([{id:1,status:'At'},{id:2,status:'In'}])} as any;
    const app=new App(router,notif,auth,treinos,funcionarios);
    events.next(new NavigationEnd(1,'/','/'));
    expect(app.avisosTreinamento.length).toBe(1);
    expect(app.avisosTreinamento[0].nome).toBe('Vencido');
  });
});
