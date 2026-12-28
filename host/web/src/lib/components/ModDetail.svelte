<script lang="ts">
  import { untrack } from "svelte";
  import { resolve } from "$app/paths";
  import { goto } from "$app/navigation";
  import AuthorLinks from "./AuthorLinks.svelte";
  import { targetPlatform } from "#core/contract.ts";
  import { app, localMods } from "#web/app.svelte.ts";
  import { modVariantKey, safeModLink, spdxLicenseUrl, versionOptions } from "#web/mod-catalog.ts";
  import { loadModDetails, type ModDetails, type ModDetailsTarget } from "#web/mod-details.ts";
  import { listKnownMods, proxiedArchiveUrl, proxiedImageUrls, trustOf } from "#web/mod-proxy.ts";
  import ImageCarousel from "#web/components/ImageCarousel.svelte";
  import ErrorNote from "#web/components/ErrorNote.svelte";
  import ModFacts from "#web/components/ModFacts.svelte";
  import VersionSelect from "#web/components/VersionSelect.svelte";
  import ModAttestations from "#web/components/ModAttestations.svelte";
  import { highlightJson } from "#web/json-highlight.ts";
  import { t } from "#web/i18n.svelte.ts";
  import { capabilityLabel, companionLabel, modDescription, modName, modSummary } from "#web/mod-text.ts";

  // `ontarget`: shown in a dialog over the page: another release replaces the target there instead of
  // opening its page, and the dialog has no back link or page title
  let { target, ontarget }: { target: ModDetailsTarget; ontarget?: (target: ModDetailsTarget) => void } = $props();

  let detail = $state<ModDetails | null>(null);
  let loading = $state(true);
  let error = $state("");
  let retry = $state(0);
  const installed = $derived(target.kind === "installed");
  /** Another release of this mod: in place in a dialog, else its own page instead of this one in the history. */
  const showRelease = (source: NonNullable<ModDetails["source"]>, id: string, tag: string, sha256: string) => {
    if (ontarget) ontarget({ kind: "remote", source: source.url, tag, id, sha256 });
    else void goto(`${resolve("/mod/[host]/[owner]/[repo]/[tag]", {
      host: new URL(source.url).hostname, owner: source.owner, repo: source.repo, tag,
    })}?mod=${encodeURIComponent(id)}&sha256=${sha256}`, { replace: true });
  };
  const manifest = $derived(detail?.manifest);
  const licenseUrl = $derived(
    manifest?.license ? spdxLicenseUrl(manifest.license) : null,
  );
  const versionChoices = $derived.by(() => {
    if (!detail?.versions || !detail.tag || !detail.digest) return [];
    const options = versionOptions(detail.versions, (release) => !!detail?.installedVariants?.includes(modVariantKey(release)));
    const current = modVariantKey({ tag: detail.tag, sha256: detail.digest });
    return options.some((option) => option.value === current)
      ? options : [{ value: current, label: t("{tag} (not compatible)", { tag: detail.tag }), disabled: true }, ...options];
  });
  const homepage = $derived(safeModLink(manifest?.links?.homepage));
  const issues = $derived(safeModLink(manifest?.links?.issues));

  // the bundles loaded after all: give the header the verdict it could not get
  function showTrust() {
    const shown = detail;
    if (!shown || shown.trust || !shown.source || !shown.tag || !shown.id || !shown.digest) return;
    trustOf(shown.source, shown.tag, shown.id, shown.digest, shown.listed)
      .then((trust) => { shown.trust = trust; }, () => {});
  }

  $effect(() => {
    const current = target;
    void retry;
    let active = true;
    loading = true;
    error = "";
    detail = null;
    untrack(() => loadModDetails(current, {
      locals: localMods,
      platform: app.fw?.platform ?? targetPlatform(),
      firmware: app.fw?.version ?? "",
      listKnownMods,
      loadLocalBundle: () => app.loadLiveBundle(),
      verify: (mod) => trustOf(mod.source, mod.tag, mod.id, mod.sha256, mod.attestations),
      installedSnapshot: () => app.installedSnapshot(),
      currentBundle: () => app.bundle,
    }))
      .then(
        (value) => {
          if (!active) return;
          detail = value;
          if (current.kind === "remote" && !current.tag && value.source && value.tag && value.digest)
            showRelease(value.source, value.id ?? value.manifest.id, value.tag, value.digest);
        },
        (e) => {
          if (active) error = e instanceof Error ? e.message : String(e);
        },
      )
      .finally(() => {
        if (active) loading = false;
      });
    return () => {
      active = false;
    };
  });
