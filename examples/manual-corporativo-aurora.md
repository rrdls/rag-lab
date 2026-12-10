# Manual interno da Aurora Serviços Digitais

**Edição 2026.2 · Vigente desde 1º de julho de 2026**

Empresa, políticas, códigos e valores fictícios, criados para demonstração em aula. Valores em reais aplicam-se ao Brasil. Valores em euros aplicam-se a Portugal.

## 1. Trabalho remoto e acesso corporativo

O trabalho fora do escritório exige um computador gerenciado pela Aurora. Ferramentas públicas, como o calendário e o portal de benefícios, funcionam pela internet. Aplicações internas, como o sistema de chamados e o repositório de projetos, exigem uma conexão pela VPN corporativa.

### 1.1 Primeira conexão fora do escritório

Antes da primeira conexão, abra o Portal de TI e instale o cliente Aurora Connect pelo catálogo de aplicativos. No cliente, escolha o perfil **Acesso remoto corporativo**, entre com a conta de trabalho e confirme a autenticação no aplicativo da empresa. Ao final, o cliente deve mostrar a sessão como conectada.

A conexão também funciona em redes domésticas e em hotspots de celular. Um teste simples de acesso é abrir o **Intranet Aurora** após conectar. A página inicial da intranet exibe a identificação do usuário. A presença desse nome confirma que a sessão permite chegar aos serviços internos.

### 1.2 Certificado do dispositivo

O certificado identifica o equipamento gerenciado ao serviço de acesso remoto. A renovação é solicitada no **Portal de TI → Meu dispositivo → Renovar certificado**. O portal informa quando o novo certificado foi aplicado. Depois, encerre a sessão no Aurora Connect e faça uma nova conexão.

Renovar o certificado não altera a senha da conta corporativa. Quando o portal indicar que o equipamento está sem cadastro, abra um chamado em **Acesso remoto → Cadastro de dispositivo**. Informe o número patrimonial disponível no inventário da empresa.

### 1.3 Acesso temporário

O gestor pode solicitar até sete dias corridos de acesso excepcional para um dispositivo de substituição gerenciado pela Aurora. O pedido deve indicar a data final e o número do chamado de manutenção. O acesso expira no fim do período aprovado. A equipe de TI pode encerrar a autorização assim que o equipamento habitual voltar a funcionar.

### 1.4 Conexões instáveis

Se o cliente se desconectar repetidamente, verifique se a rede atual exige uma etapa de aceite em página pública. Em redes domésticas, compare o comportamento com outra rede disponível e informe à TI os horários das quedas. Uma conexão que cai depois de iniciada é diferente de uma sessão recusada antes de abrir.

## 2. Referência de erros de acesso

Ao abrir um chamado, copie o código exatamente como aparece no Aurora Connect e informe o horário aproximado. Números próximos podem indicar causas diferentes. Use o nome do perfil selecionado e a versão do aplicativo para ajudar a equipe de suporte a reproduzir o cenário.

### 2.1 VPN-403 · sessão recusada

**Sintoma:** o cliente mostra VPN-403 e a sessão não abre. O serviço recebeu a solicitação, mas recusou a autenticação do equipamento. Confirme se a mensagem complementar faz referência a certificado ou a dispositivo não reconhecido.

### 2.2 VPN-403 · certificado vencido

Quando o diagnóstico informa **certificado vencido**, renove o certificado em **Portal de TI → Meu dispositivo → Renovar certificado**. Aguarde a confirmação do portal, feche a sessão antiga e conecte de novo pelo Aurora Connect. Se o erro persistir após a renovação confirmada, abra um chamado com o horário da tentativa e o número patrimonial.

### 2.3 VPN-404 · serviço indisponível

**Sintoma:** o cliente mostra VPN-404 ao tentar encontrar o serviço de acesso remoto. Consulte a **Página de Status Aurora**, na linha **Acesso remoto**. Se houver um incidente ativo, acompanhe a previsão de atualização informada pela TI. Durante indisponibilidade confirmada, uma nova instalação do cliente não restabelece o serviço.

