import { Link } from 'react-router';

export function Component() {
  return (
    <div className="page empty">
      <title>Page not found | Full Snack</title>
      <h1>This slot is empty</h1>
      <p>There is no page at this address.</p>
      <Link className="button" to="/explore">
        Browse all projects
      </Link>
    </div>
  );
}
