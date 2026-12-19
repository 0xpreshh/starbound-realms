/**
 * Network indicator badge (#135).
 *
 * Shows a persistent badge in the header indicating whether the player
 * is connected to Testnet or Mainnet.
 */

import { useState, useEffect } from 'react';
import { StarboundClient } from '@starbound-realms/sdk';
import { getConfiguredNetworkLabel } from '../lib/starboundClient';
import { ContractAddressCopy } from './ContractAddressCopy';

interface NetworkIndicatorProps {
  client: StarboundClient | null;
}

export function NetworkIndicator({ client }: NetworkIndicatorProps) {
  const [networkInfo, setNetworkInfo] = useState<{
    network: string;
  } | null>(null);

  useEffect(() => {
    if (client) {
      const info = client.getNetworkInfo();
      setNetworkInfo(info);
    }
  }, [client]);

  if (!networkInfo) {
    return null;
  }

  const isTestnet = networkInfo.network === 'testnet';
  const isMainnet = networkInfo.network === 'mainnet';

  const configured = getConfiguredNetworkLabel().toLowerCase();
  const expected = configured === 'mainnet' || configured === 'testnet' ? configured : null;
  const isUnexpected = expected !== null && networkInfo.network.toLowerCase() !== expected;

  return (
    <>
      {isUnexpected && (
        <div
          data-testid="network-warning"
          role="alert"
          className="rounded-md border border-red-300 bg-red-50 px-3 py-1 text-xs font-semibold text-red-800"
        >
          Wrong network: wallet is on {networkInfo.network}, but this app is configured for {expected}.
        </div>
      )}
      <div
      data-testid="network-indicator"
      className={`
        inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold
        ${isTestnet
          ? 'bg-amber-100 text-amber-800 border border-amber-200'
          : isMainnet
            ? 'bg-green-100 text-green-800 border border-green-200'
            : 'bg-gray-100 text-gray-800 border border-gray-200'
        }
      `}
    >
      <span
        className={`w-2 h-2 rounded-full ${
          isTestnet
            ? 'bg-amber-500'
            : isMainnet
              ? 'bg-green-500'
              : 'bg-gray-500'
        }`}
      />
      {isTestnet ? 'Testnet' : isMainnet ? 'Mainnet' : 'Unknown'}
      </div>
      <ContractAddressCopy />
    </>
  );
}

export default NetworkIndicator;
