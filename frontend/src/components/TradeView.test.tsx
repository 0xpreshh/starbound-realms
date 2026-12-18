import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { TradeClient } from '@starbound-realms/sdk';
import { TradeView } from './TradeView';
import { NotificationProvider } from './Notifications';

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
    render(<NotificationProvider><TradeView walletAddress="GABC" backendUrl="http://localhost" /></NotificationProvider>);

    expect(screen.getByTestId('trade-view-skeleton')).toBeInTheDocument();
  });

  it('shows empty state and toast on offer creation', async () => {
    vi.mocked(TradeClient).mockImplementation(() => ({ listOffers: vi.fn().mockResolvedValue([]), createOffer: vi.fn().mockResolvedValue(undefined) }) as unknown as TradeClient);
    render(<NotificationProvider><TradeView walletAddress="GABC" backendUrl="http://localhost" /></NotificationProvider>);
    expect(await screen.findByTestId('trade-empty-state')).toBeInTheDocument();
    fireEvent.change(screen.getByPlaceholderText('e.g. 100'), { target: { value: '10' } });
    fireEvent.change(screen.getByPlaceholderText('e.g. 50'), { target: { value: '5' } });
    fireEvent.click(screen.getByRole('button', { name: /post offer/i }));
    expect(await screen.findByText('Trade offer posted')).toBeInTheDocument();
  });
});
