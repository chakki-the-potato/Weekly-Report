import { normalizeNickname } from '../leaderboard/score-api';
import { requireElement } from './dom';

export class NicknameForm {
  private readonly form: HTMLFormElement = requireElement('game-over-nickname', HTMLFormElement);
  private readonly input: HTMLInputElement = requireElement('game-over-nickname-input', HTMLInputElement);

  constructor(submitted: (nickname: string) => void) {
    this.form.addEventListener('submit', (event: SubmitEvent) => {
      event.preventDefault();
      const nickname = normalizeNickname(this.input.value);
      if (nickname === '') {
        this.input.focus();
        return;
      }
      submitted(nickname);
    });
  }

  show(nickname: string): void {
    this.input.value = nickname;
    this.form.hidden = false;
  }

  askAgain(nickname: string): void {
    this.show(nickname);
    this.input.focus();
  }

  hide(): void {
    this.form.hidden = true;
  }
}
