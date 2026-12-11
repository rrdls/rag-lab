# Laboratório RAG do Elevate

Laboratório prático de Retrieval-Augmented Generation (RAG) do Elevate. Importe documentos, compare três estratégias de busca e veja quais trechos fundamentam cada resposta.

| Modo | O que você compara |
| --- | --- |
| Lexical | BM25, útil para termos e códigos exatos, como `VPN-403` |
| Semântico | Similaridade de cosseno entre os embeddings da consulta e dos trechos |
| Híbrido | Combinação dos rankings lexical e semântico via Reciprocal Rank Fusion (RRF) |

## Pré-requisitos

- Git para clonar este repositório.
- Docker com Compose v2.
- Node.js 22 e npm para a interface.
- Chave do OpenRouter com acesso aos modelos selecionados para geração e embeddings.

## Rodar localmente

Clone o repositório e crie o arquivo de configuração.

```sh
git clone https://github.com/rrdls/rag-lab.git
cd rag-lab
cp .env.example .env
```

No PowerShell, use `Copy-Item .env.example .env`. No `.env`, preencha `OPENROUTER_API_KEY` com sua chave. Os campos abaixo podem manter os valores de exemplo ou receber outros modelos compatíveis.

| Variável | Valor padrão |
| --- | --- |
| `OPENROUTER_API_KEY` | Preencha com a sua chave |
| `RAG_CHAT_MODEL` | `openai/gpt-4.1-mini` |
| `RAG_EMBEDDING_MODEL` | `qwen/qwen3-embedding-4b` |

Na raiz, suba os serviços. O primeiro build baixa as imagens e instala as dependências do backend.

```sh
docker compose up -d --build
docker compose ps
```

Em outro terminal, a partir da raiz, inicie a interface.

```sh
cd web
npm ci
npm run dev
```

