/* eslint-disable no-return-assign */
import React from 'react';
import * as d3 from 'd3';
import DefaultLoader from '../atoms/Loader';
import Color from '../../assets/color';
import type { ChartOption } from './SegmentedLineGraph';

// eslint-disable-next-line @typescript-eslint/no-empty-interface
interface IProps {
  config: IConfig;
  name: string;
  samples: IPupillometry;
  chartType: ChartOption;
}
// eslint-disable-next-line @typescript-eslint/no-empty-interface
interface IState {
  isLoading: boolean;
}

export default class LineGraph extends React.Component<IProps, IState> {
  private static drawLine<
    Datum,
    ParentElement extends d3.BaseType,
    ParentDatum
  >(args: {
    container: d3.Selection<SVGGElement, Datum, ParentElement, ParentDatum>;
    dataset: IPupilSample[];
    xScale: d3.ScaleLinear<number, number>;
    xAccessor: (sample: IPupilSample) => number;
    yScale: d3.ScaleLinear<number, number>;
    yAccessor: (sample: IPupilSample) => number;
    color: string;
  }) {
    const { container, dataset, xScale, xAccessor, yScale, yAccessor, color } =
      args;
    const curve = d3.curveLinear;
    container
      .append('path')
      .datum(dataset)
      .attr('fill', 'none')
      .attr('stroke', color)
      .attr('stroke-width', 1)
      .attr(
        'd',
        d3
          .line<IPupilSample>()
          .x((d) => xScale(xAccessor(d)))
          .y((d) => yScale(yAccessor(d)))
          .defined((d) => !Number.isNaN(yAccessor(d)))
          .curve(curve)
      );
  }

  ref!: SVGSVGElement;

  constructor(props: IProps) {
    super(props);
    this.state = {
      isLoading: false,
    };
  }

  override componentDidMount() {
    // activate
    const { samples } = this.props;
    d3.select(this.ref).selectAll('g').remove();
    this.buildGraph(samples?.samples ?? [], samples.smoothed ?? []);
  }

  override shouldComponentUpdate(nextProps: IProps) {
    const { samples, name, chartType } = this.props;
    const differentTitle = samples !== nextProps.samples;
    const differentDone = name !== nextProps.name;
    const diffChartType = chartType !== nextProps.chartType;
    return differentTitle || differentDone || diffChartType;
  }

  override componentDidUpdate() {
    const { samples } = this.props;
    d3.select(this.ref).selectAll('g').remove();
    this.buildGraph(samples?.samples ?? [], samples.smoothed ?? []);
  }

  override componentWillUnmount() {
    d3.select(this.ref).selectAll('g').remove();
  }

  getDimensions() {
    const { config } = this.props;
    const dimensions = {
      width: config.chart.width,
      height: config.chart.height,
      margin: {
        top: 50,
        bottom: 50,
        left: 50,
        right: 50,
      },
      ctrWidth: 0,
      ctrHeight: 0,
    };
    dimensions.ctrWidth =
      dimensions.width - dimensions.margin.left - dimensions.margin.right;
    dimensions.ctrHeight =
      dimensions.height - dimensions.margin.top - dimensions.margin.bottom;
    return dimensions;
  }

  private getResultAccessor() {
    const { chartType } = this.props;
    if (chartType === 'Mean')
      return (d: IPupilSample) => (d?.mean ? d.mean : NaN);
    if (chartType === 'Minus Baseline')
      return (d: IPupilSample) => (d?.baselineMinus ? d.baselineMinus : NaN);
    if (chartType === 'Z-Score')
      return (d: IPupilSample) => (d?.zscore ? d.zscore : NaN);
    if (chartType === 'Z-Score -Baseline')
      return (d: IPupilSample) =>
        d?.zscoreMinusBaseline ? d.zscoreMinusBaseline : NaN;
    if (chartType === 'Z-Score /Baseline')
      return (d: IPupilSample) =>
        d?.zscoreDivideBaseline ? d.zscoreDivideBaseline : NaN;
    if (chartType === 'Relative')
      return (d: IPupilSample) => (d?.relative ? d.relative : NaN);
    if (chartType === 'PCPD (ERPD)')
      return (d: IPupilSample) => (d?.erpd ? d.erpd : NaN);

    return (d: IPupilSample) => (d?.baselineDivide ? d.baselineDivide : NaN);
  }

