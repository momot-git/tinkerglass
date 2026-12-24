<script lang="ts">
  import Icon from "./Icon.svelte";
  import VerifiedBadge from "./VerifiedBadge.svelte";
  import { isTrusted, TRUST_POLICY, type ModTrust } from "#core/mod/trust.ts";
  import { t } from "#web/i18n.svelte.ts";
  let { stars = null, downloads = null, attestations = null, trust }: {
    stars?: number | null; downloads?: number | null; attestations?: number | null; trust?: ModTrust;
  } = $props();
  const trusted = $derived(!!trust && isTrusted(trust));
  const reason = $derived(trust ? trustReasonText(trust, attestations) : t("Build attestations (not verified here)"));
  function trustReasonText(value: ModTrust, count: number | null): string {
    if (isTrusted(value)) {
      const reasons: string[] = [];
      if (value.org) reasons.push(t("built by GitHub Actions in the {org} organization", { org: TRUST_POLICY.org }));
      if (value.maintainer) reasons.push(t("attested by a tinkerglass maintainer"));
      return t("Trusted: {reasons}", { reasons: reasons.join(t("; ")) });
    }
    const found = count ? t(count === 1 ? "{n} attestation, but none" : "{n} attestations, but none", { n: count }) : t("no attestation");
    const built = value.provenance ? t("; it was built by GitHub Actions from its own repository") : "";
    return t("Not trusted: {found} from the {org} organization or a tinkerglass maintainer{built}", { found, org: TRUST_POLICY.org, built });
  }
</script>

{#if stars !== null}
  <span class="stat" role="img" aria-label={t(stars === 1 ? "{n} star" : "{n} stars", { n: stars })} title={t("GitHub stars")}>
    <span class="star"><Icon name="star" size={14} /></span>{stars}
  </span>
{/if}
{#if downloads !== null}
  <span class="stat" role="img" aria-label={t(downloads === 1 ? "{n} download served by this marketplace" : "{n} downloads served by this marketplace", { n: downloads })} title={t("Downloads served by this marketplace")}>
    <Icon name="download" size={14} />{downloads}
  </span>
{/if}
{#if attestations !== null}
  <span class="stat" role="img" aria-label={t(attestations === 1 ? "{n} attestation. {reason}" : "{n} attestations. {reason}", { n: attestations, reason })} title={reason}>
    <span class="trust" class:ok={trusted}><VerifiedBadge size={16} /></span>{attestations}
  </span>
{/if}

<style>
  .stat { display: inline-flex; align-items: center; gap: 4px; padding: 4px 9px; border-radius: 6px;
    background: var(--surface-2); color: var(--muted); font-size: 12px; font-weight: 600; }
  .trust { display: inline-flex; color: var(--muted); }
  .trust.ok { color: var(--ok); }
  .star { display: inline-flex; color: var(--star); }
</style>
