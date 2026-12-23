import { fetchTopScores, ScoreApiError } from '../src/leaderboard/score-api';

/** Reads the leaderboard on a schedule, because the free database is paused after a quiet week. */
export async function keepLeaderboardAwake(): Promise<void> {
  try {
    const rows = await fetchTopScores('all');
    console.log('leaderboard.keepalive', { rows: rows.length });
  } catch (error) {
    if (error instanceof ScoreApiError) {
      console.error('leaderboard.keepalive_failed', {
        operation: error.operation,
        status: error.status,
        body: error.body,
      });
    }
    throw error;
  }
}
