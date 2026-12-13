import SwiftUI

// Replace the initial @main App in a new SwiftUI project with this file.
@main
struct MonoQAApp: App {
    var body: some Scene { WindowGroup { MonoQAView() } }
}

struct MonoQAView: View {
    @State private var stage = 0
    @State private var query = ""
    private let titles = ["오늘의 추천", "상품 검색", "검색 결과", "상품 상세", "장바구니"]

    var body: some View {
        VStack(alignment: .leading, spacing: 24) {
            Text("mono.    /    QA DEMO").foregroundStyle(.blue).bold()
            Text(titles[stage]).font(.largeTitle.bold())
            if stage == 1 {
                TextField("검색어 입력", text: $query)
                    .textInputAutocapitalization(.never)
                    .autocorrectionDisabled()
                    .textFieldStyle(.roundedBorder)
                    .accessibilityIdentifier("검색창")
                    .onChange(of: query) { value in
                        if ["headphones", "헤드폰"].contains(value.lowercased()) {
                            DispatchQueue.main.asyncAfter(deadline: .now() + 0.25) {
                                if stage == 1 { stage = 2 }
                            }
                        }
                    }
                Text("‘헤드폰’ 또는 ‘headphones’를 입력하세요.")
            } else if stage == 4 {
                Text("에어 헤드폰").font(.title2.bold())
                Text("네이비   /   수량 1개")
                Text("총 결제 금액    189,000원").bold()
                Text("장바구니에 담았어요").foregroundStyle(.green)
                Button("처음으로") { query = ""; stage = 0 }
            } else {
                Image(systemName: "headphones")
                    .font(.system(size: 90))
                    .frame(maxWidth: .infinity, minHeight: 165)
                    .foregroundStyle(.blue)
                    .background(Color.blue.opacity(0.1), in: RoundedRectangle(cornerRadius: 16))
                if stage == 3 { Text("에어 헤드폰").font(.title2.bold()) }
                if stage != 0 { Text("189,000원").bold() }
                Button(stage == 0 ? "상품 검색" : stage == 2 ? "에어 헤드폰" : "장바구니 담기") {
                    stage += 1
                }
                .buttonStyle(.borderedProminent)
                .controlSize(.large)
            }
            Spacer()
        }
        .padding(24)
    }
}
