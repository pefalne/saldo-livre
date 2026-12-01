# Saldo Livre

Quanto ainda dá para gastar este mês. Você lança o que entrou e o que saiu, e a página mostra o saldo livre até o fim do mês e quanto dá por dia.

[![CI](https://img.shields.io/github/actions/workflow/status/pefalne/saldo-livre/ci.yml?branch=main&label=CI)](https://github.com/pefalne/saldo-livre/actions/workflows/ci.yml) [![CodeQL](https://img.shields.io/github/actions/workflow/status/pefalne/saldo-livre/codeql.yml?branch=main&label=CodeQL)](https://github.com/pefalne/saldo-livre/actions/workflows/codeql.yml) [![Versão](https://img.shields.io/github/v/release/pefalne/saldo-livre?label=vers%C3%A3o&color=FFD60A)](https://github.com/pefalne/saldo-livre/releases) ![Dependências](https://img.shields.io/badge/depend%C3%AAncias-0-brightgreen) [![Licença MIT](https://img.shields.io/badge/licen%C3%A7a-MIT-blue)](LICENSE)

<p align="center"><img src="docs/computador.png" alt="Saldo Livre no computador" width="68%"> <img src="docs/celular.png" alt="Saldo Livre no celular" width="26%"></p>

**Usar agora:** https://pefalne.github.io/saldo-livre/

- Contas que se repetem (salário, aluguel, internet) são lançadas uma vez e valem para todos os meses seguintes.
- **Contas do mês:** cadastre as contas que vencem todo mês (luz, água, cartão). Enquanto não estão pagas, o valor já sai do que dá para gastar; ao marcar "paga", vira gasto no extrato.
- **Metas:** "Notebook, R$ 4.000 até junho" mostra quanto já guardou e quanto guardar por mês.
- Os gastos aparecem por categoria e numa régua do mês: contas fixas, gastos e o que sobra.
- Os dados ficam **só no seu navegador** (localStorage). Nada vai para servidor. Dá para baixar uma cópia (.json), restaurar a cópia e baixar uma planilha (.csv que abre no Excel).
- Funciona no celular, tem modo escuro automático e dá para usar só com o teclado.

## Como funciona por dentro

- HTML, CSS e JavaScript puros, sem framework e sem build.
- As regras ficam em `calc.js` (sem nada de navegador), com testes no Node. Os valores são guardados em centavos (inteiros), então não há erro de arredondamento.

```
npm test
```

Para rodar no computador, sirva a pasta com qualquer servidor estático (os módulos JavaScript não abrem direto do arquivo):

```
python3 -m http.server 8000
```

## Contribuir

Sugestões e correções são bem-vindas: abra uma issue ou um pull request com um teste em `test/`.

## Licença

MIT
