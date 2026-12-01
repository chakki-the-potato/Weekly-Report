<div align="center">

# Weekly-Report

**주간 업무 보고서처럼 보이는 말랑말랑한 합치기 게임.**

[English](README.md) | **한국어**

[![바로 하기](https://img.shields.io/badge/바로_하기-weekmemo.com-1f4e96?style=for-the-badge)](https://weekmemo.com)
[![License: MIT](https://img.shields.io/badge/License-MIT-5b6fd6?style=for-the-badge)](LICENSE)

<a href="https://weekmemo.com">
  <img src="docs/images/ko-demo.gif" alt="보고서 문서 옆에서 과일 합치기 게임을 하다가 키 하나로 막대 차트로 바꾸고, 다시 돌아와 이어서 하는 모습" width="860" />
</a>

</div>

페이지를 열면 평범한 보고서 문서가 보입니다. 게임은 그 옆 작은 칸에 있어서, 얼핏 보면 그냥 업무 화면입니다.

## 키 하나로 숨기기

스페이스바를 누르면 게임이 막대 차트로 바뀝니다. 다시 누르면 하던 자리로 돌아옵니다.

<div align="center">
  <img src="docs/images/ko-chart.png" alt="같은 화면에서 게임 칸이 막대 차트로 바뀐 모습" width="860" />
</div>

## 하는 법

1. 위 칸에 있는 과일 세 개 중 하나를 잡고 원하는 곳으로 옮깁니다.
2. 손을 떼면 떨어집니다. 같은 과일끼리 닿으면 다음 과일로 합쳐집니다.
3. 쌓인 과일이 위쪽 선을 넘으면 끝납니다.
4. 스페이스바나 맨 위 파란 줄을 누르면 게임이 차트로 가려집니다.

## 내 마음대로 꾸미기

게임 이름을 바꾸고, 배경 그림을 넣고, 과일에 내 사진을 넣을 수 있습니다. 전부 내 브라우저에만 저장되고 어디에도 올라가지 않습니다.

<div align="center">
  <img src="docs/images/ko-settings.png" alt="이름, 언어, 배경화면, 사진을 바꾸는 설정 화면" width="860" />
</div>

## 기능

| | |
| --- | --- |
| **말랑한 물리** | 게임 엔진 없이 캔버스에 직접 그렸습니다. |
| **직접 그린 과일 12종** | 블루베리부터 두리안까지. |
| **숨기기 모드** | 키 하나로 게임이 차트로 바뀝니다. |
| **이름 바꾸기** | 게임 이름을 바꾸면 브라우저 탭 이름도 함께 바뀝니다. |
| **내 사진 넣기** | 과일에 내 사진을 넣을 수 있고, 위치를 맞추는 편집기가 들어 있습니다. |
| **한국어와 영어** | 시스템 언어를 따라가고, 설정에서 바꿀 수 있습니다. |
| **내 브라우저에만 저장** | 설정과 최고 점수는 밖으로 나가지 않습니다. |

## 내 컴퓨터에서 실행하기

Node.js가 필요합니다.

```bash
npm install
```

```bash
npm run dev
```

| 명령어 | 하는 일 |
| --- | --- |
| `npm run build` | 타입 검사 후 `dist/`에 빌드 |
| `npm run preview` | 빌드한 파일을 띄워 보기 |
| `npm test` | 테스트 실행 |
| `npm run typecheck` | 타입 검사만 |

## 폴더 구조

```
src/
  game/      규칙: 게임판, 합치기, 단계, 사진 배정
  physics/   말랑한 물리 계산
  render/    과일과 효과를 캔버스에 그리기
  input/     마우스와 터치 입력
  i18n/      언어 감지와 한국어·영어 문구
  settings/  저장되는 설정과 사진 파일
  ui/        화면: 시작, 게임, 설정, 숨기기 모드
tests/       게임 규칙 테스트
```

## 기술

TypeScript, Vite, Vitest를 씁니다. 실행에 필요한 외부 라이브러리는 없습니다. 사이트는 Cloudflare Workers에서 정적 파일로 제공됩니다.

## 라이선스

[MIT](LICENSE)
