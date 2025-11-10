import { Card } from 'react-bootstrap';

const CardStat = ({ icon, title, value, color = 'primary', subtitle }) => {
  const bg = {
    primary: 'rgba(31, 111, 235, 0.15)',
    success: 'rgba(40, 167, 69, 0.15)',
    danger: 'rgba(220, 53, 69, 0.15)',
    warning: 'rgba(255, 193, 7, 0.2)',
    info: 'rgba(23, 162, 184, 0.15)',
    secondary: 'rgba(108, 117, 125, 0.2)'
  }[color] || 'rgba(31, 111, 235, 0.15)';

  const textClass = {
    primary: 'text-primary',
    success: 'text-success',
    danger: 'text-danger',
    warning: 'text-warning',
    info: 'text-info',
    secondary: 'text-secondary'
  }[color] || 'text-primary';

  return (
    <Card className="stat-card h-100">
      <Card.Body>
        <div className="d-flex align-items-center gap-3">
          <div className="icon-wrap" style={{ background: bg }}>
            <i className={`bi ${icon} ${textClass}`}></i>
          </div>
          <div>
            <div className="label small text-muted">{title}</div>
            <div className="value">{value}</div>
            {subtitle && <div className="small text-muted">{subtitle}</div>}
          </div>
        </div>
      </Card.Body>
    </Card>
  );
};

export default CardStat;