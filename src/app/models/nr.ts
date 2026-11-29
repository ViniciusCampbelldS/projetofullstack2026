export interface Nr {
	id: number;
	numero: number;
	nome: string;
  validadeMeses?: number | null;
}

export interface NrRequest {
 numero: number;
	nome: string;
  validadeMeses?: number | null;
}