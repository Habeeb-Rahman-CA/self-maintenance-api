import { Component, Input, AfterViewInit, OnDestroy, OnChanges } from '@angular/core';
import * as echarts from 'echarts';

@Component({
  selector: 'app-incident-pie-chart',
  standalone: true,
  template: `<div class="chart-container" id="incident-pie-chart"></div>`,
  styles: [`
    .chart-container {
      width: 100%;
      height: 300px;
    }
  `],
})
export class IncidentPieChartComponent implements AfterViewInit, OnDestroy, OnChanges {
  @Input() data: Array<{ name: string; value: number }> = [];

  private chart: echarts.EChartsInstance | null = null;

  ngAfterViewInit(): void {
    this.initChart();
  }

  ngOnChanges(): void {
    if (this.chart) {
      this.updateChart();
    }
  }

  private initChart(): void {
    const dom = document.getElementById('incident-pie-chart') as HTMLDivElement;
    if (!dom) return;

    this.chart = echarts.init(dom);
    this.updateChart();
  }

  private updateChart(): void {
    if (!this.chart) return;

    const option: echarts.EChartsOption = {
      tooltip: {
        trigger: 'item',
      },
      legend: {
        orient: 'vertical',
        left: 'left',
      },
      series: [
        {
          name: 'Incidents by Severity',
          type: 'pie',
          radius: '70%',
          data: this.data.map(d => ({
            value: d.value,
            name: d.name,
          })),
          emphasis: {
            itemStyle: {
              shadowBlur: 10,
              shadowOffsetX: 0,
              shadowColor: 'rgba(0, 0, 0, 0.5)',
            },
          },
        },
      ],
      color: ['#155724', '#856404', '#721c24', '#383d41'],
    };

    this.chart.setOption(option);
  }

  ngOnDestroy(): void {
    if (this.chart) {
      this.chart.dispose();
      this.chart = null;
    }
  }
}
