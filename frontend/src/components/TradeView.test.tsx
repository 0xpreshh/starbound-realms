import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { TradeView } from './TradeView';

vi.mock('../lib/starboundClient', () => ({
  getStarboundClient: vi.fn().mockReturnValue({}),
}));

vi.mock('@starbound-realms/sdk', () => ({
  TradeClient: vi.fn().mockImplementation(() => ({
    listOffers: vi.fn(() => new Promise(() => {})),
  })),
}));

describe('TradeView', () => {
  it('shows a loading skeleton while offers are fetching', () => {
    render(<TradeView walletAddress="GABC" backendUrl="http://localhost" />);

    expect(screen.getByTestId('trade-view-skeleton')).toBeInTheDocument();
  });
});
