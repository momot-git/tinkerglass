<script lang="ts">
  // The goggles run a tinkerglass whose control protocol is older than this app's: nothing else
  // is offered until it is updated (over ADB, which every version keeps on).
  import { goto } from "$app/navigation";
  import { resolve } from "$app/paths";
  import { app } from "#web/app.svelte.ts";
  import Icon from "./Icon.svelte";
  import { t } from "#web/i18n.svelte.ts";

  // installed mods are updated from a reviewed marketplace plan, as on the overview
  const update = () => {
    if ((app.status?.mods ?? []).some((m) => m.kind !== "core")) {
      app.screen = "marketplace";
      void goto(resolve("/app/install"));
    } else void app.install(app.update?.selection ?? app.selection(), { ram: false });
  };
</script>

<div class="note warn">
  <Icon name="alert" />
  <strong>{t("Update the goggles first")}</strong>
  <span>{t("They run tinkerglass {version}, which this app can't manage any more. The update installs {target} with the same mods; your settings{start} stay as they are.", {
    version: app.outdated?.version || app.status?.version || "",
    target: app.bundle?.meta.version ?? t("the current version"),
    start: app.bootState === "on" ? t(" and start at power-on") : "",
  })}</span>
  <div><button class="primary" onclick={update} disabled={!!app.busy || !app.bundle}><Icon name="download" size={18} /> {t("Update")}</button></div>
</div>
