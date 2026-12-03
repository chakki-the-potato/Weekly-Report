# 친구와 대결 구현 계획

목업(`docs/mockups/versus.html`, `docs/mockups/photo-sets-settings.html`)에서 정한 규칙을 실제 앱에 넣는다. 4단계로 나누고, 단계마다 따로 커밋하고 배포할 수 있게 한다.

## 1. 목표

- 친구와 링크나 6자리 코드로 1:1 실시간 대결을 한다.
- 공격 과일을 합치면 상대 판에 방해 블록이 떨어진다. 먼저 넘치는 사람이 진다.
- 한 사람이 화면을 바꾸거나 연결이 끊기면 둘 다 멈춘다. 상대에게는 "상사가 왔습니다"가 보인다.
- 사진은 브라우저에 여러 묶음으로 저장한다. 대결에서는 둘이 고른 사진을 합쳐 같이 쓴다.

## 2. 단계별 작업

### 1단계. 게임 규칙 (공격 과일, 방해 블록)

서버 없이 혼자서도 돌아가는 순수 규칙부터 만든다.

| 파일 | 상태 | 변경 |
|---|---|---|
| `src/game/blob.ts` | 책임 분리됨 | `kind: 'fruit' \| 'junk'`, `attack: boolean` 필드 추가 |
| `src/game/attack-rate.ts` | 새 파일 | 경과 시간으로 공격 과일 확률 계산. 10%에서 1분마다 올라 25%까지. 숫자 하나로 조절 |
| `src/game/junk.ts` | 새 파일 | 방해 블록 만들기, 옆에서 합치기가 나면 한 단계 작게, 1단계면 제거 |
| `src/game/merge.ts` | 책임 분리됨 | 방해 블록은 합치기 대상에서 빼기 |
| `src/game/game.ts` | 시뮬레이션 전담 (monolith 아님) | 연결만 추가. 큐 생성 때 공격 여부 결정, 합치기 때 `attacked(level)` 알림과 `junk.ts` 호출, 외부에서 `dropJunk(level)` 받기 |
| `src/render/junk-painter.ts` | 새 파일 | 회색 빗금 원과 숫자 |
| `src/render/attack-badge.ts` | 새 파일 | 빨간 화살표 배지 |
| `src/render/piece-painter.ts` | 책임 분리됨 | `kind`, `attack`에 따라 위 두 painter 호출 |

혼자 하기 모드에서는 공격 확률을 0으로 넘겨서 지금과 똑같이 동작한다.

→ 검증: `tests/game.test.ts`에 공격 과일 합치기 시 알림이 오는지, 방해 블록이 합쳐지지 않는지, 옆 합치기로 작아지다 사라지는지 테스트 추가. `npm test`, `npm run typecheck` 통과. 혼자 하기 화면이 그대로인지 브라우저로 확인.

### 2단계. 사진 묶음 (브라우저 저장)

대결과 무관하게 먼저 배포할 수 있다.

| 파일 | 상태 | 변경 |
|---|---|---|
| `src/settings/photo-set-store.ts` | 새 파일 | IndexedDB에 묶음 목록 저장 (id, 이름, 사진들). 지금 `settings.photos`가 있으면 첫 실행 때 "내 사진" 묶음으로 옮김 |
| `src/settings/settings-store.ts` | 책임 분리됨 | `photos` 대신 `activeSetId`만 저장 |
| `src/ui/set-scroller.ts` | 새 파일 | 묶음 칩 가로 스크롤, 화살표, 가장자리 흐림. 설정과 대결 준비 화면이 같이 씀 |
| `src/ui/photo-set-editor.ts` | 새 파일 | 묶음 추가, 이름 바꾸기, 지우기, 사진 넣기/빼기 |
| `src/ui/settings-screen.ts` | 조립 위주 | 위 editor를 붙이는 연결만 |
| `src/ui/app.ts` | 조립 전담 | 게임 시작 때 고른 묶음의 사진을 불러오도록 연결만 |
| `index.html`, `src/style.css`, `src/i18n/messages-*.ts` | | 마크업, 스타일, 문구 |

→ 검증: `tests/photo-set-store.test.ts`로 옛 설정이 "내 사진"으로 옮겨지는지 확인 (fake-indexeddb가 없으니 옮기기 변환 함수만 순수 함수로 테스트). 브라우저에서 묶음 만들기, 이름 바꾸기, 새로고침 후 유지, 혼자 하기에 고른 묶음 사진이 나오는지 확인.

### 3단계. 서버 (Cloudflare Durable Object 방)

| 파일 | 상태 | 변경 |
|---|---|---|
| `src/versus/protocol.ts` | 새 파일 | 서버와 앱이 같이 쓰는 메시지 타입. 워커 tsconfig에 이 파일만 include 추가 |
| `worker/versus-room.ts` | 새 파일 | Durable Object 클래스. Hibernation API로 웹소켓 받기, 메시지 전달, 둘 다 30분 비면 alarm으로 정리 |
| `worker/versus-room-state.ts` | 새 파일 | 방 상태 변화 순수 함수 (입장, 준비, 시작, 멈춤, 재개, 끝, 한 판 더, 나가기) |
| `worker/versus-route.ts` | 새 파일 | `POST /api/versus/rooms`로 코드 만들기, `GET /api/versus/rooms/:code`로 웹소켓 연결 |
| `worker/index.ts` | 라우팅 전담 | `/api/versus/` 경로 연결과 DO 클래스 export만 |
| `worker/runtime.d.ts` | | `VERSUS_ROOM` 바인딩 타입 |
| `wrangler.jsonc` | | `durable_objects` 바인딩, `migrations`에 `new_sqlite_classes` |

