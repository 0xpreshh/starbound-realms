import { useState } from 'react';

interface ContractEntry {
  label: string;
  address: string;
}

/** Reads the configured contract addresses from Vite's env vars, skipping unset ones. */
export function getConfiguredContracts(): ContractEntry[] {
  const candidates: { label: string; address: string | undefined }[] = [
    { label: 'Galaxy map', address: import.meta.env.VITE_CONTRACT_GALAXY_MAP },
    { label: 'Resources', address: import.meta.env.VITE_CONTRACT_RESOURCES },
    { label: 'Fleet', address: import.meta.env.VITE_CONTRACT_FLEET },
    { label: 'Battle', address: import.meta.env.VITE_CONTRACT_BATTLE },
  ];
  return candidates.filter((c): c is ContractEntry => Boolean(c.address));
}

/** Copy-to-clipboard buttons for each configured contract address (#416). */
export function ContractAddressCopy() {
  const [copied, setCopied] = useState<string | null>(null);
  const contracts = getConfiguredContracts();

  if (contracts.length === 0) {
    return null;
  }

  const copy = async (entry: ContractEntry) => {
    try {
      await navigator.clipboard.writeText(entry.address);
      setCopied(entry.label);
    } catch {
      setCopied(null);
    }
  };

  return (
    <div data-testid="contract-address-copy" style={{ display: 'inline-flex', flexWrap: 'wrap', gap: '0.25rem' }}>
      {contracts.map((entry) => (
        <button
          key={entry.label}
          type="button"
          onClick={() => copy(entry)}
          title={entry.address}
          aria-label={`Copy ${entry.label} contract address`}
          className="rounded-md border border-gray-300 px-2 py-0.5 text-xs font-semibold text-gray-700 hover:bg-gray-100"
        >
          {copied === entry.label ? `Copied ${entry.label}` : `Copy ${entry.label}`}
        </button>
      ))}
    </div>
  );
}

export default ContractAddressCopy;
