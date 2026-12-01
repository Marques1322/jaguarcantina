# Gestão de Vendas — esquema para aprovação

## Antes de começar
Este projeto contém somente a tela inicial vazia; não há telas de exemplo ou navegação para preservar. A referência visual foi solicitada. Nenhuma tabela será criada antes da sua aprovação.

O sistema será conectado pela integração nativa do Lovable, com Lovable Cloud. A primeira entrega será **login por e-mail e senha**, seguida de **militares**, **produtos**, **vendas** e **fiado**, uma funcionalidade por vez. Configurações, dashboard e relatórios vêm depois.

## Esquema proposto

| Tabela | Campos principais | Finalidade |
|---|---|---|
| Usuários de acesso (`auth.users`, já fornecida pelo serviço) | id, e-mail, senha protegida | Login dos operadores. Não confundir com os militares clientes. |
| Militares (`militares`) | id, posto/graduação, nome de guerra, nome completo opcional, telefone com DDD, pelotão/seção opcional, ativo, criação, atualização | Cadastro de clientes; inativação em vez de exclusão. |
| Produtos (`produtos`) | id, nome, categoria, preço de venda, estoque opcional, ativo, criação, atualização | Categorias: salgado, baguete, refrigerante e outros. Estoque vazio significa sem controle. |
| Vendas (`vendas`) | id, militar opcional, forma de pagamento, total, status, data/hora, operador, data/motivo/operador do cancelamento | Pagamento em dinheiro, Pix ou fiado. Cliente avulso somente à vista. |
| Itens da venda (`itens_venda`) | id, venda, produto, nome do produto na venda, quantidade, preço unitário na venda, subtotal | Preserva nomes e preços históricos mesmo quando o produto é editado. |
| Pagamentos do fiado (`pagamentos`) | id, militar, valor, forma, data/hora, operador, status, data/motivo/operador do cancelamento | Recebimentos em dinheiro ou Pix; aceita pagamento parcial. Sem exclusão física. |
| Configurações (`configuracoes`) | id único da cantina, chave Pix, modelo de cobrança, atualização, operador da atualização | Configuração compartilhada pelos operadores da mesma cantina. |

**Perfil do operador:** depende da resposta à pergunta enviada. Se necessário, acrescentar `profiles` com id vinculado ao usuário e os atributos confirmados. Sem essa necessidade, usar somente os usuários de acesso já fornecidos pelo serviço.

## Relações

```text
Usuário operador ── registra ── Vendas / Pagamentos
Militar ── possui ── Vendas ── contém ── Itens ── referenciam ── Produtos
Militar ── recebe ── Pagamentos
Cantina ── possui ── Configurações
```

Militar é opcional em vendas à vista e obrigatório no fiado. Registros com histórico não serão apagados.

## Regras financeiras e segurança
- Valores em reais com duas casas decimais; datas em dd/mm/aaaa na tela.
- Saldo = total das vendas fiado **não canceladas** menos pagamentos **não cancelados**. O saldo será calculado, não um campo editável.
- Vendas à vista não alteram saldo devedor. Pagamentos parciais reduzem o saldo.
- Quantidades serão inteiras e positivas; preços e pagamentos positivos; estoque controlado não poderá ficar negativo.
- Proposta: não aceitar recebimento maior que o saldo atual, evitando crédito negativo não previsto no pedido.
- Salvar venda, itens e baixa de estoque em uma única operação; cancelamento repõe o estoque uma única vez.
- Proposta: impedir cancelamento de venda fiado que deixaria o cliente com saldo negativo; corrigir primeiro o recebimento correspondente, com cancelamento registrado.
- Sem exclusão física de vendas, itens ou pagamentos. Alterações financeiras passam por operações validadas; totais e preços da venda são conferidos no servidor.
- Todos os operadores autenticados compartilharão os dados desta cantina; não haverá acesso anônimo nem cargos adicionais nesta etapa.
- RLS em todas as tabelas; permissões explícitas, sem acesso anônimo. A proteção de cada operação financeira também será verificada no servidor.

## Entregas e validação
1. **Login:** entrar, sair, confirmação de e-mail e recuperação de senha; impedir acesso às telas internas sem sessão. Não abrir cadastro público de operadores sem solicitação; contas poderão ser criadas pelo gerenciamento de usuários.
2. **Militares:** cadastrar, buscar por nome de guerra, filtrar por posto, editar e inativar.
3. **Produtos:** cadastrar, editar, inativar e configurar estoque opcional.
4. **Vendas:** selecionar militar ou avulso, montar itens, calcular total, salvar e cancelar com histórico.
5. **Fiado:** lista decrescente de saldos, extrato, pagamentos parciais e cobrança WhatsApp individual ou em sequência.
6. **Configurações:** chave Pix e texto editável com os campos do modelo fornecido.
7. **Dashboard:** indicadores de hoje e do mês, maiores devedores e produtos mais vendidos.
8. **Relatórios:** período e forma de pagamento, consolidação do fiado, CSV e impressão.

Cada entrega será verificada antes da próxima, incluindo uso pelo celular. Começar com cadastros vazios, sem inventar militares ou movimentações financeiras.

## Detalhes técnicos
- Identificadores UUID; valores `numeric(12,2)`; datas/hora `timestamptz`.
- Chaves estrangeiras financeiras com exclusão restrita; itens preservam preço e nome históricos.
- Índices para nome de guerra, posto, militar, data da venda e status; restrições para formas, categorias e valores.
- Operações financeiras transacionais no banco e acesso interno autenticado. Não confiar em totais enviados pelo navegador.
- Definir o fuso da cantina nas configurações para delimitar “hoje”, mês e períodos sem depender do fuso do aparelho; confirmar seu valor antes dos indicadores.
- Login e integração usarão a estrutura nativa do projeto, sem mudar o sistema de navegação.

**Esta aprovação autoriza o esquema proposto; a criação das tabelas seguirá a ordem de cada entrega.**