</script>

<svelte:head>
  {#if !ontarget}<title
    >{manifest
      ? `${modName(manifest)} — tinkerglass`
      : t("Mod details — tinkerglass")}</title
  >{/if}
</svelte:head>

<section class="stack" class:wrap={!ontarget} class:page={!ontarget}>
  {#if !ontarget}<div>
    <a href={installed ? resolve("/app") : resolve("/mods")}>
      ← {installed ? t("Back to app") : t("All mods")}
    </a>
  </div>{/if}
  {#if loading}
    <p role="status" class="muted">{t("Loading mod details…")}</p>
  {:else if error}
    <ErrorNote title={t("Could not load the mod")} text={error} onretry={() => retry++} />
  {:else if detail && manifest}
    <header class="card hero">
      {#if detail.source && detail.tag && detail.digest && manifest.images?.length}
        <div class="screenshots"><ImageCarousel name={modName(manifest)}
          images={proxiedImageUrls(detail.source, detail.tag, manifest.id, detail.digest, manifest.images)} /></div>
      {/if}
      <div class="title">
        <h1>{modName(manifest)}</h1>
        {#if manifest.authors?.length}<p class="muted byline">{t("by")} <AuthorLinks authors={manifest.authors} /></p>{/if}
      </div>
      <p class="lead">{modSummary(manifest)}</p>
      {#if detail.source && detail.tag && detail.digest && detail.versions?.length}
        <div class="version-box"><VersionSelect options={versionChoices} value={modVariantKey({ tag: detail.tag, sha256: detail.digest })} onchange={(value) => {
          if (!detail?.source) return;
          const selected = detail.versions?.find((version) => modVariantKey(version) === value);
          if (!selected) return;
          showRelease(detail.source, detail.id ?? detail.manifest.id, selected.tag, selected.sha256);
        }} /></div>
      {/if}
      <ModFacts {manifest} source={detail.source} tag={detail.tag} stars={detail.stars} downloads={detail.downloads} attestations={detail.attestations} trust={detail.trust} local={detail.local} />
      {#if detail.yanked !== undefined}<p class="note warn" role="alert">
          {detail.yanked ? t("Yanked: {reason}", { reason: detail.yanked }) : t("Yanked")}
        </p>{/if}
    </header>

    {#if manifest.description}
      <section class="card section">
        <h2>{t("About")}</h2>
        <p class="description">{modDescription(manifest)}</p>
      </section>
    {/if}
    <section class="card section">
      <h2>{t("Mod details")}</h2>
      <dl>
        <div>
          <dt>{t("Mod ID")}</dt>
          <dd><code>{manifest.id}</code></dd>
        </div>
        <div>
          <dt>{t("Manifest schema")}</dt>
          <dd>{manifest.schema}</dd>
        </div>
        {#if manifest.authors?.length}<div>
            <dt>{t("Authors")}</dt>
            <dd>
              <AuthorLinks authors={manifest.authors} />
            </dd>
          </div>{/if}
        {#if manifest.license}<div>
            <dt>{t("License")}</dt>
            <dd>
              {#if licenseUrl}<a href={licenseUrl}>
                  {manifest.license}
                </a>{:else}{manifest.license}{/if}
            </dd>
          </div>{/if}
        {#if manifest.schema === 3}<div>
            <dt>{t("SDK compatibility")}</dt>
            <dd><code>{manifest.sdk}</code></dd>
          </div>{/if}
        {#if manifest.schema === 3}<div>
            <dt>{t("Compatible platforms / firmware")}</dt>
            <dd>{Object.entries(manifest.platforms).map(([platform, range]) => `${platform} ${range}`).join(", ")}</dd>
          </div>
        {:else if manifest.firmware?.length}<div>
            <dt>{t("Tested firmware")}</dt>
            <dd>{manifest.firmware.join(", ")}</dd>
          </div>{/if}
        {#if detail.tag}<div>
            <dt>{t("Release tag")}</dt>
            <dd><code>{detail.tag}</code></dd>
          </div>{/if}
        {#if detail.digest}<div>
            <dt>{t("Archive SHA-256")}</dt>
            <dd><code>{detail.digest}</code></dd>
          </div>{/if}
        {#if homepage}<div>
            <dt>{t("Homepage")}</dt>
            <dd><a href={homepage}>{homepage}</a></dd>
          </div>{/if}
        {#if issues}<div>
            <dt>{t("Issues")}</dt>
            <dd><a href={issues}>{issues}</a></dd>
          </div>{/if}
        {#if manifest.links?.companions?.length}
          <div>
            <dt>{t("Companions")}</dt>
            <dd>
              {#each manifest.links.companions as companion, i}{i
                  ? ", "
                  : ""}{#if safeModLink(companion.url)}<a
                    href={safeModLink(companion.url) ?? undefined}
                  >
                    {companionLabel(companion)}
                  </a>{:else}{companionLabel(companion)}{/if}{/each}
            </dd>
          </div>
        {/if}
      </dl>
      <details class="manifest">
        <summary>{t("Complete manifest")}</summary>
        <p class="small muted">{t("Includes build, settings, data slots, menu entries and declared links.")}</p>
        <pre><code>{#each highlightJson(manifest) as token}<span class={token.kind}>{token.text}</span>{/each}</code></pre>
      </details>
    </section>
    {#if manifest.capabilities?.length}
      <section class="card section">
        <h2>{t("Declared behavior")}</h2>
        <ul>
          {#each manifest.capabilities as capability}<li>
              {capabilityLabel(capability)}
            </li>{/each}
        </ul>
      </section>
    {/if}
    {#if (manifest.requires && Object.keys(manifest.requires).length) || (manifest.conflicts && Object.keys(manifest.conflicts).length)}
      <section class="card section">
        <h2>{t("Compatibility")}</h2>
        {#if manifest.requires && Object.keys(manifest.requires).length}
          <h3>{t("Requires")}</h3>
          <ul>
            {#each manifest.schema === 3 ? Object.entries(manifest.requires) : manifest.requires.map( (id) => [id, ""], ) as [id, range]}<li>
                <code>{id}</code>{range ? ` ${range}` : ""}
              </li>{/each}
          </ul>
        {/if}
        {#if manifest.conflicts && Object.keys(manifest.conflicts).length}
          <h3>{t("Conflicts")}</h3>
          <ul>
            {#each manifest.schema === 3 ? Object.entries(manifest.conflicts) : manifest.conflicts.map( (id) => [id, ""], ) as [id, range]}<li>
                <code>{id}</code>{range ? ` ${range}` : ""}
              </li>{/each}
          </ul>
        {/if}
      </section>
    {/if}
    {#if detail.digest && detail.source && detail.tag && detail.id}
      <ModAttestations source={detail.source} id={detail.id} digest={detail.digest}
        archiveUrl={proxiedArchiveUrl(detail.source, detail.tag, detail.id, detail.digest)}
        repoUrl={detail.source.url} tag={detail.tag} listed={detail.listed} onloaded={showTrust} />
    {/if}
  {/if}
</section>

<style>
  .page {
    max-width: 880px;
    padding-block: 32px 40px;
  }
  .hero,
  .section {
    grid-template-columns: minmax(0, 1fr);
    gap: 14px;
    min-width: 0;
  }
  .hero h1,
  .hero p,
  .section h2,
  .section h3,
  .section p {
    margin: 0;
  }
  .lead {
    font-size: 1.08rem;
  }
  .screenshots { overflow: hidden; border-radius: var(--r-sm); }
  .version-box { max-width: 280px; }
  .title { display: grid; gap: 4px; }
  .title h1, .byline { margin: 0; }
  .byline { font-size: 13px; }
  .description {
    white-space: pre-wrap;
  }
  dl {
    display: grid;
    gap: 10px;
    margin: 0;
  }
  dl div {
    display: grid;
    grid-template-columns: minmax(110px, 0.3fr) minmax(0, 1fr);
    gap: 12px;
  }
  dt {
    color: var(--muted);
  }
  dd {
    margin: 0;
    overflow-wrap: anywhere;
  }
  ul {
    margin: 0;
    padding-left: 22px;
  }
  summary { cursor: pointer; color: var(--muted); font-weight: 600; }
  /* not a grid: the details content slot would size its column to the widest manifest line */
  .manifest { min-width: 0; }
  .manifest p { margin: 8px 0 10px; }
  pre {
    box-sizing: border-box;
    width: 100%;
    max-width: 100%;
    margin: 0;
    padding: 16px;
    overflow-x: auto;
    border-radius: 10px;
    background: var(--surface-2);
    font-size: 13px;
  }
  pre code { font-size: inherit; overflow-wrap: normal; }
  .key { color: var(--accent); }
  .string { color: var(--accent-2); }
  .number { color: var(--warn); }
  .literal { color: var(--bad); }
  @media (max-width: 600px) {
    dl div {
      grid-template-columns: 1fr;
      gap: 3px;
    }
  }
</style>
