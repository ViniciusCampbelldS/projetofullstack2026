import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { HistoricoLista } from './historico-lista';
import { HistoricoService } from '../../services/historico.service';

describe('Tabela de histórico', () => {
  it('exibe o ID do evento, NR e funcionário na presença, com data ao final', () => {
    const evento = {id: 44, autorId: 2, autorNome: 'Responsável', criadoEm: '2026-11-29T12:00:00Z', areaDoSite: 'TURMA', registroId: 90, acao: 'PRESENCA', numeroNr: 35, funcionarioNome: 'Ana', antes: {funcionarioId: 8, presente: false}, depois: {funcionarioId: 8, presente: true}, comentarios: []};
    TestBed.configureTestingModule({imports: [HistoricoLista], providers: [{provide: HistoricoService, useValue: {listar: () => of({itens: [evento], total: 1})}}]});
    const fixture = TestBed.createComponent(HistoricoLista);
    fixture.componentInstance.areas = ['TURMA', 'NR']; fixture.componentInstance.treinamentos = true; fixture.detectChanges();
    const cabecalhos = [...fixture.nativeElement.querySelectorAll('thead th')].map((e: any) => e.textContent.trim());
    expect(cabecalhos).toEqual(['ID', 'Usuário', 'N° da NR', 'Alteração', 'Descrição', 'Notas', 'Data']);
    const linha = fixture.nativeElement.querySelector('tbody tr');
    expect(linha.cells[0].textContent.trim()).toBe('44');
    expect(linha.cells[2].textContent.trim()).toBe('35');
    expect(linha.querySelector('.descricao').textContent).toContain('Ana');
    expect(linha.querySelector('.campo').textContent).toContain('Funcionário:');
    expect(linha.querySelector('.seta').textContent).toContain('→');
    expect([...linha.querySelectorAll('.valor')].map((v: any) => v.textContent.trim())).toEqual(['Ana', 'Não', 'Sim']);
  });
  it('não agrupa IDs diferentes de eventos de criação', () => {
    const base = {autorId: 2, autorNome: 'Responsável', criadoEm: '2026-11-29T12:00:00Z', areaDoSite: 'EPI', acao: 'CRIACAO', antes: null, depois: {ca: 123}, comentarios: []};
    TestBed.configureTestingModule({imports: [HistoricoLista], providers: [{provide: HistoricoService, useValue: {listar: () => of({itens: [{...base,id:1,registroId:10},{...base,id:2,registroId:11}], total:2})}}]});
    const fixture = TestBed.createComponent(HistoricoLista); fixture.componentInstance.areas = ['EPI']; fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('tbody tr').length).toBe(2);
    const cabecalhos = [...fixture.nativeElement.querySelectorAll('thead th')].map((e: any) => e.textContent.trim());
    expect(cabecalhos).toEqual(['ID', 'Usuário', 'Registro', 'Alteração', 'Descrição', 'Notas', 'Data']);
    expect(fixture.componentInstance.nomeArea('NOTIFICACAO_EPI')).toBe('Dias de aviso prévio do vencimento');
  });
});
