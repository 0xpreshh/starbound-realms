import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { ContractAddressCopy } from './ContractAddressCopy';

const writeText = vi.fn();

beforeEach(() => {
  writeText.mockReset().mockResolvedValue(undefined);
  Object.defineProperty(navigator, 'clipboard', {
    value: { writeText },
    configurable: true,
  });
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('ContractAddressCopy', () => {
  it('renders nothing when no contract addresses are configured', () => {
    vi.stubEnv('VITE_CONTRACT_GALAXY_MAP', '');
    vi.stubEnv('VITE_CONTRACT_RESOURCES', '');
    vi.stubEnv('VITE_CONTRACT_FLEET', '');
    vi.stubEnv('VITE_CONTRACT_BATTLE', '');

    const { container } = render(<ContractAddressCopy />);

    expect(container).toBeEmptyDOMElement();
  });

  it('shows a copy button for each configured contract', () => {
    vi.stubEnv('VITE_CONTRACT_GALAXY_MAP', 'CGALAXY');
    vi.stubEnv('VITE_CONTRACT_RESOURCES', 'CRESOURCES');
    vi.stubEnv('VITE_CONTRACT_FLEET', 'CFLEET');
    vi.stubEnv('VITE_CONTRACT_BATTLE', 'CBATTLE');

    render(<ContractAddressCopy />);

    expect(screen.getByRole('button', { name: 'Copy Galaxy map contract address' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Copy Resources contract address' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Copy Fleet contract address' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Copy Battle contract address' })).toBeInTheDocument();
  });

  it('copies the address and shows a confirmation', async () => {
    vi.stubEnv('VITE_CONTRACT_FLEET', 'CFLEET');

    render(<ContractAddressCopy />);
    fireEvent.click(screen.getByRole('button', { name: 'Copy Fleet contract address' }));

    expect(writeText).toHaveBeenCalledWith('CFLEET');
    expect(await screen.findByText('Copied Fleet')).toBeInTheDocument();
  });
});
