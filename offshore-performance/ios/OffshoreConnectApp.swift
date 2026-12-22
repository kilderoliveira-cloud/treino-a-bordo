// Offshore Connect — exemplo de app iOS SwiftUI, iOS 17+.
// Crie um projeto App no Xcode, habilite HealthKit e substitua o arquivo App.
import SwiftUI
import HealthKit
import UniformTypeIdentifiers

struct WorkoutExport: Codable {
    let id: String
    let activity: String
    let start: Date
    let end: Date
    let durationSec: Double
    let activeEnergyKcal: Double?
    let avgHeartRateBpm: Double?
    let maxHeartRateBpm: Double?
}
struct Envelope: Codable {
    let schema = "offshore-connect/v1"
    let source = "healthkit"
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
    let store = HKHealthStore()
    @Published var workouts: [WorkoutExport] = []
    @Published var message = "Nenhum acesso solicitado."
    @Published var busy = false
    func load() async {
        busy = true
        workouts = []
        defer { busy = false }
        guard HKHealthStore.isHealthDataAvailable(),
              let energy = HKObjectType.quantityType(forIdentifier: .activeEnergyBurned),
              let heart = HKObjectType.quantityType(forIdentifier: .heartRate) else {
            message = "HealthKit indisponível neste dispositivo."
            return
        }
        do {
            let type = HKObjectType.workoutType()
            let read: Set<HKObjectType> = [type, energy, heart]
            try await store.requestAuthorization(toShare: [], read: read)
            let predicate = HKQuery.predicateForSamples(withStart: Calendar.current.date(byAdding: .day, value: -30, to: Date()), end: Date(), options: .strictStartDate)
            let descriptor = HKSampleQueryDescriptor(predicates: [.workout(predicate)], sortDescriptors: [SortDescriptor(\.endDate, order: .reverse)], limit: 100)
            let rows = try await descriptor.result(for: store)
            let bpm = HKUnit.count().unitDivided(by: .minute())
            workouts = rows.map { w in
                WorkoutExport(id: w.uuid.uuidString,
                    activity: activityName(w.workoutActivityType), start: w.startDate, end: w.endDate,
                    durationSec: w.duration,
                    activeEnergyKcal: w.statistics(for: energy)?.sumQuantity()?.doubleValue(for: .kilocalorie()),
                    avgHeartRateBpm: w.statistics(for: heart)?.averageQuantity()?.doubleValue(for: bpm),
                    maxHeartRateBpm: w.statistics(for: heart)?.maximumQuantity()?.doubleValue(for: bpm))
            }
            message = workouts.isEmpty ? "Nenhum treino acessível. Confira a autorização, a sincronização do relógio e os últimos 30 dias." : "Selecione um treino para exportar localmente."
        } catch { message = "Não foi possível consultar os treinos: \(error.localizedDescription)" }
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
                ForEach(model.workouts, id: \.id) { w in
                    Button {
                        do {
                            let encoder = JSONEncoder()
                            encoder.dateEncodingStrategy = .iso8601
                            document = JSONDocument(data: try encoder.encode(Envelope(workouts: [w])))
                            exporting = true
                        } catch { model.message = "Falha ao gerar JSON." }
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
}
@main
struct OffshoreConnectApp: App {
    var body: some Scene { WindowGroup { ConnectView() } }
}
