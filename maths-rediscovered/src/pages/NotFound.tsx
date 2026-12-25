import { Link } from 'react-router-dom';

export function NotFound() {
  return (
    <div className="wrap page-head">
      <h1>This plinth is empty</h1>
      <p>There is no theorem at this address. It may have been renamed.</p>
      <p><Link className="btn btn-ink" to="/archive">See the collection</Link></p>
    </div>
  );
}
