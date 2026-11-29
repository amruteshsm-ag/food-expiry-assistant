import { Link } from "react-router-dom";

function NotFound() {
  return (
    <section>
      <h1>Page not found</h1>
      <p className="page-intro">That address does not exist.</p>
      <Link to="/">Go to the dashboard</Link>
    </section>
  );
}

export default NotFound;