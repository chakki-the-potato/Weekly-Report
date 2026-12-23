import { describe, expect, it } from 'vitest';
import { readRoomCode, roomUrl, withoutRoom } from '../src/versus/room-link';
import { roomPreview } from '../worker/room-preview';

describe('room link', () => {
  it('carries the code and the sender language', () => {
    expect(roomUrl('https://weekmemo.com', 'ABC234', 'ko')).toBe('https://weekmemo.com/?room=ABC234&l=ko');
  });

  it('reads the code however it was typed and leaves other links alone', () => {
    expect(readRoomCode('?room=abc%20234&l=ko')).toBe('ABC234');
    expect(readRoomCode('?s=1200&l=ko')).toBeNull();
  });

  it('drops only the room parts of the address', () => {
    expect(withoutRoom('?room=ABC234&l=ko')).toBe('');
    expect(withoutRoom('?utm_source=kakao&room=ABC234&l=ko')).toBe('?utm_source=kakao');
  });
});

describe('room preview', () => {
  it('introduces the invite in the sender language', () => {
    expect(roomPreview('?room=ABC234&l=ko')).toEqual({
      title: '친구가 대결을 신청했습니다 | 주간보고서인 척하는 합치기 게임',
      description: '링크를 누르면 바로 대결 방으로 들어갑니다. 초대 코드 ABC234',
      image: 'https://weekmemo.com/og.png',
      url: 'https://weekmemo.com/?room=ABC234&l=ko',
    });
    expect(roomPreview('?room=ABC234&l=en')?.description).toContain('Invite code ABC234');
  });

  it('ignores links without a usable code', () => {
    expect(roomPreview('')).toBeNull();
    expect(roomPreview('?room=')).toBeNull();
    expect(roomPreview('?room=<b>hi</b>')).toBeNull();
  });
});
