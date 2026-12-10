import { Link } from 'react-router-dom';

export function NotFound() {
  return (
    <div className="container about">
      <div className="eyebrow">Error 404</div>
      <h1>This shelf is empty.</h1>
      <p className="lede">The entry you asked for is not in the catalogue — it may have been renamed.</p>
      <p><Link className="btn btn-primary" to="/archive">Browse the archive</Link></p>
    </div>
  );
}
