# Offshore Connect — fase 2

## Uso imediato: Apple Saúde (sem instalar app auxiliar)
1. Finalize e salve a sessão no Offshore Performance. Finalize também o treino no Apple Watch e aguarde a sincronização com o iPhone.
2. No app Saúde do iPhone, toque no perfil e procure **Exportar todos os dados de saúde**. Salve o ZIP em Arquivos > No Meu iPhone, não num serviço público. O ZIP contém dados sensíveis além dos treinos.
3. Descompacte localmente em Arquivos. Selecione apenas `export.xml` (normalmente em `apple_health_export`); não envie o ZIP a nenhum site.
4. No Offshore Performance, abra Histórico > Offshore Connect > Importar dados do treino. Escolha o XML (limite 30 MB) e toque Ler arquivo.
5. Selecione o treino Apple e a sessão Offshore correspondente, confira horários, toque Vincular e confirme. O XML é lido localmente e apenas o resumo escolhido é persistido. XMLs maiores exigem a alternativa JSON abaixo; não tente enviar seu arquivo a terceiros para reduzi-lo.
6. Você pode remover apenas os dados Apple, mantendo a sessão. Apague os arquivos intermediários particulares quando não precisar deles.

O XML lê somente elementos Workout e estatísticas associadas: tipo, início, fim, duração, calorias ativas (kcal), frequência média e máxima (bpm) quando presentes. Não lê registros avulsos de frequência cardíaca nem calcula calorias ou intensidade ausentes. Até 500 treinos válidos mais recentes; o restante é informado como ignorado. Unidades desconhecidas ficam ausentes (duração desconhecida invalida o treino).

## Atalhos iOS: viável parcialmente
A Apple oferece o gatilho Treino do Apple Watch > Finaliza; requer relógio emparelhado. No iPhone, Atalhos > Automação > nova automação > Treino do Apple Watch > Finaliza > escolha tipos. Escolha execução imediata se disponível. 
As ações de Saúde e campos de treino disponíveis variam com iOS, permissões e dados sincronizados. O gatilho não garante acesso ao objeto Workout nem às suas estatísticas. Se a ação Buscar amostras de saúde/obter detalhes disponibilizar dados **do mesmo treino**, monte um Dicionário conforme o contrato abaixo, converta em JSON e salve em Arquivos > No Meu iPhone. Use data ISO 8601 com fuso e números nas unidades indicadas. Se não houver dados de treino diretamente acessíveis, use o gatilho para lembrar de exportar pelo app auxiliar; não agregue amostras gerais de Saúde como se fossem do treino. Teste com o iPhone desbloqueado e depois bloqueado; pode haver atraso de sincronização e necessidade de intervenção.
Com o app auxiliar 1.1 instalado, não é preciso montar o dicionário manualmente: use as etapas da próxima seção. A importação no site permanece manual: Atalhos não grava diretamente no localStorage do Safari/PWA. Não coloque JSON, dados cardíacos ou calorias em URL, clipboard automático, webhooks ou rede. Não fornecemos um atalho pré-instalado nem afirmamos execução automática testada.

## App auxiliar HealthKit 1.1 — projeto Xcode
1. No Mac, baixe ou clone o repositório (GitHub → Code → Download ZIP). Descompacte se necessário.
2. Abra `offshore-performance/ios/OffshoreConnect.xcodeproj` no Xcode 16 ou posterior. O target iOS 17+ já inclui a capability HealthKit, entitlement e motivo de leitura. Não habilita escrita ou acesso clínico.
3. Em Signing & Capabilities, selecione sua Team Apple Developer e confirme o Bundle Identifier exclusivo (altere se necessário). A conta/equipe deve oferecer suporte a HealthKit; confira os requisitos de provisionamento no Xcode. Não disponibilize certificados, credenciais ou dados de saúde no GitHub.
4. Conecte o iPhone físico ao Mac, confie no computador, ative Developer Mode se solicitado e selecione o iPhone como destino. Use Run (▶). A instalação deve ser assinada localmente; o repositório não contém IPA assinado.
5. Abra Offshore Connect no iPhone e toque Consultar treinos do Apple Saúde. Autorize apenas treinos, energia ativa e frequência cardíaca desejados. Uma consulta vazia pode indicar falta de dados sincronizados ou permissão de leitura limitada.
6. Confira treinos reais e compare data, duração e métricas com o app Fitness. Exporte um único treino ou todos os listados (até 100 dos últimos 30 dias), salve em Arquivos > No Meu iPhone e importe no site.