  private getDomainBasedOnRejected(
    dataset: IPupilSample[],
    yAccessorLeft: (d: IPupilSample) => number,
    yAccessorMean: (d: IPupilSample) => number,
    yAccessorRight: (d: IPupilSample) => number
  ) {
    const { config } = this.props;
    const min = Math.min(
      d3.min(dataset, yAccessorLeft) || Infinity,
      d3.min(dataset, yAccessorMean) || Infinity,
      d3.min(dataset, yAccessorRight) || Infinity,
      config.markers.outOfRange.max
    );
    const max = Math.max(
      d3.max(dataset, yAccessorLeft) || -Infinity,
      d3.max(dataset, yAccessorMean) || -Infinity,
      d3.max(dataset, yAccessorRight) || -Infinity,
      config.markers.outOfRange.min
    );
    return [min, max];
  }

  // eslint-disable-next-line class-methods-use-this
  private getMinDomain(stats?: IPupillometryStats) {
    if (!stats) return -1;
    const { config } = this.props;
    if (
      config.chart.showMeanPlot &&
      config.chart.showSmoothed &&
      config.smoothing.on
    ) {
      const arr = [stats.result.min, stats.resultSmoothed?.min || Infinity];
      return Math.min(...arr);
    }
    if (config.chart.showMeanPlot) return stats.result.min;
    return stats.resultSmoothed.min;
  }

  // eslint-disable-next-line class-methods-use-this
  private getMaxDomain(stats?: IPupillometryStats) {
    if (!stats) return 1;
    const { config } = this.props;
    if (
      config.chart.showMeanPlot &&
      config.chart.showSmoothed &&
      config.smoothing.on
    ) {
      const arr = [stats.result.max, stats.resultSmoothed?.max || Infinity];
      return Math.max(...arr);
    }
    if (config.chart.showMeanPlot) return stats.result.max;
    return stats.resultSmoothed.max;
  }

  private getDomain() {
    const { samples, chartType, config } = this.props;
    const { stats, baseline, zscore, percent } = samples;
    if (chartType === 'Mean') {
      const includeBothPupils =
        config.chart.showEyesPlot && 'leftPupil' in samples.samples[0];
      const minValues = includeBothPupils
        ? [stats.right.min, stats.left.min, stats.result.min]
        : [stats.result.min, stats.resultSmoothed.min || Infinity];
      const maxValues = includeBothPupils
        ? [stats.right.max, stats.left.max, stats.result.max]
        : [stats.result.max, stats.resultSmoothed?.max || -Infinity];
      const min = Math.min(...minValues);
      const max = Math.max(...maxValues);
      return [min, max];
    }
    if (chartType === 'Minus Baseline') {
      const min = this.getMinDomain(baseline?.minusStats);
      const max = this.getMaxDomain(baseline?.minusStats);
      return [min, max];
    }
    if (chartType === 'Z-Score') {
      const min = this.getMinDomain(zscore?.standard);
      const max = this.getMaxDomain(zscore?.standard);
      return [min, max];
    }
    if (chartType === 'Z-Score -Baseline') {
      const min = this.getMinDomain(zscore?.minusBaseline);
      const max = this.getMaxDomain(zscore?.minusBaseline);
      return [min, max];
    }
    if (chartType === 'Z-Score /Baseline') {
      const min = this.getMinDomain(zscore?.divideBaseline);
      const max = this.getMaxDomain(zscore?.divideBaseline);
      return [min, max];
    }
    if (chartType === 'Relative') {
      const min = this.getMinDomain(percent?.relative);
      const max = this.getMaxDomain(percent?.relative);
      return [min, max];
    }
    if (chartType === 'PCPD (ERPD)') {
      const min = this.getMinDomain(percent?.erpd);
      const max = this.getMaxDomain(percent?.erpd);
      return [min, max];
    }
    const min = this.getMinDomain(baseline?.divideStats);
    const max = this.getMaxDomain(baseline?.divideStats);
    return [min, max];
  }

