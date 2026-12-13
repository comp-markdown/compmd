```svelte component=card runtime=svelte@5
<script>
  let { title, icon = "info", children, footer } = $props();
</script>
<section class="card"><h3>{title}</h3>{@render children?.()}<footer>{@render footer?.()}</footer></section>
```
