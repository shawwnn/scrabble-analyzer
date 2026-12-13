import { Link, useLocation } from "react-router-dom";
import { useEffect } from "react";
import PageHeader from "@/components/PageHeader";
import { Button } from "@/components/ui/button";

const NotFound = () => {
  const location = useLocation();

  useEffect(() => {
    console.error(
      "404 Error: User attempted to access non-existent route:",
      location.pathname,
    );
  }, [location.pathname]);

  return (
    <div className="mx-auto max-w-2xl">
      <section className="rounded-2xl border border-border bg-card p-6 shadow-sm md:p-8">
        <PageHeader
          eyebrow="404"
          title="That page is not available"
          description="Return to the analyzer or choose a game task from the sidebar."
          actions={
            <Button asChild className="rounded-xl">
              <Link to="/analyzer">Back to analyzer</Link>
            </Button>
          }
        />
      </section>
    </div>
  );
};

export default NotFound;
