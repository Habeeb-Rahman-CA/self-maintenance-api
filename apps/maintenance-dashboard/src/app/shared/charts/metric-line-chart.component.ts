import { Component, Input, AfterViewInit, OnDestroy, OnChanges } from '@angular/core';
import * as echarts from 'echarts';

@Component({
  selector: 'app-metric-line-chart',
  standalone: true,
  template: `<div class="chart-container" id="metric-line-chart"></div>`,
  styles: [`
    .chart-container {
      width: 100%;
      height: 300px;
    }
  `],
})
export class MetricLineChartComponent implements AfterViewInit, OnDestroy, OnChanges {
  @Input() data: Array<{ timestamp: string; value: number }> = [];
  @Input() metricName = 'Metric';
  @Input() unit = '';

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
    const dom = document.getElementById('metric-line-chart') as HTMLDivElement;
    if (!dom) return;

    this.chart = echarts.init(dom);
    this.updateChart();
  }

  private updateChart(): void {
    if (!this.chart) return;

    const timestamps = this.data.map(d => d.timestamp);
    const values = this.data.map(d => d.value);

    const option: echarts.EChartsOption = {
      tooltip: {
        trigger: 'axis',
      },
      grid: {
        left: 40,
        right: 20,
        bottom: 40,
        top: 40,
      },
      xAxis: {
        type: 'category',
        data: timestamps,
        axisLabel: {
          rotate: 45,
          fontSize: 10,
        },
      },
      yAxis: {
        type: 'value',
        name: this.unit,
        axisLabel: {
          formatter: (val: number) => `${val}${this.unit}`,
        },
      },
      series: [
        {
          name: this.metricName,
          type: 'line',
          data: values,
          smooth: true,
          lineStyle: {
            color: '#1a73e8',
            width: 2,
          },
          itemStyle: {
            color: '#1a73e8',
          },
          areaStyle: {
            color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: 'rgba(26, 115, 232, 0.3)' },
              { offset: 1, color: 'rgba(255, 255, 255, 0.1)' },
            ]),
          },
        },
      ],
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
