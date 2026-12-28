<script lang="ts">
  // Copy or download the support report (every log, whole, as JSON): on the Logs tab, the
  // progress view and the error box, so a failing step can be reported from where it failed.
  import { app } from "#web/app.svelte.ts";
  import { t } from "#web/i18n.svelte.ts";
  import Icon from "./Icon.svelte";

  let copied = $state(false);
  async function copy() {
    try { await navigator.clipboard.writeText(await app.report()); copied = true; setTimeout(() => (copied = false), 2000); }
    catch { app.error = t("copy failed; use Download instead"); }
  }
  async function download() {
    try {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([await app.report()], { type: "application/json" }));
      a.download = `tinkerglass-report-${Date.now()}.json`;
      a.click();
      URL.revokeObjectURL(a.href);
    } catch (e) { app.error = t("report: {error}", { error: e instanceof Error ? e.message : String(e) }); }
  }
</script>

<span class="row report">
  <button class="small" onclick={copy}><Icon name={copied ? "check" : "copy"} size={16} /> {copied ? t("Copied") : t("Copy report")}</button>
  <button class="small" onclick={download}><Icon name="download" size={16} /> {t("Download report")}</button>
</span>

<style>
  .report { gap: 8px; }
</style>