### 2.4 VPN-408 · tempo de conexão excedido

**Sintoma:** o cliente mostra VPN-408 quando a solicitação não recebe resposta dentro do tempo esperado. Abra uma página pública para confirmar a conectividade da rede. Se a internet pública funcionar, consulte o status do acesso remoto e tente novamente uma vez. Caso persista, registre a hora e o tipo de conexão, como Wi-Fi residencial ou rede móvel.

### 2.5 MFA-211 · aprovação expirada

A confirmação no aplicativo de autenticação tem validade de 90 segundos. Se aparecer MFA-211, inicie uma nova tentativa, volte ao aplicativo e aprove a solicitação dentro desse intervalo. Uma aprovação expirada não indica vencimento do certificado. Caso o aparelho tenha sido substituído, consulte a seção sobre recuperação do segundo fator.

## 3. Equipamentos para trabalho remoto

A política de equipamentos aplica-se a pessoas contratadas pela Aurora, conforme o país registrado no cadastro. Um pedido passa por três verificações: elegibilidade do item, saldo disponível na janela de reembolso e documentação de compra.

### 3.1 Itens elegíveis

São elegíveis **cadeira ergonômica**, monitor externo, apoio para os pés, teclado e mouse. A categoria do produto deve constar na nota fiscal, no recibo ou na descrição do fornecedor. Caso a descrição comercial seja ambígua, o solicitante pode anexar a página do produto para identificação.

Equipamentos de entretenimento, peças decorativas e assinaturas pessoais não entram nessa política. Adaptadores indispensáveis para o funcionamento de um monitor elegível podem ser incluídos no pedido do próprio monitor.

### 3.2 Guia de ergonomia

Uma cadeira para uso diário deve permitir ajustar a altura do assento e oferecer apoio lombar. Posicione os pés sobre o chão ou em um apoio estável. A tela deve ficar aproximadamente à altura dos olhos, a uma distância confortável. Quando houver dois monitores, mantenha a tela principal à frente do campo de visão.

Os ajustes dependem da altura da pessoa, da posição da mesa e das tarefas executadas. Para quem alterna atendimento e trabalho de concentração, vale testar a disposição da estação durante uma semana antes de comprar acessórios adicionais.

### 3.3 Limite vigente no Brasil · RH-BR-042 v3

<!-- rag: {"country":"BR","revision":"v3","valid_from":"2026-07-01"} -->

Desde 1º de julho de 2026, a **política RH-BR-042 v3** estabelece um limite total de **R$ 1.200 a cada 24 meses** para equipamentos elegíveis no Brasil. A janela começa na data do primeiro reembolso aprovado no período. O Portal de Pessoas mostra a data de início, o saldo restante e a data prevista para renovação.

A norma vigente é aplicada pela data de emissão da nota fiscal. O saldo indica quanto pode ser solicitado naquele período. Uma compra com valor superior ao saldo pode receber reembolso parcial, limitado ao valor disponível.

### 3.4 Limite vigente em Portugal · RH-PT-017 v2

<!-- rag: {"country":"PT","revision":"v2","valid_from":"2026-07-01"} -->

Desde 1º de julho de 2026, a **política RH-PT-017 v2** estabelece um limite total de **€ 300 a cada 24 meses** para equipamentos elegíveis em Portugal. A janela começa na data do primeiro reembolso aprovado no período. O recibo precisa identificar o fornecedor, a data e o equipamento adquirido.

As regras de elegibilidade de itens são as mesmas da política geral de equipamentos. Use a versão portuguesa quando Portugal for o país do cadastro.

### 3.5 Saldo compartilhado entre itens

O teto é compartilhado entre todos os equipamentos elegíveis dentro da mesma janela. Uma pessoa no Brasil que já recebeu **R$ 450** por um monitor tem **R$ 750** de saldo numa janela com teto de R$ 1.200. Se comprar uma cadeira por R$ 900 nessa janela, pode solicitar até R$ 750.

