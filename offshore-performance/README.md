# Offshore Performance • AMAB

Aplicativo independente, dentro do repositório `treino-a-bordo`, sem alterar os arquivos do site original.

## Acesso
Se GitHub Pages estiver configurado para publicar a branch `main` na raiz (`/root`):
https://kilderoliveira-cloud.github.io/treino-a-bordo/offshore-performance/

## Incluído
- Mesmo fundo, cores, tipografia system-ui, cartões, layout e controles do Treino a Bordo.
- Treinos A/B/C/D e mobilidade originais; 42 movimentos preservados.
- Links **Ver execução** para busca de vídeo ou endereço verificado cadastrado manualmente.
- Escalas offshore 14x14 e 14x21; data de referência, diurno/noturno/misto, mudança manual e projeção de ciclos.
- Fichas versionadas; separar ficha embarcada/folga; clonar, editar e ativar versões.
- Importar CSV, TXT, JSON; PDF/Excel dependem de leitor online e conferência manual.
- Temporizador da sessão e descansos; carga, repetições, progresso e observações.
- Histórico congelado com snapshots das fichas, métricas, cargas anteriores e comparativo entre contextos.
- Check-in de sono, disposição e fadiga; relatórios e impressão/salvar PDF.
- PWA com cache para funcionar offline (vídeos e importadores externos requerem internet).
- Exportação e restauração de backup JSON; importação opcional do histórico local `bordo-v1`.

## Uso sem reprogramar
1. Abra **Fichas → Importar ficha** e selecione arquivo CSV/JSON/TXT (ou PDF/XLSX com conexão).
2. Confira os nomes, séries, repetições, intervalos e vídeos; PDFs podem ser interpretados parcialmente.
3. Edite ou adicione exercícios em **Fichas → Editar**.
4. Ative a ficha para o contexto **Embarque** ou **Folga**.
5. A interface e os cronômetros permanecem os mesmos; o histórico preserva suas fichas anteriores.

## Exemplo de CSV
Use cabeçalhos: `treino;tipo;exercicio;series;repeticoes;descanso;observacoes;video`. O campo `tipo` aceita `mobilidade` ou `exercicio`.
O arquivo exemplo está em `exemplo-ficha.csv`.

## Segurança e limites
Os registros ficam apenas em `localStorage` **neste navegador/perfil**, sem sincronização automática entre aparelhos. Exporte backups antes de limpar dados, trocar de aparelho ou reinstalar. GitHub é público e contém apenas o aplicativo e a ficha de exemplo, não seus registros pessoais.

Offshore Connect permite importar localmente resumos de treinos do Apple Saúde (XML) ou JSON compatível com Atalhos/HealthKit. Não há conexão direta ou automática com o Apple Watch. Consulte [o guia de configuração](OFFSHORE-CONNECT.md). O backup inclui dados Apple vinculados. Não há serviço remoto de IA, reconhecimento confiável de PDFs digitalizados ou sincronização em nuvem. O painel usa indicadores locais descritivos e não prescreve cargas. Em caso de sintomas e limitações físicas, siga a orientação do treinador e de profissionais de saúde.

## Manutenção técnica
- `index.html`: estrutura do aplicativo
- `style.css`: identidade visual original
- `treinos-base.js`: treino original A/B/C/D
- `app.js`: lógica e armazenamento local
- `connect.js`: validação de importações Apple (XML/JSON)
- `ios/OffshoreConnectApp.swift`: fonte auxiliar iOS, requer Xcode e testes no dispositivo
- `sw.js`: cache de arquivos offline (aumentar o nome da versão quando atualizar os arquivos)
- `manifest.webmanifest`: instalação do app.

O site original permanece em `/treino-a-bordo/`.
