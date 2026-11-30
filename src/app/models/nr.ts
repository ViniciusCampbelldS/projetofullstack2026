export interface Nr {
	id: number;
	numero: number;
	nome: string;
  validadeMeses?: number | null;
  diasAviso?: number;
}

export interface NrRequest {
 numero: number;
	nome: string;
  validadeMeses?: number | null;
  diasAviso?: number;
}