<script lang="ts">
  // Start: connect the goggles. One button; the stages show while it works, and a second
  // click is asked for only when the browser needs a fresh permission for the ADB device.
  import { app, type ConnectStage } from "#web/app.svelte.ts";
  import { resolve } from "$app/paths";
  import { t } from "#web/i18n.svelte.ts";
  import Icon from "./Icon.svelte";
  import UsbClaimNote from "./UsbClaimNote.svelte";

  const ua = typeof navigator !== "undefined" ? navigator.userAgent : "";
  const mobile = /iPhone|iPad|iPod|Android/.test(ua);
  const stages: [ConnectStage, string][] = [
    ["usb", "Unlocking the goggles' USB access"],
    ["waiting", "Waiting for the goggles to reconnect"],
    ["reading", "Reading what's on the goggles"],
  ];
  const at = $derived(stages.findIndex(([k]) => k === app.stage));
  const connecting = $derived(app.screen === "connecting");
</script>

<div class="connect card">
  <div class="head">
    <span class="badge"><Icon name="goggles" size={30} /></span>
    <div class="stack tight">
      <span class="eyebrow">{t("Get started")}</span>
      <h2>{app.needClick ? t("One more click") : connecting ? t("Connecting…") : t("Connect your goggles")}</h2>
    </div>
  </div>

  {#if app.disconnected && !connecting && !app.needClick}
    <div class="note info" role="status">
      <Icon name="unlink" />
      <strong>{t("Disconnected")}</strong>
      <span>{t("This page let go of the USB connection, nothing else. Nothing on the goggles changed: the mods, start at power-on and every setting are as they were. Other programs (adb, tg, eyepiece-pc) can use the connection now. Connect again any time.")}</span>
    </div>
  {/if}

  {#if app.noneChosen && !connecting}
    <div class="note info" role="status">
      <Icon name="info" />
      <strong>{t("No device chosen")}</strong>
      <span>{t("Goggles not in the list? Check that they are switched on and connected with a suitable USB data cable (see below), then try again.")}</span>
    </div>
  {/if}

  {#if app.needClick}
    <p>{t("The goggles restarted their USB connection in a new mode. {action} below and choose them in the list once more (they may show up under a different name).", { action: mobile ? t("Tap") : t("Click") })}</p>
  {:else if connecting}
    <ol class="stages" aria-live="polite">
      {#each stages as [key, label], i (key)}
        <li class:done={i < at} class:now={i === at}>
          <span class="mark">{#if i < at}<Icon name="check" size={14} />{/if}</span>{t(label)}
        </li>
      {/each}
    </ol>
  {:else}
    <ol class="how">
      <li>{t("Switch the goggles on and wait for their menu.")}</li>
      <li>{t("Plug them into this {device} with a USB-C cable.", { device: mobile ? t("phone") : t("computer") })}</li>
      <li>{t("{action} Connect and choose the goggles in the list.", { action: mobile ? t("Tap") : t("Click") })}</li>
    </ol>
  {/if}

  <div class="row">
    {#if app.needClick}
      <button class="primary big" onclick={app.pickDevice} disabled={!!app.busy}><Icon name="plug" /> {t("Choose the goggles")}</button>
    {:else}
      <button class="primary big" onclick={app.connect} disabled={!!app.busy}>
        <Icon name="plug" /> {connecting ? t("Connecting…") : t("Connect")}
      </button>
    {/if}
  </div>

  {#if app.claimError !== null && !connecting}<UsbClaimNote />{/if}

  {#if !connecting}
    <div class="help">
      <details open={app.noneChosen}>
        <summary>{t("USB cable: USB-A to USB-C is the safest choice")}</summary>
        <p class="small">{t("USB-C ports can take either role, so over a USB-C to USB-C cable the goggles may become the USB host, with this {device} as the device. Then they don't show up in the list. A USB-A to USB-C data cable (not a charge-only one) avoids that: the USB-A end is always the host.", { device: mobile ? t("phone") : t("computer") })}</p>
        {#if mobile}
          <p class="small">{t("Connect its USB-A plug to the phone through a USB-C (OTG) adapter with a USB-A socket.")}</p>
        {:else}
          <p class="small">{t("Only USB-C ports on this computer? Plug the cable's USB-A end into a USB-C adapter with a USB-A socket.")}</p>
          <p class="small">{t("Only have a USB-C to USB-C cable? Turn on")} <b>OTG Wired Connection</b> {t("in the goggles under Settings → About, and turn it off again before you fly.")}</p>
        {/if}
        <p class="small">{t("The Goggles 3 port is USB 2.0, so a faster cable (USB 3, 5 Gbit/s or more) makes no difference.")}</p>
      </details>
      {#if !mobile && app.claimError === null}
        <details>
          <summary>{t("Windows: the goggles don't show up in the list")}</summary>
          <p class="small">{t("Install the WinUSB driver once: open")} <a href="https://zadig.akeo.ie">Zadig</a>{t(", Options → List All Devices, choose")}
            <b>BULK Interface (Interface 4)</b> {t("(USB ID 2CA3 0020 04), WinUSB, Install or Replace Driver. Only interface 4 is needed. Then replug the goggles and reload this page.")}</p>
          <p class="small">{t("Still missing after Connect? Close other programs that use the goggles, e.g. a running")} <code>adb</code>
            (<code>adb kill-server</code>): {t("on Windows only one program can use them at a time.")}</p>
        </details>
        <details>
          <summary>{t("Linux: permission denied or goggles don't connect")}</summary>
          <p class="small">{t("Run these two commands, then replug the goggles:")}</p>
          <pre class="cmd">echo 'SUBSYSTEM=="usb", ATTR&#123;idVendor&#125;=="2ca3", MODE="0660", TAG+="uaccess"' | sudo tee /etc/udev/rules.d/51-dji-goggles.rules
sudo udevadm control --reload</pre>
        </details>
      {/if}
      <details>
        <summary>{t("What does connecting do?")}</summary>
        <p class="small">{t("It turns on the goggles' developer access over USB (ADB), the way DJI's own tools do, and reads what is installed. Nothing on the goggles changes until you {action} Install. A restart of the goggles turns the access off again.", { action: mobile ? t("tap") : t("click") })}</p>
      </details>
      <p class="small muted">{t("Having trouble connecting, or want to collect logs and check for other mods?")}
        <a href={resolve("/app/diagnostics")}>{t("Run diagnostics")}</a></p>
    </div>
  {/if}

  {#if app.lines.length && (app.needClick || app.error)}
    <details><summary>{t("Details")}</summary><pre class="log">{app.lines.join("\n")}</pre></details>
  {/if}
</div>

<style>
  .connect { max-width: 620px; margin-inline: auto; width: 100%; padding: 28px; gap: 18px; }
  .head { display: flex; gap: 16px; align-items: center; }
  .badge { display: inline-grid; place-items: center; width: 58px; height: 58px; border-radius: 16px; background: var(--accent-soft); color: var(--accent); flex: none; }
  .tight { gap: 4px; }
  .how { margin: 0; padding-left: 22px; display: grid; gap: 6px; color: var(--muted); }
  .how li::marker { color: var(--accent); font-weight: 700; }
  .stages { list-style: none; margin: 0; padding: 0; display: grid; gap: 10px; color: var(--muted); }
  .stages li { display: flex; gap: 12px; align-items: center; }
  .mark { width: 22px; height: 22px; border-radius: 50%; border: 2px solid var(--line-strong); display: inline-grid; place-items: center; flex: none; }
  .done { color: var(--ink); }
  .done .mark { background: var(--ok); border-color: var(--ok); color: var(--surface); }
  .now { color: var(--ink); font-weight: 620; }
  .now .mark { border-color: var(--accent); border-top-color: transparent; animation: spin 0.9s linear infinite; }
  @keyframes spin { to { transform: rotate(360deg); } }
  .help { display: grid; gap: 4px; border-top: 1px solid var(--line); padding-top: 12px; }
  .help p { padding: 6px 0 4px; }
  .cmd { margin: 6px 0 2px; padding: 8px 10px; border: 1px solid var(--line); border-radius: 8px; background: var(--surface-2); font-size: 12px; line-height: 1.5; white-space: pre-wrap; overflow-wrap: anywhere; max-width: 100%; }
  @media (max-width: 600px) { .connect { padding: 20px; } .connect .big { width: 100%; } }
</style>
