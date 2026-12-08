import { LatestRequest } from './latest-request';

describe('LatestRequest', () => {
  it('start() aborts and invalidates the previous ticket', () => {
    const request = new LatestRequest();
    const first = request.start();
    const second = request.start();

    expect(first.signal.aborted).toBe(true);
    expect(first.isCurrent()).toBe(false);
    expect(second.isCurrent()).toBe(true);
  });

  it('join() shares the current generation and dies with it', () => {
    const request = new LatestRequest();
    const main = request.start();
    const joined = request.join();

    expect(joined.signal).toBe(main.signal);
    expect(joined.isCurrent()).toBe(true);

    request.start();
    expect(joined.isCurrent()).toBe(false);
  });

  it('cancel() invalidates without starting a new request', () => {
    const request = new LatestRequest();
    const ticket = request.start();
    request.cancel();

    expect(ticket.signal.aborted).toBe(true);
    expect(ticket.isCurrent()).toBe(false);
  });
});
