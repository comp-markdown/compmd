<!-- The components of the document in two lists: those it defines, each with the line of its definition, and those it
     uses, wherever they come from; a definition's or a use's line selects it in the text. The imported and built-in components it doesn't use are folded away under
     them. -->
<script lang="ts">
  import type { ComponentExample, Components, ListedComponent, Range } from "@compmd/processor";
  import ComponentExamples from "./ComponentExamples.svelte";
  import { kindLabel, listsOf, paramText, slotsText, sourceText, usesText } from "./components.ts";
  import Place from "./Place.svelte";

  /**
   * `onselect` selects a place in the text; without it, as in the inspector, places are text. `examples` are those of
   * the used components other documents define, by the name the document uses (spec §7.3).
   */
  let {
    components,
    examples = {},
    onselect,
  }: { components: Components; examples?: Readonly<Record<string, readonly ComponentExample[]>>; onselect?: ((range: Range) => void) | undefined } = $props();

  const lists = $derived(listsOf(components));
</script>

{#snippet uses(ranges: Required<Range>[])}
  <span class="uses">
    <span class="count">{usesText(ranges.length)}</span>
    {#each ranges as range (`${String(range.start.line)}:${String(range.start.column)}`)}
      <Place {range} title="Select it in the text" {onselect}>{range.start.line}</Place>
    {/each}
  </span>
{/snippet}

{#snippet name(component: ListedComponent)}
  <th scope="row">
    <code>{component.name}</code>
    {#if component.definedAs}<span class="defined-as">as <code>{component.definedAs}</code> there</span>{/if}
    {#if component.defined}
      <Place range={component.defined} class="place definition" title="Select its definition in the text" {onselect}>line {component.defined.start.line}</Place>
    {/if}
  </th>
{/snippet}

{#snippet signature(component: ListedComponent)}
  {@const slots = slotsText(component)}
  <td class="signature">
    {#if component.signature}
      {#each component.signature.params as param (param.name)}
        <code title={param.doc ?? undefined}>{paramText(param)}</code>
      {:else}
        <span class="empty">no params</span>
      {/each}
      {#if slots}<span class="slots">slots: {slots}</span>{/if}
    {:else}
      <span class="empty">no signature: params go unchecked</span>
    {/if}
  </td>
{/snippet}

<div class="data components">
  <section>
    <h2>Defined here <span>the components this document defines</span></h2>
    {#if lists.defined.length > 0}
      <table class="component-list">
        <tbody>
          {#each lists.defined as component (component.name)}
            <tr class:unused={component.uses.length === 0}>
              {@render name(component)}
              <td class="kind">{kindLabel(component.kind)}</td>
              {@render signature(component)}
              <td class="used">{@render uses(component.uses)}</td>
            </tr>
          {/each}
        </tbody>
      </table>
    {:else}
      <p class="empty">The document defines no components.</p>
    {/if}
  </section>

  <section>
    <h2>Used <span>every component the document invokes, and where it comes from</span></h2>
    {#if lists.used.length > 0}
      <table class="component-list">
        <tbody>
          {#each lists.used as used (used.name)}
            <tr>
              {#if "unknown" in used}
                <th scope="row"><code>{used.name}</code></th>
                <td class="kind unknown">Unknown</td>
                <td class="source"><span class="empty">stands for no component; the diagnostics say why</span></td>
              {:else}
                {@render name(used)}
                <td class="kind">{kindLabel(used.kind)}</td>
                <td class="source">{sourceText(used.source)}</td>
              {/if}
              <td class="used">{@render uses(used.uses)}</td>
            </tr>
            {@const shown = examples[used.name]}
            {#if shown && shown.length > 0}
              <tr class="examples">
                <td colspan="4">
                  <details open>
                    <summary>{shown.length === 1 ? "Its example" : `Its ${String(shown.length)} examples`}</summary>
                    <ComponentExamples examples={shown} />
                  </details>
                </td>
              </tr>
            {/if}
          {/each}
        </tbody>
      </table>
    {:else}
      <p class="empty">The document invokes no components.</p>
    {/if}
    {#if lists.available.length > 0}
      <details>
        <summary>Available, not used ({lists.available.length})</summary>
        <table class="component-list">
          <tbody>
            {#each lists.available as component (`${component.source ?? ""} ${component.name}`)}
              <tr class="unused">
                {@render name(component)}
                <td class="kind">{kindLabel(component.kind)}</td>
                <td class="source">{sourceText(component.source)}</td>
                {@render signature(component)}
              </tr>
            {/each}
          </tbody>
        </table>
      </details>
    {/if}
  </section>
</div>
