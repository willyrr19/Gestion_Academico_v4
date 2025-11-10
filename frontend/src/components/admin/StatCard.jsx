import { Card } from 'react-bootstrap';

const StatCard = ({ icon, title, value, subtitle, color = 'primary' }) => {
  return (
    <Card className="shadow-sm h-100 border-0 stat-card">
      <Card.Body>
        <div className="d-flex justify-content-between align-items-start">
          <div>
            <div className={`text-${color} fs-4 fw-bold`}>{title}</div>
            <div className="display-6 fw-semibold">{value}</div>
            {subtitle && <div className="text-muted small">{subtitle}</div>}
          </div>
          {icon && <i className={`bi ${icon} text-${color} display-6`}></i>}
        </div>
        <div className="mt-3 progress progress-thin">
          <div className={`progress-bar bg-${color}`} style={{ width: '65%' }}></div>
        </div>
      </Card.Body>
    </Card>
  );
};

export default StatCard;