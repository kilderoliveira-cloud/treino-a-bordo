// Offshore Connect — iOS 17+, HealthKit de leitura e App Intents.
import SwiftUI
import HealthKit
import UniformTypeIdentifiers
import AppIntents

struct WorkoutExport: Codable, Sendable {
    let id: String
    let activity: String
    let start: Date
    let end: Date
    let durationSec: Double
    let activeEnergyKcal: Double?
    let avgHeartRateBpm: Double?
    let maxHeartRateBpm: Double?
}
struct Envelope: Encodable {
    let schema: String = "offshore-connect/v1"
    let source: String = "healthkit"
    let workouts: [WorkoutExport]
}
struct JSONDocument: FileDocument {
    static var readableContentTypes: [UTType] { [.json] }
    var data: Data
    init(data: Data) { self.data = data }
    init(configuration: ReadConfiguration) throws {
        guard let data = configuration.file.regularFileContents else { throw CocoaError(.fileReadCorruptFile) }
        self.data = data
    }
    func fileWrapper(configuration: WriteConfiguration) throws -> FileWrapper {
        FileWrapper(regularFileWithContents: data)
    }
}
@MainActor
final class ExportModel: ObservableObject {
    @Published var workouts: [WorkoutExport] = []
    @Published var message = "Nenhum acesso solicitado."
    @Published var busy = false
    func load() async {
        busy = true
        workouts = []
        defer { busy = false }
        do {
            let reader = try HealthReader()
            try await reader.authorize()
            workouts = try await reader.recent(hours: 30 * 24, limit: 100)
            message = workouts.isEmpty ? "Nenhum treino acessível. Confira a autorização, a sincronização do relógio e os últimos 30 dias." : "Selecione um treino para exportar localmente."
        } catch { message = "Não foi possível consultar os treinos: \(error.localizedDescription)" }
    }
}

@MainActor
struct HealthReader {
    let store = HKHealthStore()
    let energy: HKQuantityType
    let heart: HKQuantityType
    init() throws {
        guard HKHealthStore.isHealthDataAvailable(),
              let energy = HKObjectType.quantityType(forIdentifier: .activeEnergyBurned),
              let heart = HKObjectType.quantityType(forIdentifier: .heartRate) else {
            throw ConnectError.unavailable
        }
        self.energy = energy
        self.heart = heart
    }
    func authorize() async throws {
        let read: Set<HKObjectType> = [HKObjectType.workoutType(), energy, heart]
        try await store.requestAuthorization(toShare: [], read: read)
    }
    func recent(hours: Int, limit: Int) async throws -> [WorkoutExport] {
        let now = Date()
        let since = now.addingTimeInterval(-Double(hours) * 3600)
        let predicate = HKQuery.predicateForSamples(withStart: since, end: now, options: .strictEndDate)
        let descriptor = HKSampleQueryDescriptor<HKWorkout>(predicates: [.workout(predicate)], sortDescriptors: [SortDescriptor(\.endDate, order: .reverse)], limit: limit)
        let rows = try await descriptor.result(for: store)
        let bpm = HKUnit.count().unitDivided(by: .minute())
        return rows.filter { $0.duration > 0 && $0.endDate > $0.startDate }.map { w in
            WorkoutExport(id: w.uuid.uuidString, activity: activityName(w.workoutActivityType), start: w.startDate, end: w.endDate, durationSec: w.duration,
                activeEnergyKcal: w.statistics(for: energy)?.sumQuantity()?.doubleValue(for: .kilocalorie()),
                avgHeartRateBpm: w.statistics(for: heart)?.averageQuantity()?.doubleValue(for: bpm),
                maxHeartRateBpm: w.statistics(for: heart)?.maximumQuantity()?.doubleValue(for: bpm))
        }
    }
    func activityName(_ type: HKWorkoutActivityType) -> String {
        switch type {
        case .traditionalStrengthTraining: return "Musculação"
        case .functionalStrengthTraining: return "Treino funcional"
        case .walking: return "Caminhada"
        case .running: return "Corrida"
        case .cycling: return "Ciclismo"
        case .highIntensityIntervalTraining: return "HIIT"
        default: return "Atividade HealthKit \(type.rawValue)"
        }
    }
}
enum ConnectError: LocalizedError {
    case unavailable, empty
    var errorDescription: String? {
        switch self {
        case .unavailable: return "HealthKit indisponível neste dispositivo."
        case .empty: return "Nenhum treino recente acessível. Abra o Offshore Connect, autorize a leitura, aguarde a sincronização do relógio e tente novamente com o iPhone desbloqueado."
        }
    }
}
func encodeWorkouts(_ workouts: [WorkoutExport]) throws -> Data {
    guard !workouts.isEmpty else { throw ConnectError.empty }
    let encoder = JSONEncoder()
    encoder.dateEncodingStrategy = .iso8601
    return try encoder.encode(Envelope(workouts: workouts))
}

// Exposta no app Atalhos após instalar e abrir o app auxiliar.
// Não solicita permissões em segundo plano; a autorização inicial ocorre na tela do app.
// Exporta a janela de 24h, evitando presumir qual foi o último treino sincronizado.
struct ExportRecentWorkoutsIntent: AppIntent {
    static var title: LocalizedStringResource = "Exportar treinos recentes"
    static var description = IntentDescription("Gera um JSON privado de até 50 treinos das últimas 24 horas para importar no Offshore Performance.")
    static var openAppWhenRun: Bool = false
    static var authenticationPolicy: IntentAuthenticationPolicy = .requiresLocalDeviceAuthentication

    @MainActor
    func perform() async throws -> some IntentResult & ReturnsValue<IntentFile> {
        let reader = try HealthReader()
        let workouts = try await reader.recent(hours: 24, limit: 50)
        let data = try encodeWorkouts(workouts)
        return .result(value: IntentFile(data: data, filename: "offshore-connect.json", type: .json))
    }
}

struct ConnectView: View {
    @StateObject private var model = ExportModel()
    @State private var document = JSONDocument(data: Data())
    @State private var exporting = false
    var body: some View {
        NavigationStack {
            List {
                Text("Leitura local. Nenhum dado é enviado ao servidor.")
                Button("Consultar treinos do Apple Saúde") { Task { await model.load() } }.disabled(model.busy)
                Text(model.message)
                if !model.workouts.isEmpty {
                    Button("Exportar todos os treinos listados") {
                        export(model.workouts)
                    }
                }
                Text("Atalhos: use a ação Exportar treinos recentes após autorizar o Saúde. Salve a saída em Arquivos > No Meu iPhone.")
                    .font(.caption)
                ForEach(model.workouts, id: \.id) { w in
                    Button {
                        export([w])
                    } label: {
                        VStack(alignment: .leading) {
                            Text(w.activity)
                            Text(w.end.formatted()).font(.caption)
                            Text("Exportar este treino").font(.caption)
                        }
                    }
                }
            }
            .navigationTitle("Offshore Connect")
            .fileExporter(isPresented: $exporting, document: document, contentType: .json, defaultFilename: "offshore-connect.json") { result in
                switch result {
                case .success: model.message = "Arquivo salvo. Importe no Offshore Performance."
                case .failure: model.message = "Arquivo não salvo."
                }
            }
        }
    }
    private func export(_ workouts: [WorkoutExport]) {
        do {
            document = JSONDocument(data: try encodeWorkouts(workouts))
            exporting = true
        } catch { model.message = "Falha ao gerar JSON." }
    }
}
@main
struct OffshoreConnectApp: App {
    var body: some Scene { WindowGroup { ConnectView() } }
}
