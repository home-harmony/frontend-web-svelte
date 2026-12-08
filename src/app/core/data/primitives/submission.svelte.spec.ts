import { ApiHttpError } from '../../http/models/api-http-error';
import { Submission } from './submission.svelte';

describe('Submission', () => {
  it('tracks pending and returns the value on success', async () => {
    const submission = new Submission();
    const promise = submission.run(async () => 42);

    expect(submission.pending).toBe(true);
    await expect(promise).resolves.toEqual({ ok: true, value: 42 });
    expect(submission.pending).toBe(false);
    expect(submission.error).toBeNull();
  });

  it('exposes a UiError on failure', async () => {
    const submission = new Submission();
    const result = await submission.run(() =>
      Promise.reject(
        new ApiHttpError({ status: 409, code: 'X', localizedMessage: 'x', problem: null }),
      ),
    );

    expect(result).toEqual({ ok: false });
    expect(submission.error?.status).toBe(409);
  });

  it('ignores re-entrant runs while pending (double submit)', async () => {
    const submission = new Submission();
    const task = vi.fn(async () => 'saved');

    const first = submission.run(task);
    const second = await submission.run(task);

    expect(second).toEqual({ ok: false });
    await first;
    expect(task).toHaveBeenCalledTimes(1);
  });
});
