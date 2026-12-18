# Design proposal: N-of-M multi-sig gate for admin_mint (#357)

Status: **proposal, for discussion in issue #357.** Minimal scope: `mint` only.

## Problem

`mint` in `contracts/resources/src/lib.rs` trusts a single stored `admin`
address. A compromised or malicious admin key can mint an unbounded amount
of any resource with one signature.

## Proposed storage

```rust
// contracts/resources/src/lib.rs
DataKey::MintApprovers,  // Vec<Address>
DataKey::MintThreshold,  // u32
DataKey::NextMintRequestId,  // u64
DataKey::PendingMint(u64),   // MintRequest
```

```rust
pub struct MintRequest {
    pub to: Address,
    pub resource: ResourceType,
    pub amount: i128,
    pub approvers: Vec<Address>,
}
```

## Backward-compatible default

Unset `MintThreshold` is read as `1`, and unset `MintApprovers` is read as
`[admin]`. With that default, `mint`'s existing single-admin behavior is
unchanged.

## Proposed interface

- `configure_mint_approvers(caller, approvers: Vec<Address>, threshold: u32)`
  — admin-only. Panics if `threshold` is 0 or exceeds `approvers.len()`.
- `mint(to, resource, amount)` — unchanged signature. Once
  `MintThreshold > 1`, this panics and directs callers to the flow below,
  since a single `admin` signature can no longer authorize a mint alone.
- `propose_mint(caller, to, resource, amount) -> u64` — caller must be in
  `MintApprovers`. Records caller as the first approval. If the approver
  count already meets the threshold (i.e. `threshold == 1`), mints
  immediately; otherwise stores a `PendingMint` and returns its id.
- `approve_mint(caller, request_id)` — caller must be in `MintApprovers`.
  A caller who already approved this request is a no-op (not double
  counted). Once approvals reach the threshold, mints and clears the
  request.

## Migration notes

Deployments that never call `configure_mint_approvers` keep calling `mint`
exactly as before. Multi-sig only applies once a deployment opts in with
`threshold > 1`.

## Open questions for the issue thread

1. Should approvals expire after some ledger window?
2. Should `propose_mint`/`approve_mint` generalize to other admin actions
   beyond `mint`, or stay mint-specific as implemented here?