  // eslint-disable-next-line class-methods-use-this
  private drawCircles<
    Datum,
    ParentElement extends d3.BaseType,
    ParentDatum
  >(args: {
    container: d3.Selection<SVGGElement, Datum, ParentElement, ParentDatum>;
    dataset: IPupilSample[];
    xScale: d3.ScaleLinear<number, number>;
    xAccessor: (sample: IPupilSample) => number;
    yScale: d3.ScaleLinear<number, number>;
    yAccessor: (sample: IPupilSample) => number;
    className: string;
    markProperty: 'leftMark' | 'rightMark';
    color: string;
  }) {
    const {
      container,
      dataset,
      xScale,
      xAccessor,
      yScale,
      yAccessor,
      markProperty,
      className,
      color,
    } = args;
    container
      .selectAll(`.${className}`)
      .data(dataset)
      .join('circle')
      .classed(className, true)
      .attr('visibility', (d: IPupilSample) => {
        if (Number.isNaN(yAccessor(d))) {
          return 'hidden';
        }
        return '';
      })
      .attr('cx', (d: IPupilSample) => xScale(xAccessor(d)))
      .attr('cy', (d: IPupilSample) => yScale(yAccessor(d)))
      .attr('r', (d: IPupilSample) => {
        const biggerSize = ['invalid', 'outliers'];
        const markType = d[markProperty]?.type;
        if (markType && biggerSize.includes(markType)) return 1.5;
        return 1;
      })
      .attr('fill', color)
      .attr('stroke', (d: IPupilSample) => {
        const marker = d[markProperty];
        if (marker?.type === 'invalid') {
          return Color.chart.invalid;
        }
        if (marker?.type === 'outliers') {
          if (marker.algorithm === 'Dilation Speed - Gap') {
            return Color.chart.outlier.dilatationSpeed.gap;
          }
          if (marker.algorithm === 'Trendline Deviation')
            return Color.chart.outlier.trendlineDeviation;
          if (marker.algorithm === 'Temporal Isolated Island')
            return Color.chart.outlier.temporalIsolatedSamples;
          return Color.chart.outlier.dilatationSpeed.speed;
        }
        return color;
      })
      .attr('stroke-width', (d: IPupilSample) => {
        const biggerSize = ['invalid', 'outliers'];
        const markType = d[markProperty]?.type;
        if (markType && biggerSize.includes(markType)) return 1.5;
        return 1;
      })
      .attr('data-temp', yAccessor);
  }

