<script lang="ts">
  import { AreaChart } from 'layerchart';
  import * as Chart from '$lib/components/ui/chart';
  import { i18n } from '@app/core/i18n/services/i18n.svelte';
  import type { AccountSnapshotResponse } from '../models/accounts-dto';
  import { formatChartMonth, formatChartUnits, toSnapshotChartSeries } from '../utils/chart-scale';

  interface Props {
    snapshots: readonly AccountSnapshotResponse[];
    currency: string;
  }

  let { snapshots, currency }: Props = $props();

  const series = $derived(toSnapshotChartSeries(snapshots));
  const chartConfig = $derived({
    units: { label: i18n.t('accountDetail.colClosingBalance'), color: 'var(--chart-1)' },
  } satisfies Chart.ChartConfig);
</script>

<Chart.Container config={chartConfig} class="aspect-auto h-64 w-full" data-testid="snapshot-chart">
  <AreaChart
    data={series}
    x="date"
    padding={{ left: 72, bottom: 24, top: 8, right: 8 }}
    series={[{ key: 'units', label: chartConfig.units.label, color: chartConfig.units.color }]}
    props={{
      area: { fillOpacity: 0.2, line: { class: 'stroke-2' } },
      xAxis: { format: (d: Date) => formatChartMonth(d) },
      yAxis: { format: (v: number) => formatChartUnits(v, i18n.locale) },
    }}
  >
    {#snippet tooltip()}
      <Chart.Tooltip labelFormatter={(d: Date) => formatChartMonth(d)}>
        {#snippet formatter({ value })}
          <span class="fl-tabular font-medium">
            {formatChartUnits(Number(value), i18n.locale)}
            {currency}
          </span>
        {/snippet}
      </Chart.Tooltip>
    {/snippet}
  </AreaChart>
</Chart.Container>
