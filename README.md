# FlowQA 사용 가이드

Android와 iOS 앱에서 요구사항을 테스트 동선으로 바꾸고 실행하는 로컬 프로그램입니다. PC 브라우저에서 설계하고, 연결된 기기에서 테스트합니다.

## 빠른 시작

Node.js 22.13 이상과 Chrome 또는 Edge를 준비하세요. 아래 명령은 주문 취소와 환불 예제를 로컬 데모로 재현한 후 편집기를 시작합니다.

```sh
git clone https://github.com/Ryuuuuu/FlowQA.git
cd FlowQA
npm ci
npm run build
npm run replay -- flows/orders/O12.flow.json
npm start
```

[동선 파일 및 CLI 가이드](REPLAY.md)에서 입력값 분리, ADB·Appium 연결, CI용 JUnit 결과를 확인할 수 있습니다. [주문 테스트 파일 12개](flows/orders)는 각각 독립 실행할 수 있습니다. 실행 기록의 **재현 파일**로 당시 사용한 단계를 보관할 수 있습니다.

검증 범위는 Android ADB 실기기와 PC 데모입니다. iOS XCUITest와 Android Appium 연결은 모의 서버로 통신을 검증했습니다. 공개 저장소에는 사용자 실행 기록과 기기 캡처를 포함하지 않습니다.

### Android 샘플 빌드

Git 저장소에는 APK 대신 빌드 소스를 포함합니다. Windows에서 JDK 21, Android SDK Platform 35 및 Build Tools 35.0.0을 준비하고 `JAVA_HOME`, `ANDROID_HOME`을 설정한 다음 저장소 루트의 PowerShell에서 실행하세요. 두 스크립트는 매번 테스트용 서명 키를 새로 생성합니다.

```powershell
& .\samples\android\build.ps1 -Output .\samples\MonoQA.apk
& .\samples\orders\build.ps1 -Output .\samples\FlowQA-Orders.apk
```

## 1. 처음 실행하기

