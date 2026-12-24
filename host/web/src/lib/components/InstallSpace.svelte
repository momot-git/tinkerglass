<script lang="ts">
  import { app } from "#web/app.svelte.ts";
  import { backendOf } from "#core/backend.ts";
  import { makePlan, type Plan } from "#core/plan.ts";
  import { formatKb, storageEstimate, type Disk } from "#core/sysinfo.ts";
  import { t } from "#web/i18n.svelte.ts";

  let { plan, mods }: { plan?: Plan; mods?: string[] } = $props();
  let disks = $state<Disk[]>([]);
  let bytes = $state<{ vendor: number; data: number } | null>(null);
  let failed = $state(false);
  const rows = $derived(bytes ? storageEstimate(bytes, disks) : []);

  // Changing the selection only recalculates the plan, never the device readings.
  $effect(() => {
    const goggles = app.g;
    disks = [];
    if (!goggles) return;
    let active = true;
    goggles.systemInfo().then((info) => { if (active) disks = info.disks; }, () => {});
    return () => { active = false; };
  });

  $effect(() => {
    const fw = app.fw, bundle = app.bundle;
    if (!fw) { bytes = null; return; }
    const selected = plan ? Promise.resolve(plan)
      : bundle && mods ? makePlan(bundle, { mods, bootStart: false }, fw.version, fw.platform) : null;
    if (!selected) { bytes = null; return; }
    let active = true;
    selected.then((p) => backendOf(fw).installBytes(p, fw)).then(
      (result) => { if (active) { bytes = result; failed = false; } },
      () => { if (active) { bytes = null; failed = true; } },
    );
    return () => { active = false; };
  });
</script>

{#if bytes}
  <p class="small space">
    {t("Install size")} <strong>{formatKb(Math.ceil((bytes.vendor + bytes.data) / 1024))}</strong>
    {#if rows.length === 1}
      {#if rows[0].freeKb !== undefined}<span class="muted">{t("{free} free on the goggles", { free: formatKb(rows[0].freeKb) })}</span>{/if}
    {:else}
      {#each rows as row (row.mount)}
        <span class="muted">{row.freeKb === undefined ? t("{size} on {mount}", { size: formatKb(row.sizeKb), mount: row.mount }) : t("{size} on {mount}, {free} free", { size: formatKb(row.sizeKb), mount: row.mount, free: formatKb(row.freeKb) })}</span>
      {/each}
    {/if}
  </p>
{:else if failed}
  <p class="small muted">{t("Install size unavailable for this selection.")}</p>
{/if}

<style>
  .space { display: flex; flex-wrap: wrap; align-items: baseline; gap: 2px 8px; }
  .space span::before { content: "· "; }
</style>
