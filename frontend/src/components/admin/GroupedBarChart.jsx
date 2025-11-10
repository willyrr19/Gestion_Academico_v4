const GroupedBarChart = ({ labels = [], series = [] }) => {
  const allValues = series.flatMap(s => s.values || []);
  const max = Math.max(1, ...allValues);

  const groupWidth = Math.max(24, Math.min(60, Math.floor(600 / (labels.length || 1))));
  const barWidth = series.length > 0 ? Math.floor((groupWidth - 8) / series.length) : groupWidth;

  return (
    <div>
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 12 }}>
        {series.map((s) => (
          <div key={s.name} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ width: 12, height: 12, backgroundColor: s.color || '#0d6efd', display: 'inline-block', borderRadius: 2 }}></span>
            <span className="text-muted small">{s.name}</span>
          </div>
        ))}
      </div>
      <div style={{ display: 'flex', alignItems: 'flex-end', gap: 10 }} className="simple-bar-chart">
        {labels.map((label, idx) => (
          <div key={label} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: groupWidth }}>
            <div style={{ display: 'flex', alignItems: 'flex-end', gap: 4, height: 160 }}>
              {series.map((s, si) => {
                const v = s.values[idx] ?? 0;
                const h = Math.round((v / max) * 100);
                return (
                  <div key={`${label}-${si}`} style={{ width: barWidth, backgroundColor: s.color || '#0d6efd', borderRadius: 3, height: `${h}%` }} title={`${s.name}: ${v}`}></div>
                );
              })}
            </div>
            <div className="bar-label" style={{ marginTop: 6 }}>{label}</div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default GroupedBarChart;