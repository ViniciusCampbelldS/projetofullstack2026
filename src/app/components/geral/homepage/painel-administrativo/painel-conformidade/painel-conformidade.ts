import { HttpClient } from '@angular/common/http';
import { Component, OnInit, inject } from '@angular/core';
import { environment } from '../../../../../../environments/environment';

interface Resumo { total: number; emDia: number; proximos: number; vencidos: number; }
interface Conformidade { epis: Resumo; treinamentos: Resumo; }
@Component({ selector: 'app-painel-conformidade', standalone: true, templateUrl: './painel-conformidade.html', styleUrl: './painel-conformidade.scss' })
export class PainelConformidade implements OnInit {
  private http = inject(HttpClient);
  dados: Conformidade | null = null;
  carregando = true;
  erro = false;
  ngOnInit() { this.http.get<Conformidade>(`${environment.apiUrl}/portal/conformidade`).subscribe({next: dados => {this.dados = dados; this.carregando = false;}, error: () => {this.erro = true; this.carregando = false;}}); }
  percentual(resumo: Resumo): number | null { return resumo.total ? Math.round((resumo.total - resumo.vencidos) * 100 / resumo.total) : null; }
}
