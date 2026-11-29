import {TestBed} from '@angular/core/testing';
import {provideHttpClient} from '@angular/common/http';
import {provideHttpClientTesting, HttpTestingController} from '@angular/common/http/testing';
import {PainelConformidade} from './painel-conformidade';
import {environment} from '../../../../../../environments/environment';

describe('Visão geral de conformidade', () => {
  it('mostra carregamento e depois os totais consolidados', () => {
    TestBed.configureTestingModule({imports:[PainelConformidade], providers:[provideHttpClient(), provideHttpClientTesting()]});
    const fixture=TestBed.createComponent(PainelConformidade); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Carregando dados de conformidade');
    TestBed.inject(HttpTestingController).expectOne(`${environment.apiUrl}/portal/conformidade`).flush({epis:{total:4,emDia:1,proximos:1,vencidos:2},treinamentos:{total:2,emDia:2,proximos:0,vencidos:0}});
    fixture.detectChanges(); const texto=fixture.nativeElement.textContent;
    expect(texto).toContain('50%'); expect(texto).toContain('100%'); expect(texto).toContain('2 dentro da validade');
  });
  it('não informa tudo em dia se a consulta falhar', () => {
    TestBed.configureTestingModule({imports:[PainelConformidade], providers:[provideHttpClient(), provideHttpClientTesting()]});
    const fixture=TestBed.createComponent(PainelConformidade); fixture.detectChanges();
    TestBed.inject(HttpTestingController).expectOne(`${environment.apiUrl}/portal/conformidade`).flush('erro',{status:500,statusText:'Erro'});
    fixture.detectChanges(); expect(fixture.nativeElement.textContent).toContain('Não foi possível carregar');
  });
});
