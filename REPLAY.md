# 동선 파일로 재현하기

**실행 기록 → 재현 파일**을 누르면 실행 당시의 순서, 찾을 요소, 동작, 검증 조건, 대기 시간을 담은 `.flow.json` 파일이 내려옵니다. AI가 같은 내용을 다르게 해석해도 재현 시에는 이미 확정한 단계를 그대로 실행합니다. 저장된 동선 JSON도 CLI가 읽을 수 있습니다.

## 바로 실행

저장소를 복제한 후 Node.js 22.13 이상과 Chrome 또는 Edge가 설치된 환경에서 실행하세요.

```sh
npm ci
npm run replay -- flows/orders/O12.flow.json
npm run replay -- flows/orders
```

첫 명령 예제는 가상 쿠폰을 적용한 주문을 접수하고, 취소 철회 후 20,010원 환불 문구까지 확인합니다. 두 번째는 12개 파일을 이름순으로 실행합니다. 데모는 임시 포트로 로컬 서버를 열고 종료 시 닫습니다. 기기와 결제 수단이 필요 없습니다.

## ADB 또는 Appium 사용

테스트 기기와 테스트 계정에서 실행하세요. 앱 데이터와 서버 데이터는 초기화되지 않습니다. 최초 화면, 앱 빌드, 테스트 계정과 장바구니 상태를 맞춰야 같은 결과를 기대할 수 있습니다. 팀에서 보관할 때에는 대상 앱의 버전과 시작 조건도 이슈에 남기는 것이 좋습니다.

```sh
npm run replay -- flows/orders/O12.flow.json --driver adb --app-id local.flowqa.orders
npm run replay -- samples/MonoQA.json --driver android --app-id local.flowqa.mono --url http://127.0.0.1:4723
npm run replay -- samples/MonoQA.json --driver ios --app-id com.example.MonoQA --device "iPhone 16" --url http://127.0.0.1:4723
```

- USB Android 기기를 여러 대 연결한 경우 `--serial`로 하나를 선택합니다. 위 주문 테스트는 FlowQA Orders APK가 설치되어 있어야 합니다.
- Appium 실행은 서버 URL과 설치된 앱 식별자가 필요합니다. `--udid`, `--platform-version`, `--device`와 Android의 `--activity`도 지정할 수 있습니다. iOS 예제는 본인 Mac의 Appium URL과 실제 Bundle ID로 바꿔 주세요. 입력란·버튼의 접근성 이름이 플랫폼마다 다르면 각 파일의 대상도 조정합니다.
- 주문 샘플은 Android 앱과 PC 데모에서만 동작합니다. MonoQA 샘플은 Android와 iOS의 별도 예제입니다. Appium은 자동화 서버이고 FlowQA CLI가 이 JSON을 읽어 WebDriver 명령을 보냅니다. [Appium JavaScript 실행 방식](https://appium.io/docs/en/latest/quickstart/test-js/)도 참고할 수 있습니다.
- API 검사는 `--driver api --base https://test.example.com`으로 요청할 서버를 지정하세요. Bearer 토큰은 필요할 때만 `FLOWQA_API_TOKEN` 환경 변수로 제공합니다. 명세와 경로를 검토하고 실데이터가 변경되지 않는 환경에서 실행하세요.

## 설계안에서 하나만 선택하기

`.design.json`은 여러 시나리오와 준비 조건이 담긴 문서입니다. 먼저 대상 앱의 테스트 계정, 화면 이름, 가상 인증번호를 맞추고 [설계안 사용법](DESIGN.md)을 확인하세요. 다음 명령으로 실기기를 조작하지 않고 형식을 검사할 수 있습니다.

```sh
npm run replay -- flows/signup/signup.design.json --case S07 --driver android --app-id com.example.test --dry-run
```

`--dry-run`을 빼면 지정한 앱에서 조작을 시작합니다. `--case` 없이 설계안 전체를 자동 실행하지 않습니다. PC의 기본 연습 앱을 실행할 때는 `npm run replay -- flows/signup/S07.flow.json`을 사용하세요.

## 입력값 분리

아래처럼 JSON의 값 자리에 `{{INPUT_01}}`을 적습니다. 변수는 `--vars`에 지정한 JSON에서만 읽으며, 누락 시 실행 전 중단합니다. 이름은 대문자, 숫자 또는 밑줄로 구성하며 첫 글자는 영문 대문자로 씁니다.

```json
{
  "version": 1,
  "name": "쿠폰 할인 확인",
  "fixture": "orders",
  "timeout": 5,
  "steps": [
    {"action":"input","target":"쿠폰 코드","value":"{{INPUT_01}}"},
    {"action":"tap","target":"쿠폰 적용"},
    {"action":"assert","target":"합계 20,010원"}
  ]
}
```

위 예시를 `coupon.flow.json`으로, 아래 예시를 `inputs.local.json`으로 저장하세요.

```json
{"INPUT_01":"MONO10"}
```

```sh
npm run replay -- coupon.flow.json --vars inputs.local.json --dry-run
npm run replay -- coupon.flow.json --vars inputs.local.json
```

자동 저장한 재현 파일은 사용자 입력값을 변수로 바꿉니다. 공개 예제와 일치하는 주문 및 가입 데모 데이터는 그대로 남깁니다. API 요청 본문과 쿼리가 있는 경로는 각각 `BODY_단계번호`, `PATH_단계번호`에 문자열로 제공합니다. JSON 본문은 JSON으로 직렬화한 문자열로 넣으세요. 제목, 화면 문구, API 경로나 스키마 자체가 민감한 경우 공유 전에 직접 검토하세요. 편집기에서 직접 내보낸 일반 동선 JSON 및 CLI에 전달한 원본 파일에 평문으로 쓴 값은 그대로 남습니다.

## 결과

기본 결과 위치는 `artifacts/<실행 ID>/`입니다. `--out 경로`로 변경할 수 있습니다.

| 파일 | 용도 |
| --- | --- |
| replay.flow.json | 확정된 실행 순서와 변수 자리 |
| result.json | 단계별 성공·실패·건너뜀, 시간, 오류, 재현 파일의 정규화된 SHA-256 |
| junit.xml | CI 테스트 결과 수집 |
| step-N.png | `--capture`를 켠 경우에만 저장 |

종료 코드 0은 통과, 1은 실행 실패 또는 중지, 2는 파일·환경·설정 오류입니다. `--timeout 10`처럼 초 단위로 대기 시간을 지정할 수 있습니다. 캡처는 개인정보가 표시될 수 있어 기본으로 꺼져 있습니다. 직접 작성한 평문 값과 테스트 결과 파일을 공개 저장소에 추가하지 마세요.
