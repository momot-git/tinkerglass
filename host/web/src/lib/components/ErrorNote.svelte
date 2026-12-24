<script lang="ts">
  // One look for every error: a red note with the message, optional actions, scrolled into view
  // when it shows up below the fold.
  import type { Snippet } from "svelte";
  import Icon from "./Icon.svelte";
  import Message from "./Message.svelte";
  import { t } from "#web/i18n.svelte.ts";

  let { text, title, onretry, ondismiss, scroll = false, children }: {
    text: string;
    title?: string;
    onretry?: () => void;
    ondismiss?: () => void;
    scroll?: boolean;
    children?: Snippet;
  } = $props();
  let note = $state<HTMLElement>();
  $effect(() => { if (scroll && text) note?.scrollIntoView({ block: "center", behavior: "smooth" }); });
</script>

<div class="note bad" role="alert" bind:this={note}>
  <Icon name="alert" />
  <strong>{title ?? t("Something went wrong")}</strong>
  <Message {text} />
  {@render children?.()}
  {#if onretry || ondismiss}
    <div class="row">
      {#if onretry}<button onclick={onretry}><Icon name="refresh" size={16} /> {t("Retry")}</button>{/if}
      {#if ondismiss}<button class="link" onclick={ondismiss}>{t("Dismiss")}</button>{/if}
    </div>
  {/if}
</div>
