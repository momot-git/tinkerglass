<script lang="ts">
  // The health of a running Screen Cast: state, rates, frame sizes, drops, latency, and what the
  // bridge on the goggles counts. Drawn from a Snapshot (health.ts); the panel refreshes it.
  import { PIXFMT } from "./wire.ts";
  import { t } from "#web/i18n.svelte.ts";
  import type { Snapshot } from "./health.ts";

  let { snap }: { snap: Snapshot } = $props();

  const kb = (n: number) => `${(n / 1024).toFixed(n < 10240 ? 1 : 0)} KB`;
  const ms = (n: number | null | undefined) => (n == null ? "–" : `${n.toFixed(0)} ms`);
  const tone = $derived({ connecting: "accent", waiting: "warn", live: "ok", stalled: "bad", ended: "idle" }[snap.state]);
  const n = $derived(snap.now);
  const b = $derived(snap.bridge);

  function path(v: number[], max: number): string {
    if (v.length < 2) return "";
    const top = Math.max(max, 1e-9);
    return v.map((y, i) => `${((i / (v.length - 1)) * 120).toFixed(1)},${(24 - Math.min(y / top, 1) * 22 - 1).toFixed(1)}`).join(" ");
  }
</script>

<div class="health" aria-label={t("Stream health")}>
  <div class="row">
    <span class="pill {tone}">{t(snap.state)}</span>
    {#if snap.detail}<span class="small muted">{snap.detail}</span>{/if}
    {#if snap.info}
      <span class="small mono muted">{snap.info.w}×{snap.info.h}{snap.info.pixfmt === PIXFMT.H264 ? " H.264" : " NV12"}</span>
    {/if}
  </div>
  <dl class="grid small">
    <div><dt>{t("received")}</dt><dd class="mono">{n ? `${n.fps.toFixed(1)} fps` : "–"}</dd></div>
    <div><dt>{t("shown")}</dt><dd class="mono">{n ? `${n.shownFps.toFixed(1)} fps` : "–"}</dd></div>
    <div><dt>{t("video")}</dt><dd class="mono">{n ? `${n.mbps.toFixed(1)} Mbit/s` : "–"}</dd></div>
    <div><dt>{t("USB")}</dt><dd class="mono">{n ? `${n.usbMbps.toFixed(1)} Mbit/s` : "–"}</dd></div>
    <div><dt>{t("frame min/avg/max")}</dt><dd class="mono">{n && n.fps ? `${kb(n.minBytes)} / ${kb(n.avgBytes)} / ${kb(n.maxBytes)}` : "–"}</dd></div>
    <div><dt>{t("key frame every")}</dt><dd class="mono">{n?.keyEvery != null ? t("{count} frames", { count: n.keyEvery.toFixed(0) }) : "–"}</dd></div>
    <div><dt>{t("dropped")}</dt><dd class="mono">{b ? t("{count} at the goggles", { count: b.dropped }) : "–"}{n && n.skipped ? t(", {count} here", { count: n.skipped }) : ""}</dd></div>
    <div><dt>{t("decoder queue")}</dt><dd class="mono">{snap.decodeQueue}</dd></div>
    <div><dt title={t("the bridge's time stamp to the picture on this page; encoder and display not included")}>{t("latency")}</dt><dd class="mono">{ms(n?.shownMs ?? n?.linkMs)}</dd></div>
    <div><dt>{t("USB round trip")}</dt><dd class="mono">{ms(snap.rttMs)}</dd></div>
    <div><dt>{t("last frame")}</dt><dd class="mono">{snap.sinceFrameMs == null ? "–" : t("{seconds} s ago", { seconds: (snap.sinceFrameMs / 1000).toFixed(1) })}</dd></div>
    <div><dt>{t("bridge")}</dt><dd class="mono">{b ? t("{inFrames} in, {sent} sent, {queue} queued", { inFrames: b.inFrames, sent: b.sent, queue: b.queue }) : "–"}</dd></div>
  </dl>
  <div class="spark">
    <figure>
      <svg viewBox="0 0 120 24" preserveAspectRatio="none" role="img" aria-label={t("Frames per second, last minute")}><polyline points={path(snap.fpsHistory, Math.max(60, ...snap.fpsHistory))} /></svg>
      <figcaption class="small muted">{t("fps")}</figcaption>
    </figure>
    <figure>
      <svg viewBox="0 0 120 24" preserveAspectRatio="none" role="img" aria-label={t("Mbit/s, last minute")}><polyline points={path(snap.mbpsHistory, Math.max(5, ...snap.mbpsHistory))} /></svg>
      <figcaption class="small muted">{t("Mbit/s")}</figcaption>
    </figure>
  </div>
</div>

<style>
  .health { display: grid; gap: 10px; padding: 12px 14px; border: 1px solid var(--line); border-radius: var(--r-sm); background: var(--surface); }
  dl { margin: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(190px, 1fr)); gap: 6px 16px; }
  dl > div { display: grid; gap: 0; }
  dt { color: var(--muted); font-size: 12.5px; }
  dd { margin: 0; }
  .spark { display: flex; flex-wrap: wrap; gap: 16px; }
  figure { margin: 0; display: grid; gap: 2px; width: 160px; }
  svg { width: 100%; height: 34px; background: var(--surface-2); border-radius: 6px; }
  polyline { fill: none; stroke: var(--accent); stroke-width: 1.5; vector-effect: non-scaling-stroke; }
</style>
