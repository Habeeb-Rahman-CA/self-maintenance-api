declare module 'echarts' {
  export function init(dom: HTMLDivElement, theme?: any, opts?: any): EChartsInstance;
  export namespace graphic {
    export class LinearGradient {
      constructor(x0: number, y0: number, x1: number, y1: number, colorStops: any[]);
    }
  }
  export interface EChartsOption {
    tooltip?: any;
    grid?: any;
    xAxis?: any | any[];
    yAxis?: any | any[];
    series?: any[];
    legend?: any;
    color?: any[];
  }
  export interface EChartsInstance {
    setOption(option: EChartsOption): void;
    dispose(): void;
  }
}