Abra [o laboratório](http://127.0.0.1:4325/). A [rota de saúde da API](http://127.0.0.1:8025/api/health) deve retornar `"qdrant": "ok"`.

| Componente | Endereço ou função |
| --- | --- |
| Interface React | `http://127.0.0.1:4325/` |
| API FastAPI | `http://127.0.0.1:8025/` |
| Servidor MCP | `http://127.0.0.1:8026/mcp` com Streamable HTTP |
| Qdrant | `http://127.0.0.1:6335/` para inspeção |
| Docling | Serviço interno do Compose para parsing de PDFs |

### Fluxo do laboratório

```mermaid
flowchart LR
    Web[Interface React] --> API[API FastAPI]
    API --> Docling[Docling para PDFs]
    API --> SQLite[SQLite para originais e conversas]
    API -->|Publicação| Qdrant[Qdrant para trechos e vetores]
    API -->|Consulta| MCP[Servidor MCP]
    MCP -->|Recuperação| Qdrant
    API -->|Embeddings e geração| OpenRouter
    MCP -->|Embedding da consulta| OpenRouter
```

## Demonstração em aula

1. Abra **Base de conhecimento → Ingestão** e escolha [vpn.md](examples/vpn.md). Gere a prévia com estratégia estrutural e publique.
2. Em **Registros**, abra um trecho para visualizar o texto, a origem e os vetores armazenados. O índice híbrido é a combinação dos resultados dos dois índices na consulta.
3. Crie uma conversa e pergunte **Como corrigir o erro VPN-403 ao conectar de casa?**.
4. Abra **Ver rankings**. Troque o modo no chat e repita a pergunta para ver qual ranking passa a alimentar a resposta. Os modos e os rankings anteriores ficam no histórico.
5. Clique em uma fonte para ler o trecho citado. No painel, o selo de contexto identifica os trechos enviados ao modelo.

Para uma demonstração mais longa, use o [Manual interno da Aurora](examples/manual-corporativo-aurora.md). Ele inclui códigos de acesso, regras por país e versões históricas.

### Prática do módulo 3 com um único manual

1. Abra **Ingestão** e use o [PDF do manual Aurora](examples/manual-corporativo-aurora.pdf). Gere a prévia e confira a tabela de reembolso em **Comparar extrações**. Alterne o reconhecimento de tabelas para observar a diferença. O PDF de demonstração tem camada de texto.
2. Abra o [mesmo manual em Markdown](examples/manual-corporativo-aurora.md). Preencha o ID na fonte se quiser reutilizar uma identidade mesmo ao trocar o nome do arquivo. Gere a prévia e abra **Metadados**. País, revisão e datas declarados nas seções sobrepõem os campos herdados do documento. A anotação `<!-- rag: {"country":"BR","revision":"v3","valid_from":"2026-07-01"} -->` fica logo depois do título e não entra no texto indexado.
3. Publique o Markdown e, no chat, pergunte **Qual era o limite de equipamentos no Brasil em 2024?**. Compare a evidência antes e depois de definir **País → Brasil** e **Vigente em → 15/06/2024**. **Ver rankings** mostra os filtros usados. A filtragem por data inclui registros com vigência declarada e aplica-se aos três rankings.
4. Em **Documentos**, use **Reindexar** e gere uma prévia com a mesma configuração. A publicação informa quando o arquivo já está ativo e mantém a versão. Em seguida, altere apenas a estratégia ou envie o mesmo arquivo com uma alteração intencional, preservando o ID na fonte ou o nome. Compare **Antes** e **Depois** em **Versões da base**. **Retirar da base** publica uma nova versão sem o documento e preserva o histórico.
5. Gere uma prévia do Markdown com a estratégia **Semântico**. Em **Chunks → Fronteiras semânticas**, procure **Notas de operação da equipe** e compare o cosseno entre os parágrafos e a decisão de corte. A prévia semântica usa embeddings reais do OpenRouter.

O upload processa PDF, Markdown e TXT. PDFs digitalizados precisam da opção OCR no Docling. A estratégia Estrutural corta pelos títulos das seções e subseções. Fixo e Recursivo usam tamanho e overlap em caracteres. Uma publicação diferente ativa uma nova versão da base. Publicar outra prévia com o mesmo ID na fonte ou, quando ele estiver ausente, o mesmo nome substitui o documento. As prévias e conversas ficam no SQLite em `.runtime/`, e os pontos ficam no volume do Qdrant.

**Limpar base** remove as coleções do laboratório do Qdrant, inclusive as de versões anteriores. A ação preserva o histórico de publicação, os originais e as conversas no SQLite.

### Comparar extrações do Docling

Na raiz deste repositório, inicie o laboratório com `docker compose up -d --build`. O Docling é o parser padrão para PDF e sobe junto com os demais serviços. A primeira execução baixa a imagem CPU. A variável `RAG_DOCLING_URL` permite apontar a API para outra instalação local do Docling Serve.

1. Use o [PDF textual da Aurora](examples/manual-corporativo-aurora.pdf) e gere a prévia com **Reconhecer tabelas** ligado. Para dividir pelos títulos identificados pelo Docling, selecione **Estrutural**. A prévia e as fontes do chat mostram as páginas dos trechos.
2. Em **Comparar extrações**, escolha a página 3 e alterne **Reconhecimento de tabelas**. Compare o Markdown e as tabelas da referência e da alternativa. Você também pode comparar os modos Rápido e Preciso. O tempo exibido corresponde à conversão do PDF inteiro.
3. Para demonstrar OCR, use a [página 3 digitalizada](examples/manual-corporativo-aurora-p3-digitalizado.pdf). Gere uma prévia com **OCR** desligado e compare com **Alternar OCR**. Para publicar a extração alternativa, aplique a configuração desejada no formulário e gere uma nova prévia.

O SQLite preserva a conversa inteira. Para cada chamada ao modelo, o chat envia as perguntas e respostas que cabem no orçamento de 16 mil tokens de histórico, priorizando os turnos mais recentes. A consulta ao MCP pode ser reescrita a partir desse histórico.

## MCP

A API chama `retrieve_evidence` uma vez por pergunta. A ferramenta recebe `query`, `mode` (`lexical`, `semantic` ou `hybrid`) e `top_k` (1 a 50, padrão 12). Ela aplica o limite aos três rankings e devolve seus estados e o contexto selecionado. O contexto continua limitado a cinco trechos e ao orçamento de tokens. A API chama o modelo em seguida e valida os IDs das fontes citadas.

### Inspecionar com o MCP Inspector

Com o Compose rodando e o [exemplo de VPN](examples/vpn.md) publicado na base, abra outro terminal e execute:

```sh
npx --yes @modelcontextprotocol/inspector --server-url http://127.0.0.1:8026/mcp --transport http
```

O `npx` baixa o Inspector na primeira execução. Se estiver usando a linha Node.js 22, use a versão 22.23.4 ou posterior para o Inspector. [MCP Inspector](https://github.com/modelcontextprotocol/inspector)

1. Abra no navegador o link exibido no terminal.
2. Confira se o transporte é **Streamable HTTP** e se a URL é `http://127.0.0.1:8026/mcp`. Use **Connect** caso ainda não esteja conectado.
3. Em **Tools → List Tools**, selecione `retrieve_evidence`.
4. Use `Como corrigir o erro VPN-403?` no campo `query`, escolha `hybrid` em `mode` e informe `5` em `top_k`. Deixe `filters` em branco.
5. Execute a ferramenta e confira `rankings` (resultados dos três modos), `states` (disponibilidade de cada busca) e `context` (trechos selecionados para a geração).

O Inspector chama a etapa de recuperação. A chave do OpenRouter configurada no `.env` continua sendo usada pelo serviço do laboratório para gerar o embedding da consulta.

### Inspecionar pelo terminal

Use `docker compose logs -f mcp` para acompanhar os logs. O SDK Python acessa o endpoint com transporte Streamable HTTP. Em outro contêiner da rede do Compose, use `http://mcp:8026/mcp`.

```sh
docker compose exec -T api python - <<'PY'
import asyncio
from rag_lab.api import call_mcp

result = asyncio.run(call_mcp("Como corrigir o erro VPN-403?", "hybrid"))
print(result.model_dump_json(indent=2))
PY
```

A publicação envia os textos dos trechos ao OpenRouter para criar embeddings. Cada pergunta é enviada para embedding de consulta, e o modelo de chat recebe os trechos selecionados. Use documentos que possam ser processados pelo provedor.


## Diagnóstico e encerramento

- **Qdrant indisponível:** execute `docker compose ps` e `docker compose logs qdrant` na raiz.
- **Falha na publicação, no chat ou na prévia semântica:** confira a chave, o saldo e o acesso aos modelos no OpenRouter. Use `docker compose logs api mcp` para investigar.
- **Primeiro PDF demora para processar:** aguarde o Docling inicializar e carregar os modelos. Use `docker compose logs docling` para acompanhar.
- **Porta em uso:** verifique se outra instância ocupa as portas da tabela antes de iniciar o laboratório.

Para encerrar, use `Ctrl+C` no terminal da interface e `docker compose down` na raiz. As conversas e prévias ficam em `.runtime/` e os índices no volume do Qdrant.