규칙.
- 코드는 헷갈리는 글자(0, O, 1, I)를 뺀 6자리. 방 하나에 2명까지. 두 번째 사람이 들어오면 코드는 더 못 씀.
- 각 사람은 브라우저에 `playerId`를 저장해서 다시 들어오면 자기 자리로 돌아간다.
- 둘 다 준비하면 서버가 시작 시각과 사진 배치용 seed를 보낸다.
- 웹소켓이 끊기면 서버가 상대에게 멈춤을 보낸다. 다시 붙으면 3초 뒤 재개.
- 판 상태는 앱이 바뀔 때만, 초당 최대 5번 보낸다. 서버는 그대로 전달만 한다.

→ 검증: `tests/versus-room-state.test.ts`로 입장, 3번째 사람 거절, 준비 후 시작, 끊김 시 멈춤, 30분 정리를 테스트. `npx wrangler dev`로 로컬 실행 후 `websocat` 대신 브라우저 콘솔 두 개로 메시지가 오가는지 확인.

### 4단계. 대결 화면

| 파일 | 상태 | 변경 |
|---|---|---|
| `src/versus/connection.ts` | 새 파일 | 웹소켓 연결, 끊기면 자동 재연결 (최대 3회 간격을 늘려 재시도, 이후 계속 기다림 화면) |
| `src/versus/session.ts` | 새 파일 | 대결 상태 흐름 (대기, 준비, 카운트다운, 진행, 멈춤, 끝) |
| `src/versus/board-snapshot.ts` | 새 파일 | 판을 작은 숫자 배열로 바꾸고 되돌리기 |
| `src/versus/board-sync.ts` | 새 파일 | 바뀔 때만, 초당 5번 이하로 보내기 |
| `src/versus/local-save.ts` | 새 파일 | 내 판을 sessionStorage에 저장, 다시 들어오면 복원 |
| `src/versus/shared-photos.ts` | 새 파일 | 사진을 64×64로 줄여 보내기, 둘의 사진을 번갈아 합쳐 최대 12장, seed로 숫자 배치 |
| `src/game/game.ts` | | 저장된 판에서 다시 시작하는 `Game.restore(snapshot)` 추가 |
| `src/ui/versus-lobby.ts` | 새 파일 | 방 만들기, 코드 입력, 이름, 사진 고르기 (최대 6장), 사진 추가, 사진 찍기 |
| `src/ui/versus-screen.ts` | 새 파일 | 내 판과 상대 판 조립, 카운트다운, 이김/짐, 한 판 더, 나가기 |
| `src/ui/versus-pause.ts` | 새 파일 | "상사가 왔습니다"와 기다린 시간 |
| `src/ui/app.ts` | 조립 전담 | `versus` 화면 추가, 시작 화면 버튼과 `?room=코드` 링크 연결. 숨기기 모드에서 대결 중이면 멈춤을 보내고 보고서 문서 화면을 전체로 보여주는 연결만 |
| `index.html`, `src/style.css`, `src/i18n/messages-*.ts` | | 마크업, 스타일, 문구 |

화면을 바꾸는 신호는 숨기기 모드(스페이스, 탭)와 `visibilitychange`(탭 전환, 앱 전환) 둘 다 쓴다. 대결 점수는 순위표에 올리지 않는다.

→ 검증: `tests/board-snapshot.test.ts`, `tests/shared-photos.test.ts`(합치기 순서와 seed 배치가 두 쪽에서 같은지). `npx wrangler dev`와 브라우저 창 두 개로 아래를 직접 확인.
1. 링크로 입장, 코드로 입장, 3번째 사람 거절
2. 사진 고르기가 상대 이름 옆에 보이고 두 판에 같은 사진이 나옴
3. 공격 과일 합치기로 상대 판에 방해 블록이 떨어짐
4. 탭 전환 시 상대에 "상사가 왔습니다", 나는 보고서 화면
5. 한쪽 창을 닫았다 다시 열면 판이 복원되고 3초 뒤 재개
6. 넘치면 이김/짐, 한 판 더, 나가기
7. 폰 크기(390px)에서 스크롤 없이 한 화면

## 3. 가정 (확인 필요)

- 사진은 64×64 JPEG로 줄여 보낸다. 12장이면 약 40KB다.
- 로컬 실험용으로 `npx wrangler`를 그때그때 받아 쓴다. devDependency로 추가하려면 따로 승인을 받는다.
- 1단계와 2단계는 대결 없이 먼저 배포해도 된다.

## 4. 범위 밖

- 친구 아닌 사람과 자동 매칭, 3명 이상 대결, 대결 기록 저장, 기기 사이 사진 묶음 동기화.