Para confirmar o valor disponível, abra **Portal de Pessoas → Benefícios → Equipamentos remotos → Extrato**. O extrato separa pagamentos concluídos e pedidos em análise. Ao planejar outra compra, considere também o valor reservado por pedidos que ainda não foram aprovados.

#### Resumo das regras de reembolso

| País | Teto | Janela | Regra em vigor desde |
| --- | --- | --- | --- |
| Brasil | R$ 1.200 | 24 meses | 1º de julho de 2026 |
| Portugal | € 300 | 24 meses | 1º de julho de 2026 |

### 3.6 Como solicitar reembolso

Envie a solicitação pelo **Portal de Pessoas → Benefícios → Equipamentos remotos**, em até **30 dias corridos** após a emissão da nota ou recibo. O pedido precisa incluir a descrição do item, o comprovante da compra e o identificador da conta de trabalho.

Pedidos incompletos são devolvidos para correção. Depois que o solicitante anexa o comprovante solicitado, o pedido volta para a fila de análise. O Portal de Pessoas informa o motivo de devolução e mostra quais documentos já foram recebidos.

### 3.7 Arquivo histórico · Brasil em 2024

<!-- rag: {"country":"BR","revision":"v1","valid_from":"2024-01-01","valid_to":"2024-12-31"} -->

A versão **RH-BR-042 v1** vigorou de 1º de janeiro a 31 de dezembro de 2024. Ela previa **R$ 800 a cada 24 meses** para equipamentos elegíveis. Consulte essa versão ao responder perguntas sobre compras feitas naquele ano. Compras da edição vigente devem ser analisadas pela regra que estava em vigor na data da nota.

### 3.8 Arquivo histórico · Brasil no primeiro semestre de 2026

<!-- rag: {"country":"BR","revision":"v2","valid_from":"2025-01-01","valid_to":"2026-06-30"} -->

A versão **RH-BR-042 v2** vigorou de 1º de janeiro de 2025 a 30 de junho de 2026. O limite era de **R$ 1.000 a cada 24 meses**. A mudança de julho de 2026 alterou o valor do teto, com as novas solicitações submetidas à regra correspondente à data do comprovante.

## 4. Atendimento e inventário

O atendimento interno registra solicitações de acesso, dúvidas de benefícios, defeitos de equipamentos e incidentes que afetam várias pessoas. Escolha a categoria pelo tipo do problema para que o chamado chegue à fila responsável.

### 4.1 Abertura de chamado · SD-101

O formulário **SD-101** é usado para problemas em uma conta ou um equipamento. Inclua data, horário, uma descrição curta e o que você já verificou. Para defeitos físicos, informe o número patrimonial. Para incidentes de aplicativo, inclua a mensagem ou o código exibido.

O número de acompanhamento aparece ao enviar o formulário. Use o mesmo chamado ao acrescentar informação sobre o problema. A equipe registra a solução e o histórico de encaminhamentos na página do chamado.

### 4.2 Triagem coletiva · SD-110

O formulário **SD-110** serve para registrar impacto em uma equipe inteira. Informe quais serviços foram afetados, quantas pessoas relataram a falha e quando ela começou. Quando houver um incidente já publicado, faça referência ao identificador que aparece na Página de Status Aurora.

A equipe de suporte pode consolidar relatos de um mesmo incidente em um registro principal. As pessoas inscritas recebem as atualizações de diagnóstico, próxima revisão e restabelecimento.

### 4.3 Equipamento substituto

Em caso de defeito confirmado, a equipe de inventário pode emprestar um computador durante o reparo. O termo de entrega informa o número patrimonial, os acessórios fornecidos e o prazo inicial. O equipamento substituto deve voltar ao inventário em até **cinco dias úteis** após a liberação do equipamento reparado.

