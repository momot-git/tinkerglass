<script lang="ts">
  import { i18n, t, toggleLocale } from "#web/i18n.svelte.ts";
</script>

<button
  type="button"
  class="lang-btn ghost"
  onclick={toggleLocale}
  aria-label={i18n.locale === "zh" ? t("Switch to English") : t("切换到中文")}
  title={i18n.locale === "zh" ? t("Switch to English") : t("切换到中文")}
>{i18n.locale === "zh" ? "EN" : "中文"}</button>

<style>
  .lang-btn { font-weight: 600; letter-spacing: 0.02em; }
</style>