- Windows에서는 **FlowQA.cmd**를 더블클릭하세요. 처음 실행할 때 npm으로 필요한 패키지를 설치하고 화면을 빌드합니다. 서버가 실행 중이면 [FlowQA 열기](http://127.0.0.1:4271)를 누르세요. macOS 또는 Linux에서는 위의 빠른 시작 명령을 사용하세요.
- 첫 동선인 **상품 검색 및 장바구니 담기**에서 **동선 추출 → QA 실행**을 누르세요. Chrome 또는 Edge에서 내장 쇼핑 앱을 조작하고 다섯 단계의 결과를 표시합니다. 이 데모에는 기기가 필요 없습니다.
- 실행 기록을 열면 통과·실패한 단계별로 캡처와 걸린 시간을 확인할 수 있습니다. **HTML 보고서**로 내려받으면 캡처를 포함한 파일 하나가 생성됩니다. 실패를 재현하려면 마지막 단계의 대상 문구를 ‘없는 문구’로 변경하고 다시 실행하세요.
- 백그라운드 서버는 **Stop-FlowQA.cmd**로 종료하세요. 명령 창에서 실행한 서버는 Ctrl+C로도 종료할 수 있습니다. 별도 포트가 필요하면 `FLOWQA_PORT` 환경 변수를 지정하세요. 브라우저 저장소는 포트별로 분리됩니다.

## 2. 내 요구사항 입력하기

### 주문 시나리오 12개 다시 실행하기

동선 설계 화면의 **주문 테스트**를 누르고 원하는 동선을 고르세요. 데모 기기를 선택하면 PC에서 주문 연습 화면을 조작합니다. 일치하는 Android 패키지를 설정해 두면 실기기용 동선으로 열립니다. ‘Android 통과’는 이 PC에 남아 있는 이전 실행 결과입니다. 가상 수령인과 연락처만 사용하세요.

| 번호 | 확인하는 내용 |
| --- | --- |
| O01–O04 | 배송 정보와 요청 사항 입력, 빈칸 보완, 전화번호 길이·앞자리 오류 |
| O05–O06 | 매장 수령, 수량 상·하한, 무료 배송 기준과 금액 재계산 |
| O07–O09 | 쿠폰 중복 사용·해제, 무효 코드, 품절 색상, 삭제와 다시 담기 |
| O10–O12 | 입력 보존, 동의 누락, 가상 결제 거절·재시도, 취소 철회와 환불 |

실기기에서 다시 실행하려면 Android용 `samples/FlowQA-Orders.apk`를 테스트용 기기에 설치하고 **기기 관리 → Android · ADB**에서 해당 기기와 패키지명 `local.flowqa.orders`를 선택하세요. 입력란을 길게 누르면 수동 입력용 키보드가 열립니다. 주문 앱은 시작 화면을 다시 열 때마다 가상 주문을 초기화합니다. 여기에는 iOS용 주문 앱이 포함되지 않습니다.

명령 줄에서 전체 동선을 반복하려면 FlowQA가 실행 중인 상태에서 USB 테스트 기기 한 대를 연결하고, 해당 앱을 열어 둔 후 FlowQA 폴더에서 `node samples/orders/run.mjs`를 실행하세요. 특정 번호만 실행하려면 `node samples/orders/run.mjs O01 O12`처럼 지정하세요. 이 명령은 자연어를 다시 분석해 기대 동작과 대조하며 첫 실패에서 중단합니다. 실행 기록은 앱에서 볼 수 있으며 화면 캡처는 비활성화됩니다.

### 자료 입력

**새 동선**을 누른 후 알맞은 탭을 고르세요. 동선 제목 옆의 아래 화살표에서 저장된 동선을 열거나 JSON을 가져올 수 있습니다. 원문과 동선은 브라우저에 자동 저장됩니다. 우측 다운로드 아이콘으로 단계를 JSON 파일로 보관할 수 있습니다.

| 자료 | 입력 방법 | 확인할 점 |
| --- | --- | --- |
| 자연어 | 기능을 한국어로 설명하거나 화살표로 이어진 순서를 붙여 넣습니다. | 버튼 이름과 기대 문구를 따옴표로 감싸세요. |
| 기획서 | PDF, DOCX, PPTX, HWPX, TXT, MD, CSV를 선택하거나 텍스트를 붙여 넣습니다. | 텍스트 기반 문서만 지원합니다. 이미지 OCR과 구형 HWP는 지원하지 않습니다. |
| Figma MCP | 데스크톱 MCP에서 화면을 포함한 섹션의 노드 링크를 가져오거나 XML·JSON을 입력합니다. | 프레임 순서로 추정한 동선은 실제 연결을 확인하세요. |
| API 명세 | OpenAPI 또는 Swagger JSON·YAML을 붙여 넣거나 파일을 올립니다. | 독립적인 HTTP 테스트로 실행합니다. 명세만으로 앱의 버튼과 API를 연결하지 않습니다. |

### 자연어 예시

> 로그인 화면에서 이메일에 ‘qa@example.com’을 입력한다.<br>
> 비밀번호에 ‘Pass1234’를 입력하고 ‘로그인’을 누른다.<br>
> ‘내 계정’이 표시된다. ‘오류’가 표시되지 않아야 한다.

기본 분석기는 문장 구조, 따옴표, 동작과 기대 문구를 이용합니다. ‘로그인 기능’ 같은 짧은 설명에서는 일반적인 단계를 제안할 수 있습니다. 빈 입력값, 추정한 버튼 이름과 기대 결과를 실제 앱에 맞게 수정하세요. 길고 모호한 설명은 단계별로 나누는 것이 좋습니다. 한 번에 100단계까지 지원합니다.

상단 톱니바퀴에서 **AI 모델**을 선택하면 Chat Completions 호환 서버를 사용할 수 있습니다. 기본 URL은 일반적으로 `/v1`까지 입력하고 서버에 설치된 모델 이름과 필요한 경우 키를 넣습니다. 버튼을 누를 때 원문을 해당 서버의 `/chat/completions`로 보냅니다. 이 설정은 새로고침하면 초기화됩니다. API 명세는 로컬에서 처리합니다. 자료 전송 권한과 비밀정보 포함 여부를 먼저 확인하세요.

### Figma

1. [Figma 데스크톱 MCP 설정](https://developers.figma.com/docs/figma-mcp-server/local-server-installation/)에 따라 데스크톱 앱의 Dev Mode에서 서버를 활성화합니다.
2. 여러 화면이 포함된 섹션을 선택하고 링크를 복사합니다. **Figma MCP → MCP 가져오기**에서 `http://127.0.0.1:3845/mcp`의 [get_metadata 도구](https://developers.figma.com/docs/figma-mcp-server/tools-and-prompts/)를 호출합니다.
3. MCP 클라이언트 허용 범위나 플랜 등으로 직접 연결이 되지 않으면 사용 중인 연결 도구의 메타데이터 XML이나 JSON 출력을 붙여 넣으세요. Figma 원격 OAuth 로그인은 내장하지 않았습니다.
4. 프로토타입 연결 정보가 있는 JSON은 첫 번째 경로를 따라갑니다. XML에 위치와 레이어만 있으면 프레임 순서로 추정합니다. 다른 분기는 별도 동선으로 만드세요. 화면의 픽셀이나 시각적 유사도를 검사하는 기능은 없습니다.

## 3. Android 실기기 또는 에뮬레이터

### Android ADB로 빠르게 시작하기

1. Android SDK의 platform-tools를 설치하고 PATH에 추가합니다. 개발자 옵션에서 USB 디버깅을 켠 테스트 기기를 연결해 PC를 허용하거나 에뮬레이터를 실행하세요. [ADB 공식 가이드](https://developer.android.com/tools/adb)를 참고하세요.
2. 준비된 앱이 없다면 FlowQA 폴더에서 `adb devices -l`로 기기를 확인하고 `adb -s SERIAL install samples/MonoQA.apk`로 샘플을 설치합니다. SERIAL은 실제 기기 일련번호로 바꾸세요. 이 앱은 Android 8 이상을 대상으로 하며 별도 권한과 네트워크가 필요하지 않습니다. 소스는 samples/android에 있습니다.
3. **기기 관리 → Android · ADB**에서 기기를 고르고 패키지명을 입력하세요. 샘플의 패키지명은 `local.flowqa.mono`입니다. 패키지명을 비우면 기기 전면에 열린 화면부터 제어합니다.
4. **자연어 → 예제 불러오기**를 누르세요. 네이티브 기기를 선택한 상태에서는 샘플에 맞춘 6단계가 열립니다. 같은 내용의 `samples/MonoQA.json`을 가져와도 됩니다. 샘플 첫 화면에서 실행하세요. 다시 실행할 때는 ‘처음으로’를 눌러 초기 상태로 맞추세요.

ADB는 UI Automator 구조에 노출된 텍스트, 접근성 이름과 리소스 ID를 사용합니다. 빈 필드에 영문, 숫자, 공백과 일부 기호를 입력합니다. 기존 값을 지워야 하거나 한글을 입력하려면 Android Appium을 사용하세요. 네이티브 샘플은 ‘headphones’와 ‘헤드폰’을 모두 인식합니다.

### Android Appium

UiAutomator2 드라이버가 설치된 Appium 서버를 실행하고 **기기 관리 → Android · Appium**에서 서버 URL, 패키지명, 기기와 필요한 경우 시작 Activity를 입력하세요. 기본 URL은 `http://127.0.0.1:4723`입니다. 샘플의 시작 Activity는 `.MainActivity`입니다.

## 4. iOS

이 구성에서는 Xcode와 XCUITest 드라이버가 설치된 Mac의 Appium 서버를 사용합니다. Mac에서 시뮬레이터 또는 테스트 기기에 대상 앱을 설치하세요. 실기기에는 개발자 설정, 기기 신뢰와 WebDriverAgent 서명이 필요할 수 있습니다. [XCUITest 요구사항](https://appium.github.io/appium-xcuitest-driver/latest/getting-started/system-requirements/)과 [설치 방법](https://appium.github.io/appium-xcuitest-driver/latest/getting-started/installation/)을 확인하세요.

- **기기 관리 → iOS · Appium**에서 Windows PC에서 접근 가능한 Appium URL, 앱의 Bundle ID 및 기기 UDID를 입력합니다. 시뮬레이터는 기기 이름과 OS 버전을 지정할 수 있습니다. 연결 확인은 서버 준비 여부만 검사하며 실제 세션은 검사 또는 실행 시 생성됩니다.
- 예제를 사용하려면 Mac의 Xcode에서 iOS 16 이상을 대상으로 SwiftUI 프로젝트를 만들고 기존 @main 앱 파일을 `samples/MonoQA.swift` 내용으로 교체하세요. 설치한 앱의 Bundle ID를 지정하고 자연어 탭에서 예제를 불러옵니다. 제공된 Swift 파일은 Windows에서 빌드하거나 기기에서 검증하지 않았습니다.
- iOS에서 뒤로 이동할 때는 실제 화면의 뒤로 버튼을 탭하도록 설정하세요. 네이티브 화면 모드에서 동작합니다. WebView 내부나 접근성 트리에 없는 캔버스 요소는 별도 계측이 필요합니다.

## 5. 단계 검토와 결과

- 카드에서 화면 이름, 동작, 찾을 요소, 순서와 입력값을 수정합니다. 목록에서는 드래그 또는 화살표로 순서를 바꿀 수 있습니다. 다시 추출하면 기존 단계 편집이 교체됩니다.
- **기기 화면에서 요소 찾기**로 현재 노출된 요소를 읽을 수 있습니다. Appium은 이 과정에서 앱 세션을 엽니다. 자동 찾기로 여러 요소가 일치하면 고유 ID를 지정하세요.
- 탭, 입력, 표시·미표시 확인, 스와이프, 대기와 Android 뒤로 가기를 지원합니다. 동작만 들어 있는 동선은 기대 결과 검증이 빠졌다는 안내가 표시됩니다. 앱 동선은 첫 실패에서 멈추며 남은 단계는 건너뜁니다.
- 앱 데이터는 초기화하지 않습니다. 실제 계정, 구매, 삭제, 메시지 전송 등의 동작은 앱에 그대로 반영될 수 있습니다. 테스트 환경에서 검토한 단계만 실행하세요. 중지 요청은 진행 중인 기기 요청이 반환된 뒤 반영될 수 있습니다.
- 캡처와 실행 기록은 프로그램 폴더의 `data`에 최근 40개까지 저장합니다. 기록 삭제 시 해당 캡처도 지웁니다. 기기 관리에서 캡처를 끌 수 있습니다. 브라우저 저장소와 동선 JSON에 입력값이 포함되므로 테스트 데이터만 사용하세요.

## 6. API 테스트

**API 명세 → 예제 불러오기 → 동선 추출 → API 실행**으로 로컬 예제의 상품 목록과 장바구니를 확인하세요. 다른 서버는 **API 서버**에서 기본 URL을 직접 지정합니다. 명세에 있는 서버 주소로 자동 전송하지 않습니다. Bearer 토큰은 탭 메모리에만 보관합니다.

- 경로 변수, 필수 쿼리 및 JSON 요청 본문은 명세 예시를 우선 적용합니다. 남아 있는 `{변수}`는 직접 채워 주세요.
- 응답 상태와 JSON의 기본 타입, 필수 속성, 배열 항목, 열거값과 일부 내부 참조를 확인합니다. 전체 OpenAPI 적합성 검사, 요청 간 응답값 전달, 외부 참조, 파일 본문, OAuth 로그인은 지원하지 않습니다.
- 명세 순서대로 독립 요청을 실행하며 앞선 요청이 실패해도 다음 요청을 검사합니다. POST, PATCH, PUT, DELETE는 실제 데이터가 바뀔 수 있으므로 테스트 서버를 사용하세요.

## 개발과 검증

`npm ci`로 의존성을 설치하고 `npm run build`로 브라우저 화면을 빌드한 뒤 `npm start`로 실행합니다. `npm test`는 추출 규칙과 문서 읽기, 모의 MCP·Appium·ADB 응답 및 로컬 API와 브라우저 데모를 검사합니다. UI 테스트에는 Chrome, Edge 또는 Playwright Chromium이 필요합니다.

- `src/` · React 편집기와 실행 보고서
- `lib/plan.mjs`와 `lib/imports.mjs` · 자료 읽기와 단계 추출
- `lib/native.mjs`와 `lib/runner.mjs` · 기기 제어, 검증과 실행 관리
- `server.mjs` · 127.0.0.1에만 바인딩하는 로컬 서비스
- `samples/` · Android APK·Java 소스와 iOS SwiftUI 소스, 공통 동선
- `Pretendard-LICENSE.txt` · 내장 글꼴 라이선스
