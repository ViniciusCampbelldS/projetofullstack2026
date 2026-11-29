import { Component, OnInit, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { environment } from '../../../../environments/environment';

interface Ca { id: number; ca: number; nome: string; diasAviso: number; }
@Component({
  selector: 'app-configurar-avisos', standalone: true, imports: [FormsModule],
  template: `
  <section class="container py-4">
    <h1>Configurar aviso prévio</h1>
    <p>Consulte os CAs e ajuste o nome do EPI e a antecedência do aviso.</p>
    <label for="busca-ca" class="form-label">Buscar por CA ou nome do EPI</label>
    <input id="busca-ca" class="form-control mb-3" type="search" [(ngModel)]="busca" />
    @if (erro) { <p class="alert alert-danger" role="alert">{{erro}}</p> }
    @if (carregando) { <p role="status">Carregando...</p> }
    <div class="table-responsive"><table class="table"><thead><tr><th>CA</th><th>Nome do EPI</th><th>Dias de aviso</th><th>Ações</th></tr></thead><tbody>
      @for (item of filtrados; track item.id) {
        <tr><td>{{item.ca}}</td><td>
          @if (editando === item.id) { <input class="form-control" aria-label="Nome do EPI" [(ngModel)]="nome" maxlength="600" /> } @else { {{item.nome || 'Não informado'}} }
        </td><td>
          @if (editando === item.id) { <input class="form-control" aria-label="Dias de aviso" type="number" min="1" step="1" [(ngModel)]="dias" /> } @else { {{item.diasAviso}} }
        </td><td>
          @if (editando === item.id) { <button class="btn btn-primary btn-sm me-2" type="button" [disabled]="salvando" (click)="salvar(item)">Salvar</button><button class="btn btn-secondary btn-sm" type="button" [disabled]="salvando" (click)="editando = null">Cancelar</button> }
          @else { <button class="btn btn-outline-primary btn-sm" type="button" (click)="editar(item)">Editar</button> }
        </td></tr>
      } @empty { @if (!carregando) { <tr><td colspan="4">Nenhum CA encontrado.</td></tr> } }
    </tbody></table></div>
  </section>`
})
export class ConfigurarAvisos implements OnInit {
  private http = inject(HttpClient);
  private url = `${environment.apiUrl}/dias-notificacao-epis`;
  itens: Ca[] = []; busca = ''; erro = ''; carregando = false; salvando = false;
  editando: number | null = null; nome = ''; dias = 30;
  get filtrados() { const q = this.busca.trim().toLocaleLowerCase('pt-BR'); return this.itens.filter(x => `${x.ca} ${x.nome ?? ''}`.toLocaleLowerCase('pt-BR').includes(q)); }
  ngOnInit() { this.carregar(); }
  carregar() { this.carregando = true; this.http.get<Ca[]>(this.url).subscribe({next: itens => {this.itens = itens; this.carregando = false;}, error: () => {this.erro = 'Não foi possível carregar os CAs.'; this.carregando = false;}}); }
  editar(item: Ca) { this.editando = item.id; this.nome = item.nome ?? ''; this.dias = item.diasAviso; this.erro = ''; }
  salvar(item: Ca) { if (!this.nome.trim() || !Number.isInteger(this.dias) || this.dias < 1) {this.erro = 'Informe um nome e uma quantidade válida de dias.'; return;} this.salvando = true; this.http.put<Ca>(`${this.url}/${item.id}`, {ca:item.ca,nome:this.nome.trim(),diasAviso:this.dias}).subscribe({next: salvo => {this.itens = this.itens.map(x => x.id === salvo.id ? salvo : x); this.editando = null; this.salvando = false;}, error: () => {this.erro = 'Não foi possível salvar o CA.'; this.salvando = false;}}); }
}
