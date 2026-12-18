# 작업 인계 기록

Codex와 Claude가 번갈아 쓴다(규칙은 `AGENTS.md`). 새 기록은 맨 위에 더한다.

---

## 2026-12-18 · Claude · 예전 저장소 보관 (기준 6fd359e)

- 예전 저장소 `codex\exnchangestudentmedic`를 `_보관\exnchangestudentmedic_예전작업폴더`로 옮겼다. 원격 주소는 fetch·push 모두 막혀 있다(`DISABLED-archived-use-naru-app`).
- 그 저장소에만 있던 커밋 2개(d90b0fa 심토미 경로, c193172 README 메모)는 옛 위치 기준의 메모라 naru-app에 옮기지 않았다.
- 그 저장소의 디자인 시안 브랜치 5개(`claude/designmd-*`, `claude/unslop-design-6f2a0c`), 미등록 DESIGN.md 4개, `docs/unslop-handoff/`는 지우지 않고 보관 폴더에 그대로 두었다. 워크트리 연결(`git worktree repair`)도 새 위치로 고쳤다.
- 그 저장소에 딸린 바깥 워크트리 `codex\naru-intake`, `~\.codex\worktrees\naru-mobile\exnchangestudentmedic`, Temp의 `naru-map-publish-*`도 보관 저장소를 가리키게 고쳤다. 모두 옛 작업이니 거기서 작업하지 않는다.
- `.claude/launch.json`(프로젝트 폴더)에서 예전 저장소의 개발 서버 설정을 지웠다. 코드는 고치지 않았다.

---

## 2026-12-18 · Codex · 모바일 화면 보완 (기준 f030d10)

- 사용자·학교 설정과 언어 메뉴를 정리했다. 홈의 약 개수, 지도 필터와 결과 수, 학교 탭과 동행 신청, 건강 체크리스트와 진료비 예시의 배치를 수정했다.
- `npm test` 161건과 `npm run build` 통과. 모바일 Chromium에서 16개 언어 설정 화면과 320px 주요 화면 20개씩을 점검했다. 4개 언어와 3개 너비에서 학교 탭 위치, 준비물 저장, 지도 필터 동작을 확인했다. 실기기 재확인과 번역 감수는 남아 있다.
- 12월 18일 정기 갱신은 국립중앙의료원 병·의원 목록 요청에서 중단됐다. 다음 갱신 때 성공 여부와 운영 화면의 자료 기준일을 확인한다. 이전 Pages 게시 실패 3건은 후속 배포가 성공했다.
- 작업과 배포는 `naru-app`만 사용한다. 예전 저장소는 보관 작업 중이며, 그쪽에서 푸시하지 않는다.

---

## 2026-12-18 · Claude · 기준 커밋 f030d10 (Pages 최신)

이 기록부터 인계 규칙을 쓴다. 지금까지 누가 무엇을 했는지 정리했다. 이번에 코드는 고치지 않았다.

**지금 상태**
- `upstream/main` = 로컬 `main` = f030d10 (12-16 09:40). Pages에 올라간 것이 최신이다.
- **Codex의 커밋 안 된 작업이 이 폴더에 남아 있다(12-16 10:33~10:35).** 언어 선택을 `LanguageMenu`(새 파일)로 바꾸는 작업, `App.tsx`, `Welcome.tsx`, `Me.tsx`, `style.css`, 16개 언어 메시지. Codex가 마무리해서 커밋하기 전에는 아무도 이 폴더에서 작업하지 않는다.

**지금까지 한 일**
- Claude, 12-06 ~ 12-07 (5869e69 ~ f8a467e): Capacitor 감싸기, 홈 개편, 4탭, 지금 갈 수 있는 곳, 증상 카드·의원 단계 화면의 흐름 틀(`components/Flow.tsx`), 화면·탭 전환(`lib/motion.ts`), 바텀시트(`components/BottomSheet.tsx`), 홈 인사·알림·이어서 하기 카드, 알레르기 카드(`pages/Allergy.tsx`), 한국 첫 건강 준비(`pages/Arrival.tsx`). 알레르기와 건강보험 내용은 조사한 뒤 별도로 반박 검토를 거쳤다.
- Codex, 12-07 ~ 12-16 (82b0d1d ~ f030d10, 커밋 11개): 모바일 탭·커뮤니티 다듬기, 버디 게시판, 의원 화면 단순화, 보험 프로필·청구 안내, 진료과별 병원 거르기, 탭바 고정, 디자인 갱신, 빠른 증상 카드, 증상 카드 → 진료과 지도, 진료시간 매일 갱신(NEMC, Pages 워크플로 매일 04:24), UX 검토 반영(`docs/ux-review-2026-12-16.md`). Claude의 홈·증상 카드·스타일을 많이 고쳤다.

**안 끝난 일**
- 한국어 외 15개 언어 번역: 원어민 확인 필요.
- 의료 내용(알레르기 카드, 첫 건강 준비): 의료진 검토 전.
- 기존 건강보험 칼럼의 033-811-2001 표기: NHIS 페이지마다 "해외에서 걸 때"와 "중국어 상담"으로 다르게 적혀 있다.

**다음 사람이 알아야 할 것**
- 예전 폴더 `..\codex\exnchangestudentmedic`이 아직 같은 GitHub 저장소로 푸시할 수 있다. 그 폴더의 커밋(c193172)은 지금 기록에 없으니 거기서 푸시하면 안 된다.
- Codex 워크트리 `~\.codex\worktrees\naru-mobile-current\naru-app`(브랜치 `codex/mobile-ui-refresh`)는 12-08(55c183a)에 멈춰 있다. 이미 main에 합쳐졌으니 거기서 이어서 작업하지 않는다.
