# Offshore Connect — fase 1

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
A importação no site permanece manual: Atalhos não grava diretamente no localStorage do Safari/PWA. Não coloque JSON, dados cardíacos ou calorias em URL, clipboard automático, webhooks ou rede. Não fornecemos um atalho pré-instalado nem afirmamos execução automática testada.

## App auxiliar HealthKit: fonte inicial incluída
Arquivo `ios/OffshoreConnectApp.swift` é um exemplo SwiftUI para iOS 17+; ainda não compilado ou assinado neste ambiente.
- Em um Mac, abra Xcode e crie novo projeto iOS App (SwiftUI), deployment target iOS 17 ou posterior.
- Remova o arquivo App gerado e a ContentView de exemplo; adicione o Swift fornecido ao target. Use um identificador exclusivo e selecione a equipe de assinatura com suporte à capability.
- Signing & Capabilities > + Capability > HealthKit. Não habilite escrita nem acesso clínico. Em Info, configure Privacy – Health Share Usage Description (NSHealthShareUsageDescription): "Ler somente treinos e métricas selecionadas para exportação local ao Offshore Performance." Se o fluxo de assinatura exigir descrição de atualização, documente que não há escrita; o código pede conjunto de escrita vazio.
- Conecte um iPhone físico, configure assinatura e permissões de desenvolvedor se exigidas, compile e execute. Não há binário distribuído, provisionamento nem instalação remota. Autorize somente o que quiser no Saúde. Permissões podem ser revogadas no Saúde; consulta vazia não comprova negação.
- Toque Consultar treinos. O app consulta até 100 treinos dos últimos 30 dias, incluindo os sincronizados pelo Watch, e usa as estatísticas associadas ao Workout. Escolha um treino e exporte o JSON para No Meu iPhone. Importe na PWA.
- O exemplo não faz sincronização em segundo plano, nem leitura ao vivo, nem adiciona app ao Apple Watch. Valide compilação, permissões, respostas vazias, correspondência dos valores com Fitness e exportação no dispositivo real antes de distribuir.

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
Sem API de rede, servidor, login ou telemetria adicionados. Vinculação confirmada manualmente a treino já registrado, sem criar sessões fictícias; bloqueio de duplicidade por ID ou início/fim iguais. Uma sessão pode ter um resumo; substituição requer confirmação. A duração do relógio fica separada da duração do aplicativo e não altera metas, cargas, fichas ou estatísticas de sessões.
O backup JSON existente inclui os dados importados; guarde-o de forma privada. Remover dados do site não altera Apple Saúde nem backups anteriores. Dados no localStorage não são criptografados pelo app e o navegador pode apagá-los. Não compartilhe arquivos de saúde no GitHub. O cache da PWA contém código e documentação, nunca o arquivo selecionado. Importação funciona offline depois de atualizar o cache.
Não há alegação de conexão contínua com Apple Watch. A fase seguinte pode avaliar app auxiliar com App Intents ou observação HealthKit, respeitando permissões e limitações de execução em segundo plano.

## Referências Apple
- https://support.apple.com/guide/shortcuts/event-triggers-apd932ff833f/ios
- https://support.apple.com/guide/shortcuts/add-automations-apdfbdbd7123/ios
- https://developer.apple.com/documentation/healthkit/authorizing-access-to-health-data
- https://developer.apple.com/documentation/healthkit/hkworkout/statistics(for:)