Guarde o protocolo de devolução até que a pendência desapareça do Portal de Pessoas. Para solicitar prorrogação, use o mesmo chamado de manutenção e explique a necessidade.

### 4.4 Rastreamento do atendimento

A página de acompanhamento apresenta os estados **Aberto**, **Em análise**, **Aguardando solicitante**, **Resolvido** e **Encerrado**. Quando um chamado estiver aguardando o solicitante, procure a última pergunta registrada pela equipe. O atendimento retoma a análise assim que a informação solicitada for enviada.

## 5. Identidade e autenticação

O acesso aos sistemas depende de uma conta de trabalho e de fatores adicionais conforme o serviço. O Portal de Identidade reúne as opções de atualização e recuperação do cadastro.

### 5.1 Troca de aparelho autenticador · ID-204

Se você ainda tem o aparelho antigo, entre no **Portal de Identidade → Meus métodos → Adicionar dispositivo**. Cadastre o novo aparelho, conclua a confirmação e faça um teste de acesso. Depois de confirmar que o novo cadastro funciona, remova o aparelho anterior da lista.

### 5.2 Recuperação do segundo fator · ID-205

Se perdeu o acesso ao aparelho anterior, abra **Recuperação de conta → Sem acesso ao autenticador**. Escolha a opção disponível para confirmar a identidade e acompanhe o andamento pelo protocolo. Após a aprovação, o portal permite registrar um novo método de autenticação.

### 5.3 Senha e certificado

A senha confirma a identidade da conta. O certificado ajuda a confirmar a identidade do computador gerenciado. A redefinição da senha é feita no Portal de Identidade. O certificado é renovado no Portal de TI. Ao abrir o chamado, indique qual dos dois serviços apresentou o problema.

## 6. Viagens e despesas externas

Despesas de viagem são tratadas pela política VIA-006. Uma compra pode aparecer em mais de um portal, mas as categorias de equipamentos e de viagens usam saldos próprios.

### 6.1 Hospedagem em viagem de trabalho

No Brasil, o reembolso de hospedagem em viagem de trabalho é limitado a **R$ 300 por diária**. O comprovante deve mostrar as datas e o valor de cada diária. O pedido deve ter o identificador da viagem e passar pela aprovação do centro de custo.

### 6.2 Deslocamento local

Em viagens aprovadas, despesas de deslocamento entre aeroporto, hospedagem e local de trabalho podem ser reembolsadas com comprovante. Indique a origem, o destino e a data do trajeto no pedido. Deslocamentos de rotina da residência até o escritório estão em outra categoria de benefício.

### 6.3 Compra emergencial durante viagem

Quando um equipamento quebra durante uma viagem, registre primeiro um chamado de manutenção. O gestor pode aprovar uma compra emergencial pelo formulário **VIA-006**. Inclua o número do chamado e a justificativa. A aprovação define o limite da compra e a documentação de prestação de contas.


## 7. Notas de operação da equipe

A central de suporte reúne as solicitações relativas a computadores gerenciados. Em uma falha de conexão doméstica, o atendimento verifica a última tentativa de abertura do túnel da VPN, a versão do Aurora Connect e o horário anotado. Uma sessão recusada por certificado vencido exige renovar a credencial do dispositivo e repetir a conexão.

Quando o túnel corporativo abre, as aplicações internas ficam acessíveis na intranet. O indicador de sessão ativa aparece no cliente Aurora Connect. Se a intranet continuar indisponível, o chamado deve indicar o serviço acessado e o horário da tentativa.

No fechamento financeiro das viagens, a equipe confere datas de hospedagem, quantidade de diárias e valor por noite. O recibo do hotel registra as diárias e identifica o fornecedor. Despesas de deslocamento usam outra categoria e exigem comprovante próprio.

Na análise de recibos, o centro de custo da viagem recebe a despesa aprovada. A documentação da hospedagem fica vinculada ao identificador da viagem. A prestação de contas discrimina cada cobrança com o respectivo comprovante.
