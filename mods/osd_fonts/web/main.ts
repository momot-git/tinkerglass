import { mount } from "svelte";
import { connectPanel } from "#tg/panel";
import Panel from "./Panel.svelte";
import "#tg/panel.css";
import { t } from "./text.ts";

const target = document.getElementById("app");
if (!target) throw new Error(t("panel root missing"));
connectPanel().then((client) => mount(Panel, { target, props: { client } }), (error) => {
  target.textContent = t("Panel failed: {error}", { error: error instanceof Error ? error.message : String(error) });
});
