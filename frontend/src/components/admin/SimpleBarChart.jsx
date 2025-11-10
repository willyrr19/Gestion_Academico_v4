const SimpleBarChart = ({ labels = [], values = [] }) => {
  const max = Math.max(1, ...values);
  const chartHeight = 160; // altura base en px para escalar las barras
  return (
    <div className="simple-bar-chart">
      {labels.map((label, idx) => {
        const v = values[idx] ?? 0;
        const hPx = Math.round((v / max) * chartHeight);
        return (
          <div className="bar" key={label}>
            <div className="bar-inner" style={{ height: `${hPx}px` }}></div>
            <div className="bar-label">{label}</div>
            <div className="bar-value">{v}</div>
          </div>
        );
      })}
    </div>
  );
};

export default SimpleBarChart;