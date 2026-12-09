import { render, screen, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import type { Permission, Role } from '@app/core/context/models/rbac';
import type { UserFamilySummaryDto } from '@app/core/context/models/workspace-dto';
import { workspace } from '@app/core/context/stores/workspace.svelte';
import { defaultPermissionsForRole } from '@app/core/context/utils/rbac';
import { ApiHttpError } from '@app/core/http/models/api-http-error';
import { api } from '@app/core/http/services/api-client';
import { i18n } from '@app/core/i18n/services/i18n.svelte';
import type { AccountResponse } from '../models/accounts-dto';
import AccountsPortfolio from './AccountsPortfolio.svelte';

// Only the HTTP boundary is faked; stores, i18n, policies and components run for real.
vi.mock('@app/core/http/services/api-client', () => ({
  api: { get: vi.fn(), post: vi.fn(), put: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}));

const FAMILY = 'aaaaaaaa-0000-4000-8000-000000000001';
const ME = 'm-me';
const get = vi.mocked(api.get);

function family(
  role: Role,
  permissions: readonly Permission[] = defaultPermissionsForRole(role),
): UserFamilySummaryDto {
  return {
    family: { id: FAMILY, name: 'Test Family', home_currency: 'MDL' },
    membership: { member_id: ME, role, permissions, display_name: 'Me' },
  };
}

function account(id: string, overrides: Partial<AccountResponse> = {}): AccountResponse {
  return {
    id,
    family_id: FAMILY,
    owner_member_id: ME,
    name: `Account ${id}`,
    kind: 'debit_card',
    currency: 'MDL',
    opening_balance: { amount: '0.00', currency: 'MDL' },
    current_balance: { amount: '10.00', currency: 'MDL' },
    credit_limit: null,
    last_four: null,
    bank_name: null,
    color: null,
    included_in_budget: true,
    created_at: '2026-01-01T00:00:00Z',
    deleted_at: null,
    ...overrides,
  };
}

async function mountAs(fam: UserFamilySummaryDto, accounts: AccountResponse[] | Error) {
  get.mockImplementation(async (path: string) => {
    if (path === '/profile/families') return { items: [fam] };
    if (path.endsWith('/members'))
      return { items: [{ id: ME, display_name: 'Me', role: fam.membership.role }] };
    if (path === '/accounts') {
      if (accounts instanceof Error) throw accounts;
      return { items: accounts };
    }
    throw new Error(`unexpected GET ${path}`);
  });
  workspace.reset();
  await workspace.loadFamilies(true);
  return render(AccountsPortfolio);
}

describe('AccountsPortfolio', () => {
  beforeEach(() => {
    get.mockReset();
    i18n.setLocale('en');
  });

  it('renders the Owner portfolio with manage actions and filters by kind', async () => {
    await mountAs(family('owner'), [
      account('1', {
        kind: 'credit_card',
        credit_limit: { amount: '1000.00', currency: 'MDL' },
        current_balance: { amount: '-250.00', currency: 'MDL' },
      }),
      account('2', { kind: 'cash', owner_member_id: 'someone-else' }),
    ]);

    expect(await screen.findByText('Account 1')).toBeInTheDocument();
    expect(screen.getByTestId('add-account-btn')).toBeInTheDocument();
    expect(screen.getByText('25% ·', { exact: false })).toBeInTheDocument();
    // Owner override: can manage accounts owned by other members.
    expect(document.querySelector('[data-edit-account-id="2"]')).not.toBeNull();

    await userEvent.click(document.querySelector('[data-kind-filter="cash"]')!);
    expect(screen.queryByText('Account 1')).toBeNull();
    expect(screen.getByText('Account 2')).toBeInTheDocument();
  });

  it('shows the scoped notice for Child and only offers actions on own accounts', async () => {
    await mountAs(family('child'), [
      account('own'),
      account('foreign', { owner_member_id: 'other' }),
    ]);

    expect(await screen.findByTestId('accounts-scoped-notice')).toBeInTheDocument();
    expect(document.querySelector('[data-edit-account-id="own"]')).not.toBeNull();
    expect(document.querySelector('[data-edit-account-id="foreign"]')).toBeNull();
  });

  it('shows the restricted card for a Guest without account permissions (no /accounts call)', async () => {
    await mountAs(family('guest', []), []);

    expect(await screen.findByTestId('accounts-restricted-card')).toBeInTheDocument();
    expect(get).not.toHaveBeenCalledWith('/accounts', expect.anything());
  });

  it('evicts the family and shows the family-deleted card on 410 FAMILY_DELETED', async () => {
    const gone = new ApiHttpError({
      status: 410,
      code: 'FAMILY_DELETED',
      localizedMessage: 'gone',
      problem: null,
    });
    await mountAs(family('owner'), gone);

    const card = await screen.findByTestId('family-deleted-card');
    expect(within(card).getByText('FAMILY_DELETED')).toBeInTheDocument();
    expect(workspace.families).toEqual([]);
  });

  it('re-requests with include_deleted when "Show deleted" is toggled', async () => {
    await mountAs(family('owner'), [account('1')]);
    await screen.findByText('Account 1');

    await userEvent.click(screen.getByTestId('include-deleted-switch'));
    await vi.waitFor(() =>
      expect(get).toHaveBeenCalledWith(
        '/accounts',
        expect.objectContaining({ query: { include_deleted: 'true' } }),
      ),
    );
  });

  it('shows a localized error alert when the list fails (no raw detail)', async () => {
    const boom = new ApiHttpError({
      status: 500,
      code: 'INTERNAL_ERROR',
      localizedMessage: 'ignored',
      problem: {
        type: 'about:blank',
        title: 'Internal',
        status: 500,
        code: 'INTERNAL_ERROR',
        detail: 'stack trace leak',
      },
    });
    await mountAs(family('owner'), boom);

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).not.toContain('stack trace leak');
    expect(screen.queryByTestId('accounts-empty-state')).toBeNull();
  });
});