  private buildGraph(dataset: IPupilSample[], smoothed: IPupilSample[]) {
    const { config, chartType } = this.props;
    // eslint-disable-next-line no-param-reassign
    if (dataset.length <= 0 && smoothed.length <= 0) return;
    // #region Accessors
    const xAccessor = (d: IPupilSample) => d.timestamp;
    const yAccessorLeft = (d: IPupilSample) =>
      d?.leftPupil ? d.leftPupil : NaN;
    const yAccessorRight = (d: IPupilSample) =>
      d?.rightPupil ? d.rightPupil : NaN;
    const yAccessorResult = this.getResultAccessor();

    // #endregion
    // #region  Dimensions
    const dimensions = this.getDimensions();

    // #endregion
    // #region Creating SVG
    const svg = d3
      .select(this.ref)
      .attr('width', dimensions.width)
      .attr('height', dimensions.height);

    const container = svg
      .raise()
      .append('g')
      .attr(
        'transform',
        `translate(${dimensions.margin.left}, ${dimensions.margin.top})`
      );

    // #endregion
    // #region  Scales
    const min =
      dataset.length > 0 ? dataset[0].timestamp : smoothed[0].timestamp;
    const max =
      dataset.length > 0
        ? dataset[dataset.length - 1].timestamp
        : smoothed[smoothed.length - 1].timestamp;

    const xScale = d3
      .scaleLinear()
      .domain([min, max])
      .rangeRound([0, dimensions.ctrWidth]);

    const domain =
      chartType === 'Mean'
        ? this.getDomainBasedOnRejected(
            dataset,
            yAccessorLeft,
            yAccessorResult,
            yAccessorRight
          )
        : this.getDomain();
    const yScale = d3
      .scaleLinear()
      .domain(domain)
      .rangeRound([dimensions.ctrHeight, 0])
      .nice();
    // #endregion

    // #region  Axe X
    const xAxis = d3
      .axisBottom(xScale)
      .tickSize(-dimensions.ctrHeight)
      .ticks(10)
      .tickFormat((x) => {
        const timestamp = x.valueOf();
        const seconds = timestamp / 1000;
        return `${Number.isInteger(seconds) ? seconds : seconds.toFixed(3)}`;
      });

    const xAxisGroup = container
      .append('g')
      .call(xAxis)
      .style('transform', `translateY(${dimensions.ctrHeight}px)`)
      .classed('axis', true);

    // grid line
    container
      .append('g')
      .call(xAxis)
      .attr('class', 'x axis-grid')
      .attr('transform', `translate(0,${dimensions.ctrHeight})`);

    xAxisGroup
      .append('text')
      .attr('x', dimensions.ctrWidth / 2)
      .attr('y', dimensions.margin.bottom - 10)
      .attr('fill', 'black')
      .text('Time [s]');
    // #endregion
    // #region Axe Y
    const yAxis = d3.axisLeft(yScale).tickSize(-dimensions.ctrWidth).ticks(10);
    const yAxisGroup = container.append('g').call(yAxis).classed('axis', true);
    const percentChartTypes: ChartOption[] = ['PCPD (ERPD)', 'Relative'];
    const noUnitChartTypes: ChartOption[] = [
      'Z-Score',
      'Z-Score -Baseline',
      'Z-Score /Baseline',
    ];
    let yUnit = '[mm]';
    if (percentChartTypes.includes(chartType)) yUnit = '%';
    if (noUnitChartTypes.includes(chartType)) yUnit = '';
    yAxisGroup
      .append('text')
      .attr('x', -dimensions.ctrHeight / 2)
      .attr('y', -dimensions.margin.left + 15)
      .attr('fill', 'black')
      .html(`Pupil size ${yUnit}`)
      .style('transform', 'rotate(270deg)')
      .style('text-anchor', 'middle');
    // grid line
    container.append('g').attr('class', 'y axis-grid').call(yAxis);
    // #endregion

    // container
    if (config.chart.showMeanPlot || config.chart.showSmoothed) {
      if (config.chart.showMeanPlot && dataset.length > 0) {
        LineGraph.drawLine({
          container,
          dataset,
          xScale,
          xAccessor,
          yScale,
          yAccessor: yAccessorResult,
          color: Color.chart.mean,
        });
      }
      if (smoothed.length > 0) {
        LineGraph.drawLine({
          container,
          dataset: smoothed,
          xScale,
          xAccessor,
          yScale,
          yAccessor: yAccessorResult,
          color: Color.chart.smooted,
        });
      }
    }

    // #region  Draw Circles
    if (config.chart.showEyesPlot && chartType === 'Mean') {
      this.drawCircles({
        container,
        dataset,
        xScale,
        xAccessor,
        yScale,
        yAccessor: yAccessorLeft,
        className: 'pupil-left',
        color: Color.chart.left,
        markProperty: 'leftMark',
      });

      this.drawCircles({
        container,
        dataset,
        xScale,
        xAccessor,
        yScale,
        yAccessor: yAccessorRight,
        className: 'pupil-right',
        color: Color.chart.right,
        markProperty: 'rightMark',
      });
    }
    // #endregion
  }

  override render() {
    const { isLoading } = this.state;
    const { samples } = this.props;
    return (
      <div>
        {isLoading ? (
          <DefaultLoader />
        ) : (
          <>
            {samples.samples.length ? (
              <div className="svg">
                <svg
                  className="container"
                  ref={(ref: SVGSVGElement | null) => {
                    if (ref) this.ref = ref;
                  }}
                  width="500"
                  height="500"
                />
              </div>
            ) : (
              ''
            )}
          </>
        )}
      </div>
    );
  }
}