### Configurar a automação após instalar
- Abra Atalhos e crie um atalho chamado **Exportar Offshore**. Adicione a ação do app Offshore Connect **Exportar treinos recentes** (App Intent, até 50 treinos finalizados nas últimas 24 horas).
- Adicione **Salvar Arquivo** usando a saída da ação anterior. Selecione uma pasta privada em No Meu iPhone, desative perguntar onde salvar e configure substituir o arquivo existente `offshore-connect.json` se desejar manter somente o lote recente. Não use iCloud Drive se quiser manter os arquivos estritamente no aparelho. Ao repetir a exportação, dados já vinculados não serão duplicados no histórico. Não habilite compartilhamento automático.
- Execute o atalho manualmente primeiro: confirme que criou um JSON utilizável. No site, em Histórico → Offshore Connect, abra o arquivo privado e confirme a correspondência com o treino salvo. O site sugere pares únicos com diferença de término de até 15 minutos; é possível selecionar múltiplos pares ou vincular individualmente. Séries, cronômetro e cargas permanecem inalterados.
- Em Atalhos → Automação → + → Treino do Apple Watch, selecione Finaliza e os tipos de treino; execução imediata se oferecida. Execute o atalho Exportar Offshore. Teste uma sessão real e aguarde que o Watch sincronize com o Saúde.
- Se os dados ainda não estiverem sincronizados, execute o atalho novamente mais tarde. A ação exige autenticação local do aparelho: o sistema pode pedir desbloqueio. A automação não garante execução em segundo plano com o telefone bloqueado; não há mecanismo de contornar essa proteção.
- O PWA **não recebe arquivos automaticamente**. Selecione o JSON e confirme os vínculos no histórico. Nenhuma leitura da Saúde pelo navegador, transferência em URL, envio remoto ou conexão em tempo real.
- Para parar a automação, desative-a em Atalhos; para revogar acesso, ajuste as permissões do Offshore Connect no Saúde. Apague o JSON local quando não precisar dele.

### Teste de aceitação no iPhone (ainda obrigatório)
- Instalou e abriu o app assinado; permissões autorizadas e revogação funcionando.
- Ação Exportar treinos recentes apareceu no Atalhos; teste manual criou um JSON.
- Treino real sincronizado do relógio, métricas comparadas com Fitness, vínculo correto.
- Teste com iPhone bloqueado/desbloqueado e atraso de sincronização; repetir manualmente se necessário.
- Importe o mesmo arquivo duas vezes, confirme que não duplica; teste modo avião após carregar a PWA online.
- Teste a PWA no Safari e instalada na tela de início; não limpe armazenamento do navegador sem backup. A compilação sem assinatura no CI (quando disponível) não substitui esses testes.

## Contrato JSON (sem dados pessoais)
Objeto raiz: `schema` = `offshore-connect/v1`, `source` = `healthkit` ou `ios-shortcut`, `workouts` = lista de 1 até 500 objetos. Campos por treino:

| Campo | Tipo / unidade |
| --- | --- |
| id | string opcional; UUID HealthKit quando disponível |
| activity | string obrigatória, tipo de atividade |
| start, end | strings ISO 8601 com fuso (segundos obrigatórios) |
| durationSec | número obrigatório, segundos de duração registrada |
| activeEnergyKcal | número opcional, kcal ativas (não totais) |
| avgHeartRateBpm, maxHeartRateBpm | números opcionais, batimentos/min |
| effortScore | número opcional de 1 a 10, esforço explicitamente informado, não inferido de frequência cardíaca |

Não inclua nomes, rotas, amostras brutas, identificadores do dispositivo ou toda a base Saúde. Campos extras são descartados. Ausência aparece como —, nunca como zero fictício. Origem declarada pelo arquivo não é prova de autenticidade.

## Segurança, armazenamento e limites
Sem API de rede, servidor, login ou telemetria adicionados. Vinculação individual ou em lote confirmada manualmente a treinos já registrados, sem criar sessões fictícias; bloqueio de duplicidade por ID ou início/fim iguais. Uma sessão pode ter um resumo; substituição requer confirmação. A duração do relógio fica separada da duração do aplicativo e não altera metas, cargas, fichas ou estatísticas de sessões.
O backup JSON existente inclui os dados importados; guarde-o de forma privada. Remover dados do site não altera Apple Saúde nem backups anteriores. Dados no localStorage não são criptografados pelo app e o navegador pode apagá-los. Não compartilhe arquivos de saúde no GitHub. O cache da PWA contém código e documentação, nunca o arquivo selecionado. Importação funciona offline depois de atualizar o cache.
Não há alegação de conexão contínua com Apple Watch. A ação App Intents está disponível no código e exige instalação e teste real. A geração local do JSON pode ser automatizada por Atalhos; a importação no site é manual.

## Referências Apple
- https://support.apple.com/guide/shortcuts/event-triggers-apd932ff833f/ios
- https://support.apple.com/guide/shortcuts/add-automations-apdfbdbd7123/ios
- https://developer.apple.com/documentation/healthkit/authorizing-access-to-health-data
- https://developer.apple.com/documentation/healthkit/hkworkout/statistics(for:)

- https://developer.apple.com/documentation/appintents/intentfile
- https://developer.apple.com/documentation/healthkit/protecting-user-privacy
