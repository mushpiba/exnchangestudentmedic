# NARU 앱(APK) 시험용 사본

이 폴더는 웹 저장소 `..\codex\exnchangestudentmedic`를 2026-12-06에 복제(`dd7b97e`)해 Capacitor 9로 감싼 안드로이드 프로젝트다. 화면·사용성 수정을 휴대폰 앱에서 마음껏 시험해 보는 곳이다. 서비스 배포는 계속 웹(GitHub Pages)이다(`문서\04` 결정 17).

## git 원격 — 로컬 전용 (2026-12-06 사용자 결정)

- `upstream` = `github.com/mushpiba/exnchangestudentmedic`. **받아 오기만 된다.** 푸시 주소는 `PUSH_DISABLED_choose_a_remote_first`라서 `git push`가 실패한다. 원본 `main`에 푸시하면 GitHub Pages가 바로 바뀌기 때문이다.
- `.git\hooks\pre-push`가 원본 주소로 가는 푸시를 한 번 더 거부한다. 이 훅은 git이 옮기지 않는 로컬 파일이라, 폴더를 새로 복제하면 다시 만들어야 한다.
- 원본의 새 변경 받기: `git fetch upstream` 후 `git merge upstream/main`.
- 여기서 고친 화면을 웹에 옮기기: 원본 저장소에서 `git fetch ..\..\naru-app <브랜치>` 후 필요한 커밋만 `git cherry-pick`한다. 앱 감싸기 파일(`android\`, `capacitor.config.ts`, 아래 표의 바꾼 곳)은 옮기지 않는다.
- 나중에 원격이 필요하면 새 비공개 저장소를 만들어 `git remote add origin <주소>`로 붙인다. 그때 `.github\workflows\pages.yml`을 지우거나 꺼야 그 저장소에서 Pages 배포가 돌지 않는다.

## 원본과 다른 곳

| 파일 | 바꾼 것 | 이유 |
|---|---|---|
| `package.json` | `@capacitor/core`·`android`·`app`, 개발용 `@capacitor/cli` 9. `app:*` 스크립트 | 앱 감싸기 |
| `capacitor.config.ts` | `appId: io.github.mushpiba.naru`, `webDir: dist` | 패키지 이름은 임시(아래 남은 일) |
| `android\` | `npx cap add android`로 만든 프로젝트 | |
| `android\app\src\main\AndroidManifest.xml` | 위치 권한 2개, 진동 권한 | 지도 '내 위치', 호출 진동 |
| `android\gradle.properties` | `android.overridePathCheck=true` | 경로에 한글이 있어 안드로이드 Gradle 플러그인이 빌드를 거부한다 |
| `src\lib\update.ts` | 앱 안에서는 서비스 워커를 등록하지 않음 | 아래 '서비스 워커' |
| `src\lib\naver.ts` | 앱 안에서는 `intent://` 대신 `nmap://` + 웹 지도 대체 | WebView는 `intent://`를 열지 못한다 |
| `.env.local` | 원본에서 복사(커밋되지 않음) | Supabase 주소·공개 키 |

## WebView 안에서 확인한 것

2026-12-06에 에뮬레이터(Android 17, WebView 145)에 디버그 APK를 깔아 확인했다. ✔는 에뮬레이터에서 직접 본 것, ○는 Capacitor 소스를 읽고 판단한 것이다.

- ✔ **경로**: `vite.config.js`의 `base`가 이미 `"./"`라 고칠 것이 없었다. 앱은 `https://localhost/`에서 열리고, 모든 파일을 APK 안에서 읽는다. 첫 화면(누구신가요?)이 새 디자인 그대로 뜨고, 상태 바 아래·내비게이션 바 위로 자리를 잡는다.
- ✔ **서비스 워커**: Capacitor 안드로이드는 서비스 워커 요청도 앱 안 서버로 돌려준다(`android.resolveServiceWorkerRequests`, 기본값 켜짐). 그래서 그대로 두면 서비스 워커가 등록되고, 새 APK를 깔아도 이전 빌드를 캐시에서 보여 주다가 '새 버전' 단추를 띄운다. 앱 파일은 APK 안에 있어 오프라인 캐시가 필요 없으므로 앱에서는 등록하지 않는다. 확인 결과 등록 0개, 캐시 0개.
- ✔ **해시 주소와 뒤로 가기**: Capacitor 본체에는 뒤로 가기 처리가 없다. `@capacitor/app`을 넣어(코드 추가 없음) 안드로이드 뒤로 가기가 WebView 기록을 따라간다(`#/places` → `#/me` → 그 전 화면). 기록이 없는 첫 화면에서는 아무 일도 하지 않는다(앱이 닫히지 않음). 첫 화면에서 앱을 닫게 하려면 `App.addListener("backButton", …)`에서 `App.exitApp()`을 부른다.
- ✔ **전화(`tel:`)·바깥 링크**: Capacitor가 시스템에 넘긴다. `tel:`은 전화 앱, `https://` 바깥 주소는 Chrome에서 열린다. 앱은 그 자리에 남는다.
- ✔ **NAVER 지도 열기**: 원본은 안드로이드에서 `intent://`를 쓰는데, 앱에서는 눌러도 아무 일도 일어나지 않았다(Capacitor가 `ACTION_VIEW`로 넘기고 받을 앱이 없다). 그래서 앱에서는 iOS처럼 `nmap://`을 열고, 1.6초 뒤에도 화면이 그대로면 웹 지도를 연다. NAVER 지도 앱이 없는 에뮬레이터에서 `nmap://`은 조용히 실패하고 웹 주소는 Chrome에서 열렸다(두 단계를 따로 확인했다. 지도 화면의 단추를 눌러 끝까지 보지는 않았다).
- ✔ **내 위치**: 매니페스트에 위치 권한을 넣었다. 위치를 물으면 안드로이드 권한 창이 뜬다.
- ○ **약 사진 찍기(`<input capture>`)**: 매니페스트에 카메라 권한을 넣지 않으면 권한 창 없이 카메라 앱이 열린다(Capacitor `BridgeWebChromeClient.isMediaCaptureSupported`). 일부러 넣지 않았다. 에뮬레이터에는 카메라가 없어 보지 못했다.
- ○ **진동**: 진동 권한을 넣었다. 확인하지 않았다.
- **네트워크가 필요한 것**: Supabase, OpenStreetMap 타일, tesseract.js 글자 인식 엔진·언어 데이터(처음 쓸 때 CDN에서 받음). `.env.local`에는 Supabase 값만 있어 지도는 OpenStreetMap으로 뜬다. NAVER 지도 Client ID를 넣는다면 NAVER Cloud 콘솔의 웹 서비스 URL에 `https://localhost`를 등록해야 할 수 있다(확인 안 함).
- **로그인 메일**: 앱에서는 메일의 숫자 코드를 입력한다. 메일 속 링크를 누르면 앱이 아니라 브라우저의 웹이 열린다.

## 이 PC에서 빌드하기

이 PC에서 확인한 것(2026-12-06): Node 24.22.1(Capacitor 9는 24 이상), JDK 21(Temurin, `JAVA_HOME` 설정됨), Android SDK `%LOCALAPPDATA%\Android\Sdk`(플랫폼 36·37, build-tools 36), Android Studio, 에뮬레이터 `Medium_Phone_API_37.0`.

```powershell
npm install
```

```powershell
npm run app:apk
```

`app:apk`는 웹 빌드 → `cap sync android` → `.\gradlew.bat assembleDebug` 순서로 돈다. 결과물은 `android\app\build\outputs\apk\debug\app-debug.apk`(약 8MB)다. 2026-12-06에 이 명령으로 만들었다. 처음 빌드는 Gradle과 안드로이드 라이브러리를 받느라 4~5분, 그다음은 몇 초 걸린다.

Gradle만 다시 돌릴 때는 `android` 폴더에서 `.\gradlew.bat assembleDebug`처럼 앞에 `.\`를 붙인다. 이 PC의 Claude 실행 환경은 `NoDefaultCurrentDirectoryInExePath=1`이라 `gradlew`만 쓰면 cmd가 찾지 못한다.

에뮬레이터 켜기(창 있음):

```powershell
& "$env:ANDROID_HOME\emulator\emulator.exe" -avd Medium_Phone_API_37.0
```

휴대폰에 깔기(개발자 옵션에서 USB 디버깅을 켜고 연결):

```powershell
npm run app:install
```

Android Studio에서 열기:

```powershell
npm run app:open
```

## 남은 일

- 앱 아이콘·시작 화면: 지금은 Capacitor 기본 아이콘이다. `@capacitor/assets`로 `public\icon-512.png`에서 만들 수 있다.
- 서명한 릴리스 빌드(APK·AAB): 서명 키를 만들고 `gradlew bundleRelease`. Play 스토어에 올리려면 개발자 계정이 필요하다.
- 패키지 이름 `io.github.mushpiba.naru`는 임시다. 스토어에 한 번 올리면 바꿀 수 없으니 그 전에 정한다.
- 화면 위아래 여백(상태 바·내비게이션 바)과 우즈베크어·아랍어 화면은 실제 휴대폰에서 다시 본다.
